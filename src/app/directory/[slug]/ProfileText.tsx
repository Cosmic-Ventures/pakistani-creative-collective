"use client";

import { useState } from "react";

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
  const long = bio.length > 480;
  return (
    <>
      <p className={`profile-copy ${long && !open ? "short" : ""}`}>{bio}</p>
      {long && (
        <button type="button" className="bio-toggle print:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less −" : "Read more +"}
        </button>
      )}
    </>
  );
}
