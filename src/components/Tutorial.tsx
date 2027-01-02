"use client";

import { useEffect, useRef } from "react";

export default function Tutorial() {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  function openTutorial() {
    const player = video.current;
    const modal = dialog.current;
    if (!modal || !player || modal.open) return;
    modal.showModal();
    // A browser may block sound on arrival from email. Keep native controls available.
    player.play().catch(() => {
      if (modal.open) {
        player.muted = true;
        player.play().catch(() => {});
      }
    });
  }

  useEffect(() => {
    function followLink() {
      if (window.location.hash === "#tutorial") openTutorial();
    }
    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, []);

  return (
    <>
      <button type="button" className="tutorial-trigger font-semibold px-5 py-3 rounded-full"
        aria-haspopup="dialog" onClick={openTutorial}>
        <span aria-hidden>▶</span> Watch the tutorial
      </button>
      <dialog ref={dialog} aria-labelledby="tutorial-title"
        className="tutorial-player m-auto rounded-3xl p-0 backdrop:bg-black/75"
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => {
          if (video.current) {
            video.current.pause();
            video.current.currentTime = 0;
          }
          if (window.location.hash === "#tutorial") {
            window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
          }
        }}>
        <div className="flex items-center justify-between px-5 py-3 font-bold">
          <h2 id="tutorial-title">The PCC tutorial</h2>
          <button type="button" className="size-11 rounded-full text-2xl" aria-label="Close tutorial"
            onClick={() => dialog.current?.close()}>×</button>
        </div>
        <video ref={video} src="/brand/tutorial.mp4" playsInline controls preload="none"
          className="block w-full max-h-[72dvh] bg-black" aria-label="The PCC website tutorial" />
      </dialog>
    </>
  );
}
