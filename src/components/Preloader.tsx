"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import Logo from "./Logo";

export default function Preloader({ onEnter }: { onEnter: (calm: boolean) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  // Intro: pills pop in, a 0 -> 100 counter runs, then the buttons appear.
  useGSAP(
    () => {
      const tl = gsap.timeline({ delay: 0.2 });
      const count = { v: 0 };

      tl.set(".pl-logo", { autoAlpha: 1 })
        .from(".pl-pill", {
          scale: 0,
          transformOrigin: "50% 50%",
          duration: 0.8,
          stagger: 0.12,
          ease: "back.out(2.2)",
        })
        .to(
          count,
          {
            v: 100,
            duration: 1.4,
            ease: "power2.inOut",
            onUpdate: () => {
              if (counter.current) counter.current.textContent = `${Math.round(count.v)}`;
            },
          },
          0
        )
        .to(".logo-left", { x: -10, duration: 0.5, ease: "power3.out" }, ">-0.2")
        .to(".logo-right", { x: 10, duration: 0.5, ease: "power3.out" }, "<")
        .to(".pl-count", { autoAlpha: 0, duration: 0.3 }, "<")
        .to(".pl-cta", { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.7, ease: "power3.out" }, "<0.1");

      // Gentle idle float on the logo.
      gsap.to(".pl-logo", { y: -8, duration: 1.6, repeat: -1, yoyo: true, ease: "sine.inOut" });
    },
    { scope: root }
  );

  const exit = (calm: boolean) => {
    if (calm) {
      setGone(true);
      onEnter(true);
      return;
    }
    const q = gsap.utils.selector(root);
    const tl = gsap.timeline({ onComplete: () => setGone(true) });
    tl.to(q(".pl-cta"), { autoAlpha: 0, y: -12, duration: 0.3, stagger: 0.05 })
      .to(q(".logo-left"), { x: -140, rotate: -25, transformOrigin: "50% 50%", duration: 0.9, ease: "expo.inOut" }, 0)
      .to(q(".logo-right"), { x: 140, rotate: 25, transformOrigin: "50% 50%", duration: 0.9, ease: "expo.inOut" }, 0)
      .to(q(".pl-pill"), { scale: 0, duration: 0.45, stagger: 0.05, ease: "back.in(2)" }, 0.45)
      .to(root.current, { clipPath: "inset(0% 0% 100% 0%)", duration: 1.1, ease: "expo.inOut" }, 0.6)
      .call(() => onEnter(false), [], 0.9);
  };

  if (gone) return null;

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-paper"
      style={{ clipPath: "inset(0% 0% 0% 0%)" }}
    >
      <div className="pl-logo" style={{ visibility: "hidden" }}>
        <Logo className="w-[min(72vw,30rem)]" pillClass="pl-pill" />
      </div>

      <div className="pl-count mt-10 font-mono text-sm tracking-widest text-ink/50">
        <span ref={counter}>0</span>%
      </div>

      <button
        onClick={() => exit(false)}
        className="pl-cta group mt-6 text-2xl sm:text-3xl text-ink"
        style={{ visibility: "hidden", opacity: 0, transform: "translateY(20px)" }}
      >
        Enter the GDG experience{" "}
        <span className="inline-block transition-transform duration-300 group-hover:translate-x-2">→</span>
      </button>
      <button
        onClick={() => exit(true)}
        className="pl-cta mt-5 text-[11px] font-medium uppercase tracking-[0.2em] text-ink/60 hover:text-ink"
        style={{ visibility: "hidden", opacity: 0, transform: "translateY(20px)" }}
      >
        I don&apos;t like animations →
      </button>
    </div>
  );
}
