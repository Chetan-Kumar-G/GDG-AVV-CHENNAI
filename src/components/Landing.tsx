"use client";

import { useState, type ReactNode } from "react";
import SmoothScroll from "./SmoothScroll";
import Preloader from "./Preloader";
import Hero from "./Hero";
import Statement from "./Statement";
import IntroVideo from "./IntroVideo";
import Stats from "./Stats";
import Marquee from "./Marquee";
import Events from "./Events";
import CTA from "./CTA";
import { Nav, ProgressBar, Footer } from "./Chrome";
import { scrollState } from "@/lib/gsap";
import { site } from "@/lib/site";

// `live`, `community` and `account` are rendered on the server (they need settings and the database).
export default function Landing({ live, community, account, off }: { live?: ReactNode; community?: ReactNode; account?: ReactNode; off?: string[] }) {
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
      <Nav visible={entered} account={account} off={off} />
      <main>
        <Hero entered={entered} />
        {live}
        <Statement />
        <section aria-label="What is GDG on Campus?" className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="mb-6 text-center text-3xl font-semibold tracking-tight sm:text-4xl">What is GDG on Campus?</h2>
          <IntroVideo />
        </section>
        <Stats />
        <Marquee />
        <Events />
        {community}
        {site.ticketsOpen && <CTA />}
      </main>
      <Footer />
      <ProgressBar />
    </SmoothScroll>
  );
}
