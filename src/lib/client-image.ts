type ImageOptions = {
  maxDim?: number;
  quality?: number;
  background?: string;
  validateDimensions?: (width: number, height: number) => void;
};

export async function compressImage(file: File, {
  maxDim = 1200, quality = 0.85, background, validateDimensions,
}: ImageOptions = {}): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    validateDimensions?.(bitmap.width, bitmap.height);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    bitmap.close();
  }
}
