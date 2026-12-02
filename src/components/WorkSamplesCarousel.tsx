"use client";

import { useRef, useState } from "react";

export type WorkSample = {
  title: string;
  role?: string;
  medium?: string;
  year?: string;
  link?: string;
  thumbnail?: string;
};

/** Short, readable label for a link: just the site's hostname, e.g. "youtube.com". */
function linkLabel(link: string): string {
  try {
    const host = new URL(link).hostname.replace(/^www\./, "");
    return host === "youtu.be" ? "youtube.com" : host;
  } catch {
    return link.replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#].*$/, "");
  }
}

function playerFor(link: string): { src: string; direct: boolean } | null {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    const youtube = host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be";
    if (youtube) {
      const id = host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") ?? url.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1];
      return id ? { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`, direct: false } : null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = url.pathname.match(/\/(?:video\/)?(\d+)/)?.[1];
      return id ? { src: `https://player.vimeo.com/video/${id}?autoplay=1`, direct: false } : null;
    }
    return /\.(mp4|webm|ogg)(?:$|\?)/i.test(url.href) ? { src: url.href, direct: true } : null;
  } catch { return null; }
}

/** One compact resume-style card per work sample; swipe (or use the arrows) when there are several. */
export default function WorkSamplesCarousel({ samples }: { samples: WorkSample[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const scrollBy = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const multiple = samples.length > 1;

  return (
    <div className="relative">
      <div
        ref={track}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {samples.map((ws, i) => {
          const meta = [ws.role, ws.medium, ws.year].filter(Boolean).join(" · ");
          return (
            <div
              key={i}
              className={`${expanded === i ? "fixed inset-4 z-50 mx-auto my-auto max-w-5xl max-h-[92vh] shadow-2xl" : "snap-start last:snap-end shrink-0"} bg-brand-green border border-brand-cream/10 rounded-3xl overflow-hidden flex flex-col ${
                multiple ? "w-[85%] sm:w-[70%]" : "w-full"
              }`}
            >
              {playing === i && ws.link && playerFor(ws.link) ? (
                playerFor(ws.link)!.direct ? <video src={playerFor(ws.link)!.src} controls autoPlay playsInline className="w-full aspect-video bg-black" /> :
                  <iframe src={playerFor(ws.link)!.src} title={ws.title || "Work sample video"} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="w-full aspect-video bg-black" />
              ) : ws.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ws.thumbnail} alt="" className="w-full aspect-video object-cover" />
              )}
              {expanded === i && <button type="button" onClick={() => setExpanded(null)} className="absolute top-3 right-3 rounded-full bg-black/70 text-white px-3 py-1 text-sm">Close ×</button>}
              <div className="p-5 flex flex-col gap-1 text-brand-cream">
                <p className="font-bold leading-snug">{ws.title}</p>
                {meta && <p className="text-sm text-brand-cream/70">{meta}</p>}
                {ws.link && (
                  <div className="flex flex-wrap gap-4 mt-1 items-center">
                  {playerFor(ws.link) && <button type="button" onClick={() => setPlaying((p) => p === i ? null : i)} className="text-sm font-semibold text-brand-mint hover:underline">
                    {playing === i ? "Stop playback" : "▶ Play here"}
                  </button>}
                  {playerFor(ws.link) && <button type="button" onClick={() => setExpanded(i)} className="text-sm text-brand-cream/80 hover:text-white">Expand player ↗</button>}
                  <a
                    href={ws.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm underline decoration-brand-cream/40 underline-offset-2 hover:decoration-brand-cream mt-1"
                  >
                    {linkLabel(ws.link)} ↗
                  </a>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {expanded !== null && <button type="button" aria-label="Close expanded work sample" onClick={() => setExpanded(null)} className="fixed inset-0 z-40 bg-black/80 cursor-default" />}
      {multiple && (
        <div className="flex justify-end gap-2 mt-1 print:hidden">
          {([-1, 1] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => scrollBy(d)}
              aria-label={d === 1 ? "Next work sample" : "Previous work sample"}
              className="w-8 h-8 rounded-full bg-brand-cream/15 text-brand-cream hover:bg-brand-cream/30 transition-colors"
            >
              {d === 1 ? "→" : "←"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
