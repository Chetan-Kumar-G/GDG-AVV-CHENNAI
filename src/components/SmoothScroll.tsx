"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger, scrollState } from "@/lib/gsap";

let lenisInstance: Lenis | null = null;
export const getLenis = () => lenisInstance;

const SMOOTH_LERP = 0.09; // how smooth the scrolling feels (1 = no smoothing)

// Smooth scrolling (Lenis) for the landing page.
//   locked: hold the page still, e.g. while the preloader is showing.
//   calm:   turn the smoothing off ("I don't like animations").
//
// Both are props rather than one-off calls because Next keeps the page alive (hidden)
// when you navigate away and re-runs the effects below when you come back. Reading them
// from the page's state means scrolling comes back exactly as the visitor left it.
export default function SmoothScroll({
  children,
  locked,
  calm,
}: {
  children: React.ReactNode;
  locked: boolean;
  calm: boolean;
}) {
  const shownBefore = useRef(false);

  // Create Lenis and drive it from GSAP's ticker so scroll and animations stay in sync.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";

    const lenis = new Lenis({ lerp: SMOOTH_LERP });
    lenisInstance = lenis;
    lenis.on("scroll", (e: Lenis) => {
      scrollState.velocity = e.velocity;
      ScrollTrigger.update();
    });

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Re-measure pinned sections once the web font has loaded...
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    // ...and when coming back to the page, since it was measured while hidden.
    if (shownBefore.current) requestAnimationFrame(() => ScrollTrigger.refresh());
    shownBefore.current = true;

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisInstance = null;
    };
  }, []);

  // Apply locked / calm. Runs right after the effect above (so on first load and on every
  // return to the page) and again whenever they change.
  useEffect(() => {
    const lenis = lenisInstance;
    if (!lenis) return;
    lenis.options.lerp = calm ? 1 : SMOOTH_LERP;
    if (locked) {
      window.scrollTo(0, 0); // the preloader -> hero sequence starts at the top
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [locked, calm]);

  return <>{children}</>;
}
