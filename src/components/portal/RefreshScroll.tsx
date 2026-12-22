"use client";

import { useEffect } from "react";
import { ScrollTrigger } from "@/lib/gsap";

// The home page's scroll animations measure the page; re-measure when a section appears late.
export default function RefreshScroll() {
  useEffect(() => ScrollTrigger.refresh(), []);
  return null;
}
