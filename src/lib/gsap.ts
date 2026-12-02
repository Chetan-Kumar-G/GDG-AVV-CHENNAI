"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

export { gsap, ScrollTrigger, SplitText, useGSAP };

// Shared values that the WebGL scene reads every frame.
export const scrollState = {
  intro: 0, // 0 -> 1 when the visitor clicks "Enter"
  hero: 0, // scroll progress through the pinned hero
  velocity: 0, // Lenis scroll velocity
};
