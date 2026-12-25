"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { getLenis } from "./SmoothScroll";
import { site } from "@/lib/site";
import Logo from "./Logo";
import PlayCard from "./play/PlayCard";

// Vertical scroll drives a horizontal track of cards.
export default function Events() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  // How far down the page the sideways scroll begins.
  const pinStart = useRef<() => number>(null);
  const reveal = (card: HTMLElement, focused: Element) => {
    if (!pinStart.current || !focused.matches(":focus-visible")) return;
    const box = card.getBoundingClientRect();
    if (box.left >= 0 && box.right <= window.innerWidth) return;
    const top = pinStart.current() + card.offsetLeft - (window.innerWidth - card.offsetWidth) / 2;
    getLenis()?.scrollTo(top, { immediate: true });
  };

  useGSAP(
    () => {
      const el = track.current!;
      const distance = () => el.scrollWidth - window.innerWidth;

      const move = gsap.to(el, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: root.current,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      });

      pinStart.current = () => move.scrollTrigger!.start;

      // Each card's big number drifts inside the card (parallax inside the horizontal scroll).
      gsap.utils.toArray<HTMLElement>(".ev-card").forEach((card) => {
        gsap.fromTo(
          card.querySelector(".ev-num"),
          { xPercent: 40 },
          {
            xPercent: -40,
            ease: "none",
            scrollTrigger: { trigger: card, containerAnimation: move, start: "left right", end: "right left", scrub: true },
          }
        );
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id="events" className="relative h-svh overflow-clip">
      <div ref={track} className="flex h-full items-center gap-6 pl-5 pr-[10vw] will-change-transform sm:gap-8 sm:pl-[8vw]">
        <div className="w-[80vw] shrink-0 sm:w-[34vw]">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.25em] text-ink/50">What we do</p>
          <h2 className="text-[clamp(3rem,7vw,6.5rem)] font-bold leading-[0.95] tracking-tight">
            Events all
            <br />
            year round.
          </h2>
          <p className="mt-6 max-w-sm text-ink/70">Keep scrolling to see what happens at a GDG on Campus chapter. Each card has something to play.</p>
        </div>

        {site.events.map((ev, i) => (
          <article
            key={ev.title}
            onFocus={(e) => reveal(e.currentTarget, e.target)}
            className="ev-card relative flex h-[68svh] w-[80vw] shrink-0 flex-col justify-end overflow-hidden rounded-[2rem] p-7 text-white shadow-2xl sm:w-[42vw] sm:p-10"
            style={{ background: `linear-gradient(150deg, ${ev.color} 0%, color-mix(in srgb, ${ev.color} 55%, #000) 100%)` }}
          >
            <span className="ev-num pointer-events-none absolute -top-6 right-2 text-[14rem] font-bold leading-none text-white/15 sm:text-[18rem]">
              0{i + 1}
            </span>
            <Logo className="absolute left-7 top-7 w-16 opacity-90 sm:left-10 sm:top-10" stroke="rgba(0,0,0,0.25)" />
            <PlayCard kind={ev.kind} title={ev.title}>
              <span className="mb-4 block w-fit rounded-full bg-white/20 px-3 py-1 text-xs font-medium uppercase tracking-widest backdrop-blur">
                {ev.kind}
              </span>
              <h3 className="text-4xl font-bold tracking-tight sm:text-6xl">{ev.title}</h3>
              <p className="mt-3 max-w-md text-white/85 sm:text-lg">{ev.text}</p>
            </PlayCard>
          </article>
        ))}
      </div>
    </section>
  );
}
