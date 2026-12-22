"use client";

import { useRef, useState } from "react";

export default function Portrait({ src, name, initials }: { src: string; name: string; initials: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="portrait initials font-heading">{initials}</div>;
  return (
    <>
      <button type="button" className="portrait" aria-label={`Enlarge portrait of ${name}`}
        onClick={() => dialog.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={name} onError={() => setFailed(true)} />
        <span aria-hidden="true">⤢</span>
      </button>
      <dialog ref={dialog} aria-label={name} className="portrait-view"
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={name} />
        <button type="button" aria-label="Close portrait" onClick={() => dialog.current?.close()}>×</button>
      </dialog>
    </>
  );
}
