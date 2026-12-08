"use client";

import { useState } from "react";
import SmoothScroll from "./SmoothScroll";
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
  const [calm, setCalm] = useState(false);

  const onEnter = (noAnimations: boolean) => {
    // "I don't like animations": native-feeling scroll and no intro fly-in.
    if (noAnimations) scrollState.intro = 1;
    setCalm(noAnimations);
    setEntered(true);
  };

  return (
    <SmoothScroll locked={!entered} calm={calm}>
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
