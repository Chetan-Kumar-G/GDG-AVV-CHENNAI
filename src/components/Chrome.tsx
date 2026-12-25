"use client";

import { useEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { getLenis } from "./SmoothScroll";

// Fixed UI around the home page: the shared header floating over it, and a progress bar.
export function Nav({ visible, children }: { visible: boolean; children?: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.to(root.current, { autoAlpha: visible ? 1 : 0, y: visible ? 0 : -20, duration: 0.8, ease: "power3.out" });
    },
    { dependencies: [visible] }
  );

  // Hide while scrolling down, show while scrolling up.
  useEffect(() => {
    if (!visible) return;
    let lastDir = 0;
    const id = setInterval(() => {
      const lenis = getLenis();
      if (!lenis) return;
      clearInterval(id);
      lenis.on("scroll", (l: typeof lenis) => {
        const dir = l.scroll < 80 ? -1 : l.direction;
        if (dir === lastDir || dir === 0) return;
        lastDir = dir;
        gsap.to(root.current, { yPercent: dir === 1 ? -130 : 0, duration: 0.5, ease: "power3.out" });
      });
    }, 50);
    return () => clearInterval(id);
  }, [visible]);

  return (
    <div ref={root} className="fixed inset-x-0 top-0 z-50 invisible opacity-0">
      {children}
    </div>
  );
}

export function ProgressBar() {
  const bar = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.fromTo(
      bar.current,
      { scaleX: 0 },
      { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } }
    );
  });
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 h-1">
      <div
        ref={bar}
        className="h-full origin-left"
        style={{ background: "linear-gradient(90deg,#4285F4,#EA4335,#F9AB00,#34A853)" }}
      />
    </div>
  );
}
