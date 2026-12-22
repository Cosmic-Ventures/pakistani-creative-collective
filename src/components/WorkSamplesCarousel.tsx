"use client";

import { useEffect, useRef, useState } from "react";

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

/** Only show artwork from the linked project. A missing image leaves a compact text card. */
function SampleImage({ src }: { src: string }) {
  const [attempt, setAttempt] = useState(0);
  const image = useRef<HTMLImageElement>(null);
  // An SSR image may have failed before React attached its event handlers.
  useEffect(() => {
    const img = image.current;
    if (img?.complete && (img.naturalWidth < 100 || img.naturalHeight < 60)) {
      const frame = requestAnimationFrame(() => setAttempt(attempt + 1));
      return () => cancelAnimationFrame(frame);
    }
  }, [attempt]);
  const alternatives = [src];
  if (src.startsWith("https://img.youtube.com/")) {
    alternatives.push(src.replace("img.youtube.com", "i.ytimg.com"));
  }
  if (!alternatives[attempt]) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={image} key={attempt} src={alternatives[attempt]} alt="" referrerPolicy="no-referrer"
      onError={() => setAttempt(attempt + 1)}
      onLoad={event => {
        if (event.currentTarget.naturalWidth < 100 || event.currentTarget.naturalHeight < 60) {
          setAttempt(attempt + 1);
        }
      }}
    />
  );
}

export default function WorkSamplesCarousel({ samples }: { samples: WorkSample[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const start = useRef<[number, number] | null>(null);
  const sample = samples[index];
  if (!sample) return null;

  const player = sample.link ? playerFor(sample.link) : null;
  const meta = [sample.role, sample.medium, sample.year].filter(Boolean).join(" · ");
  function move(delta: number) {
    setPlaying(false);
    setIndex(current => (current + delta + samples.length) % samples.length);
  }

  const video = player && (player.direct ? (
    <video src={player.src} controls autoPlay playsInline />
  ) : (
    <iframe src={player.src} title={sample.title || "Work sample video"}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
  ));

  return (
    <div className="sample-browser" role="region" aria-label="Work samples"
      onKeyDown={event => {
        if (expanded || samples.length < 2 || event.target instanceof HTMLVideoElement) return;
        if (event.key === "ArrowLeft") move(-1);
        if (event.key === "ArrowRight") move(1);
      }}>
      {samples.length > 1 && (
        <div className="sample-controls print:hidden">
          <button type="button" aria-label="Previous work sample" onClick={() => move(-1)}>←</button>
          <span aria-live="polite">{index + 1} / {samples.length}</span>
          <button type="button" aria-label="Next work sample" onClick={() => move(1)}>→</button>
        </div>
      )}
      <article key={index} className="sample-panel"
        onTouchStart={e => {
          const point = e.touches[0];
          start.current = e.touches.length === 1 ? [point.clientX, point.clientY] : null;
        }}
        onTouchEnd={e => {
          if (!start.current || samples.length < 2 || playing) return;
          const [x,y] = start.current;
          start.current = null;
          const point = e.changedTouches[0];
          const dx = point.clientX - x;
          if (Math.abs(dx) > Math.max(48, Math.abs(point.clientY - y) * 1.5)) move(dx < 0 ? 1 : -1);
        }}>
        {playing && !expanded ? video : sample.thumbnail && (
          <SampleImage key={sample.thumbnail} src={sample.thumbnail} />
        )}
        <div className="sample-info">
          <h3 aria-live="polite">{sample.title}</h3>
          {meta && <p>{meta}</p>}
          {sample.link && (
            <div className="sample-actions">
              {player && <>
                <button type="button" onClick={() => setPlaying(!playing)}>
                  {playing ? "Stop playback" : "▶ Play here"}
                </button>
                <button type="button" onClick={() => {
                  setPlaying(false);
                  setExpanded(true);
                  modal.current?.showModal();
                }}>Expand player ↗</button>
              </>}
              <a href={sample.link} target="_blank" rel="noopener noreferrer">{linkLabel(sample.link)} ↗</a>
            </div>
          )}
        </div>
      </article>
      <dialog className="project-dialog" ref={modal} aria-label={sample.title || "Work sample video"}
        onClose={() => setExpanded(false)}
        onClick={event => { if (event.target === modal.current) modal.current.close(); }}>
        <button type="button" aria-label="Close expanded work sample" onClick={() => modal.current?.close()}>×</button>
        {expanded && video}
        {sample.link && <a href={sample.link} target="_blank" rel="noopener noreferrer">{linkLabel(sample.link)} ↗</a>}
      </dialog>
    </div>
  );
}
