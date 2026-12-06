import { db } from "./db";
import { isMissingSchemaError } from "./db-availability";
import { COVER_ALT_LIMIT, COVER_MAX_DIMENSION, COVER_STORED_LIMIT, getCoverDimensionError, type CommunityCover } from "./community-cover";

const JPEG_DATA_PREFIX = "data:image/jpeg;base64,";
const JPEG_DIMENSION_MARKERS = new Set([0xc0, 0xc1, 0xc2]);

function getJpegDimensions(bytes: Uint8Array) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
    bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let dimensions: { width: number; height: number } | null = null;
  let index = 2;
  while (index + 3 < bytes.length && bytes[index] === 0xff) {
    const marker = bytes[index + 1];
    if (marker === 0xff) {
      index++;
      continue;
    }
    const length = view.getUint16(index + 2);
    if (length < 2 || index + 2 + length >= bytes.length) return null;
    if (JPEG_DIMENSION_MARKERS.has(marker)) {
      if (length < 8 || dimensions) return null;
      dimensions = { height: view.getUint16(index + 5), width: view.getUint16(index + 7) };
    }
    if (marker === 0xda) return dimensions;
    index += 2 + length;
  }
  return null;
}

type ParsedCommunityCover = { error: string } | { cover: CommunityCover & { contents: Uint8Array<ArrayBuffer> } };

export function parseCommunityCover(
  image: FormDataEntryValue | null,
  alt: FormDataEntryValue | null,
): ParsedCommunityCover | null {
  if (image === null || image === "") return null;
  if (typeof image !== "string" || !image.startsWith(JPEG_DATA_PREFIX)) return null;

  const encoded = image.slice(JPEG_DATA_PREFIX.length);
  if (encoded.length > Math.ceil(COVER_STORED_LIMIT / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null;
  const contents = new Uint8Array(Buffer.from(encoded, "base64"));
  if (contents.byteLength > COVER_STORED_LIMIT) return null;
  const size = getJpegDimensions(contents);
  if (!size || Math.max(size.width, size.height) > COVER_MAX_DIMENSION) return null;
  // Resizing can round one edge at the exact aspect ratio limit.
  const error = getCoverDimensionError(size.width, size.height, 1);
  if (error) return { error };

  return {
    cover: {
      contents,
      ...size,
      alt: typeof alt === "string" ? alt.trim().slice(0, COVER_ALT_LIMIT) : "",
    },
  };
}

export async function getCommunityCovers(postIds: string[]): Promise<Map<string, CommunityCover>> {
  if (!postIds.length) return new Map();
  try {
    const covers = await db.postCover.findMany({
      where: { postId: { in: postIds } },
      select: { postId: true, width: true, height: true, alt: true },
    });
    return new Map(covers.map(({ postId, ...cover }) => [postId, cover]));
  } catch (error) {
    if (isMissingSchemaError(error)) return new Map();
    throw error;
  }
}
