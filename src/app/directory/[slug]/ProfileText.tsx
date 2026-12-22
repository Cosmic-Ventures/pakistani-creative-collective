"use client";

import { useRef, useEffect, useState } from "react";

export function Roles({ roles }: { roles: string[] }) {
  const [open, setOpen] = useState(false);
  const limit = 4;
  return (
    <div className="profile-roles flex flex-wrap gap-2">
      {roles.map((role, i) => (
        <span key={role} className={i >= limit && !open ? "hidden print:inline" : ""}>{role}</span>
      ))}
      {roles.length > limit && (
        <button type="button" aria-expanded={open} className="print:hidden" onClick={() => setOpen(!open)}>
          {open ? "Show fewer roles" : `+ ${roles.length - limit} more roles`}
        </button>
      )}
    </div>
  );
}

export function Biography({ bio }: { bio: string }) {
  const [open, setOpen] = useState(false);
  const copy = useRef<HTMLDivElement>(null);
  const [clipped, setClipped] = useState(false);
  const paragraphs = bio.trim().split(/(?:\r\n?|\n)[ \t]*(?:(?:\r\n?|\n)[ \t]*)*/).filter(Boolean);

  useEffect(() => {
    const el = copy.current;
    if (!el || open) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    if (el.firstElementChild) resize.observe(el.firstElementChild);
    return () => resize.disconnect();
  }, [open, bio]);

  return (
    <>
      <div ref={copy} className={`profile-copy ${open ? "" : "short"}`}>
        <div>
          {paragraphs.map((text, index) => <p key={index}>{text.trim()}</p>)}
        </div>
      </div>
      {(clipped || open) && (
        <button type="button" className="bio-toggle print:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less −" : "Read more +"}
        </button>
      )}
    </>
  );
}
