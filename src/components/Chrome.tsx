"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { getLenis } from "./SmoothScroll";
import Logo from "./Logo";
import { site } from "@/lib/site";

// Fixed UI around the page: top nav and bottom progress bar.
export function Nav({ visible, account, off = [] }: { visible: boolean; account?: React.ReactNode; off?: string[] }) {
  const root = useRef<HTMLElement>(null);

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

  const go = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    getLenis()?.scrollTo(target, { duration: 1.6 });
  };

  return (
    <header ref={root} className="fixed inset-x-0 top-0 z-50 invisible opacity-0">
      <nav className="pr-lamp-lane mx-auto flex max-w-7xl items-center justify-between py-4 pl-4 sm:pl-6">
        <a href="#top" onClick={(e) => go(e, "#top")} className="flex items-center gap-2.5">
          <Logo className="w-10" />
          <span className="text-sm font-semibold tracking-tight">{site.chapter}</span>
        </a>
        <div className="flex items-center gap-2">
          <a href="#about" onClick={(e) => go(e, "#about")} className="btn-glass hidden sm:inline-flex">
            About
          </a>
          <a href="#events" onClick={(e) => go(e, "#events")} className="btn-glass hidden sm:inline-flex">
            Events
          </a>
          {!off.includes("ask") && (
            <Link href="/ask" className="btn-glass hidden sm:inline-flex">
              Ask AI
            </Link>
          )}
          {!off.includes("store") && (
            <Link href="/store" className="btn-glass hidden sm:inline-flex">
              Store
            </Link>
          )}
          <Link href="/team" className="btn-glass hidden sm:inline-flex">
            Team
          </Link>
          {account}
          {site.ticketsOpen && (
            <Link href="/book" className="btn-glass btn-glass--dark">
              Book ticket
            </Link>
          )}
        </div>
      </nav>
    </header>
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

export function Footer() {
  return (
    <footer className="bg-night px-5 py-14 text-white/70 dark:border-t dark:border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Logo className="w-12" stroke="#000" />
          <div>
            <div className="font-semibold text-white">{site.chapter}</div>
            <div className="text-sm">{site.college}</div>
          </div>
        </div>
        <div className="space-y-2 text-sm sm:text-right">
          <p>Made by students, for students. Not an official Google website.</p>
          <nav className="flex flex-wrap gap-4 sm:justify-end">
            {site.chapterUrl && (
              <a href={site.chapterUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Official chapter page
              </a>
            )}
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/refunds" className="hover:text-white">
              Refunds
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
