"use client";

// The brand's photo frame laid over a photo. It tilts towards the mouse, and the photo,
// frame and corner shapes move by different amounts, so they look stacked in depth.
import type { PointerEvent } from "react";
import { INK, mark, PALETTES, sharpPhoto, toneFor } from "@/lib/brand";
import { initials } from "@/lib/members";

// The window the photo shows through, on a 400 x 400 card.
const WINDOW =
  "M140 28H352q20 0 20 20V296q0 20 -20 20H320q-20 0 -20 20v16q0 20 -20 20H48q-20 0 -20 -20V104q0 -20 20 -20H100q20 0 20 -20V48q0 -20 20 -20Z";

/** --x and --y run from -0.5 to 0.5 across the card, and are 0 when the mouse is elsewhere. */
function follow(e: PointerEvent<HTMLDivElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = e.currentTarget;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--x", String((e.clientX - box.left) / box.width - 0.5));
  card.style.setProperty("--y", String((e.clientY - box.top) / box.height - 0.5));
  card.style.setProperty("--on", "1");
}

function rest(e: PointerEvent<HTMLDivElement>) {
  for (const name of ["--x", "--y", "--on"]) e.currentTarget.style.removeProperty(name);
}

/** A layer that slides by this many pixels from one edge of the card to the other. */
const slide = (by: number) => ({ transform: `translate(calc(var(--x, 0) * ${by}px), calc(var(--y, 0) * ${by}px))` });
const layer = "absolute inset-0 size-full transition-transform duration-150 ease-out";

export default function PhotoFrame({ name, photo }: { name: string; photo?: string }) {
  const { core, pastel } = PALETTES[toneFor(name)];
  return (
    <div className="[perspective:700px]" onPointerMove={follow} onPointerLeave={rest} onPointerCancel={rest}>
      <div
        className="relative aspect-square w-full overflow-hidden rounded-2xl transition-[transform,box-shadow] duration-150 ease-out"
        style={{
          background: pastel,
          transform: "rotateX(calc(var(--y, 0) * -18deg)) rotateY(calc(var(--x, 0) * 18deg)) scale(calc(1 + var(--on, 0) * 0.04))",
          boxShadow: "0 calc(var(--on, 0) * 22px) calc(var(--on, 0) * 36px) rgb(0 0 0 / 0.35)",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- members paste any image URL
          <img
            src={sharpPhoto(photo, 800)}
            alt={`Photo of ${name}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            className={`${layer} object-cover object-top`}
            style={{ transform: `${slide(-26).transform} scale(1.1)` }}
          />
        ) : (
          <span aria-hidden="true" className={`${layer} flex items-center justify-center text-6xl font-bold text-[#1e1e1e]`} style={slide(-26)}>
            {initials(name)}
          </span>
        )}
        {/* Everything outside the window is painted over. It reaches past the edges so sliding shows no gap. */}
        <svg viewBox="0 0 400 400" aria-hidden="true" className={`${layer} overflow-visible`} style={slide(8)}>
          <path d={`M-30 -30H430V430H-30Z${WINDOW}`} fill={pastel} fillRule="evenodd" />
          <path d={WINDOW} fill="none" stroke={INK} strokeWidth="2" />
        </svg>
        <svg viewBox="0 0 400 400" aria-hidden="true" className={`${layer} overflow-visible`} style={slide(22)}>
          <g dangerouslySetInnerHTML={{ __html: mark(26, 22, 80) }} />
          <path d="M344 340l-20 16 20 16M354 340q22 0 6 14q18 4 6 16q-6 6 -14 2" fill="none" stroke={core} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {/* A sheen under the mouse. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: "var(--on, 0)",
            background: "radial-gradient(circle at calc((var(--x, 0) + 0.5) * 100%) calc((var(--y, 0) + 0.5) * 100%), rgb(255 255 255 / 0.4), transparent 55%)",
          }}
        />
      </div>
    </div>
  );
}
