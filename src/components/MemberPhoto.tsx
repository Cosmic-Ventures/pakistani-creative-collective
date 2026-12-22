"use client";

import { useState } from "react";

/** Keep the portrait's footprint when a remote headshot is no longer available. */
export default function MemberPhoto({ src, name, initials, className, lazy = false }: {
  src?: string | null;
  name: string;
  initials: string;
  className: string;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return <div className={`grid place-items-center bg-brand-mint text-brand-green font-heading ${className}`}>{initials}</div>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className={className} decoding="async"
      loading={lazy ? "lazy" : "eager"} onError={() => setFailed(src)} />
  );
}
