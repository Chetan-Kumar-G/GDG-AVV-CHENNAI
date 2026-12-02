"use client";

import { useState } from "react";
import SmoothScroll, { getLenis } from "./SmoothScroll";
import Preloader from "./Preloader";
import Hero from "./Hero";
import Statement from "./Statement";
import Stats from "./Stats";
import Marquee from "./Marquee";
import Events from "./Events";
import CTA from "./CTA";
import { Nav, ProgressBar, Footer } from "./Chrome";
import { scrollState } from "@/lib/gsap";

export default function Landing() {
  const [entered, setEntered] = useState(false);

  const onEnter = (calm: boolean) => {
    const lenis = getLenis();
    if (calm) {
      // "I don't like animations": native-feeling scroll and no intro fly-in.
      if (lenis) lenis.options.lerp = 1;
      scrollState.intro = 1;
    }
    lenis?.start();
    setEntered(true);
  };

  return (
    <SmoothScroll>
      <Preloader onEnter={onEnter} />
      <Nav visible={entered} />
      <main>
        <Hero entered={entered} />
        <Statement />
        <Stats />
        <Marquee />
        <Events />
        <CTA />
      </main>
      <Footer />
      <ProgressBar />
    </SmoothScroll>
  );
}
