const IMAGE_BLOCK = /^!\[[^\]]*\]\(([^)]+)\)$/gm;

export function validateEmailImageBlocks(body: string): string | null {
  for (const match of body.matchAll(IMAGE_BLOCK)) {
    try {
      const url = new URL(match[1]);
      if (url.protocol !== "https:" || url.username || url.password) return "Images must use a public HTTPS URL.";
    } catch { return "Check the HTTPS image URL and try again."; }
  }
  return null;
}
