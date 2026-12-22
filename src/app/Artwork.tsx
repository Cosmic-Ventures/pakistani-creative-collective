"use client";

import Image from "next/image";
import { useState } from "react";
import works from "./credits.json";
import work209 from "../../public/playground/209.jpg";
import work134 from "../../public/playground/134.jpg";
import work150 from "../../public/playground/150.jpg";
import work102 from "../../public/playground/102.jpg";
import work159 from "../../public/playground/159.jpg";
import work106 from "../../public/playground/106.jpg";
import work130 from "../../public/playground/130.jpg";
import work204 from "../../public/playground/204.jpg";
import work210 from "../../public/playground/210.jpg";
import work274 from "../../public/playground/274.jpg";

const artwork = { 209: work209, 134: work134, 150: work150, 102: work102, 159: work159, 106: work106, 130: work130, 204: work204, 210: work210, 274: work274 };

export function Artwork({ id }: { id: keyof typeof artwork }) {
  const [title, name, role] = works[id];
  const [active, setActive] = useState(false);
  return (
    <button
      type="button"
      className="artwork"
      aria-pressed={active}
      aria-label={[title, name, role].join(", ")}
      onClick={() => setActive(!active)}
      onBlur={() => setActive(false)}
      onKeyDown={event => {
        if (event.key === "Escape") {
          setActive(false);
          event.currentTarget.blur();
        }
      }}
    >
      <Image src={artwork[id]} alt={title} sizes="(max-width: 760px) 44vw, 280px" />
      <span className="who"><strong>{name}</strong><span>{role}</span></span>
    </button>
  );
}
