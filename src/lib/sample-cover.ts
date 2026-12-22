import sharp from "sharp";

const prefix = "data:image/jpeg;base64,";
export const coverError = "Choose a valid work sample cover or remove it and try again.";

// Only store a small, decoded and re-encoded image. Never accept remote URLs or SVG.
export async function sampleCover(value: FormDataEntryValue | null, current?: string) {
  if (value === null || value === current) return current;
  if (value === "") return undefined;
  if (typeof value !== "string" || value.length > 350000 || !value.startsWith(prefix)) {
    throw new Error(coverError);
  }
  const image = sharp(Buffer.from(value.slice(prefix.length), "base64"), { limitInputPixels: 1200000 });
  const { format, width, height } = await image.metadata();
  if (format !== "jpeg" || width < 100 || height < 60 || width > 960 || height > 960) {
    throw new Error(coverError);
  }
  return prefix + (await image.jpeg({ quality: 82 }).toBuffer()).toString("base64");
}

export async function readCovers(form: FormData, existing: { cover?: string }[] = []) {
  const covers: Record<number, string> = {};
  for (const n of [1, 2, 3]) {
    const cover = await sampleCover(form.get(`ws${n}Cover`), existing[n - 1]?.cover);
    if (cover) covers[n] = cover;
  }
  return covers;
}
