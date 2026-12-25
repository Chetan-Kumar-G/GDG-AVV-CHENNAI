"use client";

import { useEffect, useState } from "react";

/** Approved photos from the wall, one at a time, picking up new ones as they're approved. */
export default function Wall({ slug, active }: { slug: string; active: boolean }) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const load = () =>
      fetch(`/api/wall/list/${slug}`)
        .then((r) => r.json())
        .then((d) => !stopped && setPhotos(d.photos))
        .catch(() => {});
    load();
    const refresh = setInterval(load, 15_000);
    const turn = setInterval(() => setAt((i) => i + 1), 6000);
    return () => {
      stopped = true;
      clearInterval(refresh);
      clearInterval(turn);
    };
  }, [slug, active]);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {photos.length ? (
        // Newest first, so a fresh photo is seen soon.
        // eslint-disable-next-line @next/next/no-img-element -- served by this site
        <img src={photos[photos.length - 1 - (at % photos.length)]} alt="A photo from the event" className="h-[70vh] w-full object-contain" />
      ) : (
        <p className="py-16 text-center text-white/50">No approved photos yet.</p>
      )}
      <p className="text-sm text-white/60">Add yours on the event page → Photo wall</p>
    </div>
  );
}
