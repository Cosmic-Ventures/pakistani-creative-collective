export const COVER_INPUT_LIMIT = 8 * 1024 * 1024;
export const COVER_STORED_LIMIT = 850 * 1024;
export const COVER_MAX_DIMENSION = 1600;
export const COVER_MIN_SHORT_EDGE = 400;
export const COVER_MIN_ASPECT = 2 / 3;
export const COVER_MAX_ASPECT = 16 / 9;
export const COVER_ALT_LIMIT = 160;

export type CommunityCover = {
  width: number;
  height: number;
  alt: string;
};

export function communityCoverUrl(postId: string) {
  return `/api/community/posts/${encodeURIComponent(postId)}/cover`;
}

export function getCoverDimensionError(width: number, height: number, roundingAllowance = 0) {
  if (Math.min(width, height) < COVER_MIN_SHORT_EDGE) {
    return `Choose an image that is at least ${COVER_MIN_SHORT_EDGE} pixels on its shorter side.`;
  }
  if (width + roundingAllowance < height * COVER_MIN_ASPECT ||
      width - roundingAllowance > height * COVER_MAX_ASPECT) {
    return "Choose an image between 2:3 portrait and 16:9 landscape.";
  }
  return null;
}

export function communityCoverAspectRatio(cover?: CommunityCover) {
  return cover
    ? Math.max(COVER_MIN_ASPECT, Math.min(COVER_MAX_ASPECT, cover.width / cover.height))
    : 4 / 3;
}
