"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { site } from "@/lib/site";

// Numbers count up the first time they scroll into view.
export default function Stats() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>(".stat-num").forEach((el) => {
        const target = Number(el.dataset.value);
        const obj = { v: 0 };
        gsap.to(obj, {
          v: target,
          duration: 1.8,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
          onUpdate: () => {
            el.textContent = Math.round(obj.v).toLocaleString("en-IN");
          },
        });
      });
      gsap.from(".stat", {
        y: 60,
        autoAlpha: 0,
        stagger: 0.12,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: { trigger: root.current, start: "top 80%" },
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} className="mx-auto grid max-w-6xl gap-10 px-5 py-28 sm:grid-cols-3">
      {site.stats.map((s) => (
        <div key={s.label} className="stat border-t border-ink/15 pt-6">
          <div className="text-[clamp(3.5rem,8vw,6rem)] font-bold leading-none tracking-tight">
            <span className="stat-num" data-value={s.value}>
              0
            </span>
            {s.suffix}
          </div>
          <div className="mt-3 text-sm uppercase tracking-[0.2em] text-ink/60">{s.label}</div>
        </div>
      ))}
    </section>
  );
}
