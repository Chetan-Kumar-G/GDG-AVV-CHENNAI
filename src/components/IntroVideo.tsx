"use client";

import { useSyncExternalStore } from "react";

// Two Google videos about the programme. The home page shows one, picked at random for each
// visitor's tab, and the Team page shows the other.
const videos = [
  { id: "earTjC0iSjg", title: "What are Google Developer Student Clubs?" },
  { id: "UGE13GR9_CU", title: "Level up with Google Developer Student Clubs" },
];

let pick: number | null = null;

function homePick() {
  if (pick !== null) return pick;
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem("intro-video");
  } catch {} // storage blocked: pick again each time the page loads
  pick = saved === "0" || saved === "1" ? Number(saved) : Math.floor(Math.random() * 2);
  try {
    sessionStorage.setItem("intro-video", String(pick));
  } catch {}
  return pick;
}

export default function IntroVideo({ other = false, className = "" }: { other?: boolean; className?: string }) {
  // Nothing is picked on the server, so the box keeps its space until the browser chooses.
  const home = useSyncExternalStore(() => () => {}, homePick, () => null);
  const video = home === null ? null : videos[other ? 1 - home : home];

  return (
    <figure className={className}>
      <div className="aspect-video overflow-hidden rounded-3xl bg-black ring-1 ring-ink/10">
        {video && (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}`}
            title={video.title}
            loading="lazy"
            allow="encrypted-media; fullscreen; picture-in-picture"
            className="h-full w-full"
          />
        )}
      </div>
      <figcaption className="mt-3 text-center text-sm text-ink/60">
        A video from Google for Developers. Google Developer Student Clubs are now called GDG on Campus.
      </figcaption>
    </figure>
  );
}
