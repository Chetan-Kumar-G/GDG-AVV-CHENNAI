"use client";

import { useEffect, useRef } from "react";
import { gsap, scrollState } from "@/lib/gsap";
import { site, GOOGLE } from "@/lib/site";

const dots = [GOOGLE.blue, GOOGLE.red, GOOGLE.yellow, GOOGLE.green];

function Row({ reverse }: { reverse?: boolean }) {
  const track = useRef<HTMLDivElement>(null);

  // Endless loop that speeds up while you scroll.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let x = 0;
    const dir = reverse ? 1 : -1;
    const tick = (_t: number, dt: number) => {
      const half = el.scrollWidth / 2;
      const boost = Math.min(Math.abs(scrollState.velocity) * 0.6, 25);
      x += dir * (0.6 + boost) * (dt / 16.67);
      x = gsap.utils.wrap(-half, 0, x);
      gsap.set(el, { x });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [reverse]);

  const items = [...site.tech, ...site.tech];
  return (
    <div className="overflow-hidden whitespace-nowrap">
      <div ref={track} className="inline-flex will-change-transform">
        {items.map((t, i) => (
          <span key={i} className="flex items-center text-[clamp(2.5rem,7vw,6rem)] font-bold tracking-tight">
            <span className={reverse ? "text-transparent [-webkit-text-stroke:1.5px_var(--ink)]" : ""}>{t}</span>
            <span className="mx-6 inline-block size-4 rounded-full sm:mx-10 sm:size-6" style={{ background: dots[i % 4] }} />
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Marquee() {
  return (
    <section className="space-y-2 py-16" aria-label="Technologies we work with">
      <Row />
      <Row reverse />
    </section>
  );
}
