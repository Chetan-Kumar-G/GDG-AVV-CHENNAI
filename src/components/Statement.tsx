"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { site } from "@/lib/site";

// Words light up one by one as you scroll through a pinned section.
export default function Statement() {
  const root = useRef<HTMLElement>(null);
  const words = site.statement.split(" ");

  useGSAP(
    () => {
      gsap
        .timeline({
          scrollTrigger: { trigger: root.current, start: "top top", end: "+=160%", pin: true, scrub: 0.6 },
        })
        .from(".st-label", { autoAlpha: 0, y: 20, duration: 0.3 })
        .to(".st-word", { opacity: 1, stagger: 0.1, ease: "none" }, 0);
    },
    { scope: root }
  );

  return (
    <section ref={root} id="about" className="flex h-svh items-center justify-center px-5">
      <div className="max-w-5xl">
        <p className="st-label mb-8 text-xs font-medium uppercase tracking-[0.25em] text-ink/50">About us</p>
        <p className="text-[clamp(1.9rem,5.2vw,4.4rem)] font-semibold leading-[1.1] tracking-tight">
          {words.map((w, i) => {
            const clean = w.replace(/[^\w/]/g, "");
            const color = site.highlights[clean];
            return (
              <span key={i} className="st-word inline-block opacity-[0.12]" style={color ? { color } : undefined}>
                {w}&nbsp;
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
}
