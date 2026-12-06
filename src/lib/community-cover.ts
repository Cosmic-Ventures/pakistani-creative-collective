export const COVER_INPUT_LIMIT = 8 * 1024 * 1024;
export const COVER_STORED_LIMIT = 850 * 1024;
export const COVER_MAX_DIMENSION = 1600;
export const COVER_ALT_LIMIT = 160;

export type CommunityCover = {
  width: number;
  height: number;
  alt: string;
};

export function communityCoverUrl(postId: string) {
  return `/api/community/posts/${encodeURIComponent(postId)}/cover`;
}
