"use client";

import Link from "next/link";
import { useRef } from "react";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { site } from "@/lib/site";

export default function CTA() {
  const root = useRef<HTMLElement>(null);
  const btn = useRef<HTMLAnchorElement>(null);

  useGSAP(
    () => {
      // Blue circle grows from the bottom and fills the section.
      gsap.fromTo(
        ".cta-bg",
        { clipPath: "circle(0% at 50% 100%)" },
        {
          clipPath: "circle(150% at 50% 100%)",
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top 90%", end: "top 10%", scrub: true },
        }
      );

      const split = SplitText.create(".cta-title", { type: "words,chars", mask: "chars" });
      gsap.from(split.chars, {
        yPercent: 110,
        stagger: 0.025,
        duration: 1,
        ease: "expo.out",
        scrollTrigger: { trigger: root.current, start: "top 40%" },
      });
      gsap.from(".cta-fade", {
        autoAlpha: 0,
        y: 24,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: root.current, start: "top 35%" },
      });
    },
    { scope: root }
  );

  // Magnetic button: follows the cursor a little, then springs back.
  const onMove = (e: React.MouseEvent) => {
    const el = btn.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    gsap.to(el, {
      x: (e.clientX - (b.left + b.width / 2)) * 0.35,
      y: (e.clientY - (b.top + b.height / 2)) * 0.35,
      duration: 0.4,
      ease: "power3.out",
    });
  };
  const onLeave = () => {
    gsap.to(btn.current, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.4)" });
  };

  return (
    <section ref={root} id="tickets" className="relative flex min-h-svh items-center justify-center overflow-hidden px-5 py-24">
      <div className="cta-bg absolute inset-0 bg-g-blue" />
      <div className="relative z-10 text-center text-white">
        <p className="cta-fade mb-6 text-xs font-medium uppercase tracking-[0.25em] text-white/70">
          {site.nextEvent.name} · {site.nextEvent.date} · {site.nextEvent.venue}
        </p>
        <h2 className="cta-title text-[clamp(3.5rem,12vw,10rem)] font-bold leading-[0.9] tracking-tight">
          Grab your seat.
        </h2>
        <p className="cta-fade mx-auto mt-6 max-w-md text-white/80 sm:text-lg">
          Pick your exact seat in a 3D view of the auditorium before it&apos;s gone.
        </p>
        {site.ticketsOpen && (
          <div className="cta-fade mt-10 inline-block p-6" onMouseMove={onMove} onMouseLeave={onLeave}>
            <Link
              ref={btn}
              href="/book"
              className="inline-flex items-center gap-3 rounded-full bg-white px-9 py-5 text-lg font-semibold text-night shadow-xl transition-colors hover:bg-g-yellow"
            >
              Book your ticket <span aria-hidden>→</span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
