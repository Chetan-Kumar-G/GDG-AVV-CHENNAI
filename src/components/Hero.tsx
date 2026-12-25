"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef } from "react";
import { gsap, SplitText, useGSAP, scrollState } from "@/lib/gsap";
import { site } from "@/lib/site";

// WebGL only runs in the browser.
const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

export default function Hero({ entered }: { entered: boolean }) {
  const root = useRef<HTMLElement>(null);
  const split = useRef<SplitText | null>(null);

  // Set up: split the title into letters and pin the hero while scrolling.
  useGSAP(
    () => {
      split.current = SplitText.create(".hero-title", { type: "lines,chars", mask: "lines" });
      gsap.set(split.current.chars, { yPercent: 115 });
      gsap.set(".hero-fade", { autoAlpha: 0, y: 24 });

      gsap
        .timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "+=120%",
            pin: true,
            scrub: true,
            onUpdate: (self) => {
              scrollState.hero = self.progress;
            },
          },
        })
        .to(".hero-content", { scale: 0.82, yPercent: -12, autoAlpha: 0, ease: "none" });
    },
    { scope: root }
  );

  // Play the intro once the preloader has gone.
  useGSAP(
    () => {
      if (!entered || !split.current) return;
      gsap.to(scrollState, { intro: 1, duration: 1.6, ease: "expo.out" });
      gsap.to(split.current.chars, { yPercent: 0, duration: 1.1, stagger: 0.035, ease: "expo.out", delay: 0.15 });
      gsap.to(".hero-fade", { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "power3.out", delay: 0.7 });
    },
    { scope: root, dependencies: [entered] }
  );

  return (
    <section ref={root} id="top" className="relative h-svh w-full overflow-hidden">
      <div className="absolute inset-0">
        <HeroScene />
      </div>

      <div className="hero-content pointer-events-none relative z-10 flex h-full flex-col items-center justify-center px-4 pb-10 pt-24 text-center">
        <p className="hero-fade mb-5 rounded-full border border-ink/10 bg-surface/50 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-ink/70 backdrop-blur">
          {site.college} · {site.city}
        </p>

        <h1 className="hero-title text-[clamp(3.4rem,min(13vw,21svh),11rem)] font-bold leading-[0.9] tracking-tight text-ink">
          GDG on
          <br />
          Camp<span className="text-g-red">us</span>
        </h1>

        <p className="hero-fade mt-6 max-w-md text-base text-ink/70 sm:text-lg">{site.tagline}</p>

        <div className="hero-fade pointer-events-auto mt-8 flex flex-wrap items-center justify-center gap-3">
          {site.ticketsOpen && (
            <Link href="/book" className="btn-glass btn-glass--dark">
              Book ticket <span aria-hidden>→</span>
            </Link>
          )}
          <a href="#events" className="btn-glass">
            See events <span aria-hidden>→</span>
          </a>
        </div>
      </div>

      <div className="hero-fade absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[11px] uppercase tracking-[0.25em] text-ink/50">
        Scroll
      </div>
    </section>
  );
}
