"use client";

import { useCallback, useEffect, useState } from "react";
import { slidesEmbed } from "@/lib/embeds";
import { btn, field, primary } from "./styles";
import { useStored } from "./useStored";

/** Pictures from this device are shown from memory and never uploaded. */
export default function Slides({ slug, photos, active }: { slug: string; photos: string[]; active: boolean }) {
  const [deck, setDeck] = useStored(`stage:${slug}:deck`, "");
  const [local, setLocal] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  const images = [...photos, ...local];
  const count = images.length;
  const shown = count ? images[at % count] : "";
  const src = slidesEmbed(deck);
  const move = useCallback((by: number) => setAt((i) => (count ? (i + by + count) % count : 0)), [count]);

  useEffect(() => {
    if (!active || src) return;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") move(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") move(-1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [active, src, move]);

  useEffect(() => {
    if (!auto || !active) return;
    const id = setInterval(() => move(1), 5000);
    return () => clearInterval(id);
  }, [auto, active, move]);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {src ? (
        <iframe src={src} title="Google Slides" allowFullScreen className="aspect-video max-h-[68vh] w-full rounded-2xl bg-black" />
      ) : shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin links and files from this device
        <img src={shown} alt={`Slide ${(at % count) + 1} of ${count}`} referrerPolicy="no-referrer" className="h-[68vh] w-full object-contain" />
      ) : (
        <p className="py-16 text-center text-white/50">Add pictures from this device, or paste a Google Slides link.</p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {!src && count > 1 && (
          <>
            <button type="button" onClick={() => move(-1)} className={btn}>
              ← Back
            </button>
            <span className="text-sm text-white/60">
              {(at % count) + 1} / {count}
            </span>
            <button type="button" onClick={() => move(1)} className={btn}>
              Next →
            </button>
            <button type="button" onClick={() => setAuto(!auto)} className={auto ? primary : btn}>
              {auto ? "Stop auto-play" : "Auto-play"}
            </button>
          </>
        )}
        <label className={`${btn} cursor-pointer`}>
          Add pictures
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              setLocal((all) => [...all, ...files.map((f) => URL.createObjectURL(f))]);
              setDeck("");
              e.target.value = "";
            }}
          />
        </label>
        <input
          value={deck}
          onChange={(e) => setDeck(e.target.value)}
          placeholder="Google Slides link"
          aria-label="Google Slides link"
          className={`${field} w-72`}
        />
      </div>
      {deck && !src && <p className="text-sm text-g-yellow">That isn&apos;t a Google Slides link.</p>}
      {src && <p className="text-xs text-white/40">The deck must be shared with &quot;Anyone with the link&quot;.</p>}
    </div>
  );
}
