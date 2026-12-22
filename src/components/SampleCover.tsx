"use client";

import { useState } from "react";

type Props = { name: string; initial?: string; value?: string; onChange?: (src: string) => void };

export default function SampleCover({ name, initial = "", value, onChange }: Props) {
  const [local, setLocal] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const src = value ?? local;
  function change(next: string) {
    setError("");
    setLocal(next);
    onChange?.(next);
  }

  async function choose(file: File) {
    setBusy(true);
    setError("");
    try {
      if (file.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
        throw new Error();
      }
      const photo = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 960 / Math.max(photo.width, photo.height));
      canvas.width = Math.round(photo.width * scale);
      canvas.height = Math.round(photo.height * scale);
      try {
        const context = canvas.getContext("2d");
        if (!context || canvas.width < 100 || canvas.height < 60) throw new Error();
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      } finally {
        photo.close();
      }
      for (const quality of [0.85, 0.72, 0.55, 0.4]) {
        const jpeg = canvas.toDataURL("image/jpeg", quality);
        if (jpeg.length <= 350000 && jpeg.startsWith("data:image/jpeg;")) {
          change(jpeg);
          return;
        }
      }
      throw new Error();
    } catch {
      setError("Choose a JPG, PNG or WebP up to 8 MB. Try a larger or less detailed photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="my-3 space-y-2 text-sm">
      <input type="hidden" name={name} value={busy ? "processing" : src} />
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="Selected work sample cover" className="max-h-44 max-w-full rounded-xl" />
      )}
      <label className="block">
        Cover photo (optional)
        <input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp"
          className="block my-2 w-full min-w-0 text-xs file:rounded-full file:bg-brand-mint file:text-brand-green file:px-3 file:py-2 file:mr-2"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void choose(file);
          }} />
      </label>
      {src && <button type="button" className="underline" disabled={busy} onClick={() => change("")}>Remove cover</button>}
      <p aria-live="polite" className="text-xs">{busy ? "Preparing photo…" : error || "Without a cover, we’ll use the link preview when available."}</p>
    </div>
  );
}
