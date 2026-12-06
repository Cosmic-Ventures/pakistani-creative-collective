"use client";

import Image from "next/image";
import { useId, useState, type ChangeEvent } from "react";
import { compressImage } from "@/lib/client-image";
import { COVER_ALT_LIMIT, COVER_INPUT_LIMIT, COVER_MAX_DIMENSION, COVER_MIN_SHORT_EDGE, COVER_STORED_LIMIT, getCoverDimensionError } from "@/lib/community-cover";

const MAX_ENCODED_LENGTH = Math.ceil(COVER_STORED_LIMIT / 3) * 4 + "data:image/jpeg;base64,".length;

export default function CommunityCoverField({
  image, alt, setImage, setAlt, processing, setProcessing, submitting,
}: {
  image: string;
  alt: string;
  setImage: (value: string) => void;
  setAlt: (value: string) => void;
  processing: boolean;
  setProcessing: (value: boolean) => void;
  submitting: boolean;
}) {
  const fileId = useId();
  const altId = useId();
  const helpId = useId();
  const [error, setError] = useState("");

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError("");
    if (file.size > COVER_INPUT_LIMIT || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image up to 8 MB.");
      return;
    }

    setProcessing(true);
    let dimensionError: string | null = null;
    try {
      let preview = await compressImage(file, {
        maxDim: COVER_MAX_DIMENSION,
        quality: 0.84,
        background: "white",
        validateDimensions: (width, height) => {
          dimensionError = getCoverDimensionError(width, height);
          if (dimensionError) throw new Error(dimensionError);
        },
      });
      if (preview.length > MAX_ENCODED_LENGTH) {
        preview = await compressImage(file, { maxDim: 1200, quality: 0.75, background: "white" });
      }
      if (preview.length > MAX_ENCODED_LENGTH) throw new Error("Cover too large");
      setImage(preview);
      setAlt("");
    } catch {
      setError(dimensionError ?? "This image couldn't be prepared. Try a different photo.");
    } finally {
      setProcessing(false);
    }
  }

  const disabled = processing || submitting;
  return (
    <fieldset className="min-w-0 space-y-3 rounded-2xl border border-brand-green/15 bg-brand-green/5 p-4">
      <legend className="px-1 text-sm font-semibold text-brand-green">Cover photo <span className="font-normal">(required)</span></legend>
      <input type="hidden" name="coverImage" value={image} />
      {image && (
        <Image src={image} width={560} height={360} unoptimized alt={alt || "Cover photo preview"}
          className="max-h-60 w-full rounded-xl bg-white object-contain" />
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <input id={fileId} type="file" accept="image/jpeg,image/png,image/webp" aria-describedby={helpId} disabled={disabled}
          onChange={choosePhoto} className="peer sr-only" />
        <label htmlFor={fileId}
          className={`rounded-full border border-brand-green/25 bg-white px-4 py-2 text-sm font-semibold text-brand-green peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${disabled ? "opacity-60" : "cursor-pointer hover:border-brand-green/60"}`}>
          {image ? "Replace photo" : "Choose cover photo"}
        </label>
        {image && <button type="button" disabled={disabled} onClick={() => { setImage(""); setAlt(""); setError(""); }}
          className="px-2 py-2 text-sm font-semibold text-brand-green underline underline-offset-2 disabled:opacity-60">Remove photo</button>}
      </div>
      <p id={helpId} className="text-xs leading-relaxed text-brand-brown/75">
        JPG, PNG or WebP up to 8 MB. The short side must be at least {COVER_MIN_SHORT_EDGE} pixels.
        Choose a shape between 2:3 portrait and 16:9 landscape. Larger images are resized to {COVER_MAX_DIMENSION.toLocaleString("en")} pixels on their longest side.
      </p>
      {processing && <p role="status" className="text-sm text-brand-green">Preparing your photo…</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {image && (
        <div>
          <label htmlFor={altId} className="mb-1 block text-sm font-medium text-brand-brown">Image description <span className="font-normal">(optional)</span></label>
          <input id={altId} name="coverAlt" value={alt} onChange={(event) => setAlt(event.target.value)} maxLength={COVER_ALT_LIMIT}
            placeholder="Briefly describe the photo for screen readers"
            className="w-full rounded-lg border border-brand-green/20 bg-white px-3 py-2 text-sm text-brand-brown" />
        </div>
      )}
    </fieldset>
  );
}
