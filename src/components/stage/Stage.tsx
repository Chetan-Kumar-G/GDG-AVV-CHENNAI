"use client";

import { useEffect, useRef, useState } from "react";
import { useReady } from "@/components/portal/useReady";
import { confetti, sounds } from "./fx";
import Music from "./Music";
import Slides from "./Slides";
import { btn } from "./styles";
import Timer from "./Timer";
import Wall from "./Wall";
import { Announce, Scan, Scores, SoundBoard, TeamMaker } from "./Tools";
import Wheel from "./Wheel";

const TABS = ["Timer", "Message", "Slides", "Photo wall", "Wheel", "Teams", "Scores", "Sounds", "Music", "QR codes"] as const;
type Tab = (typeof TABS)[number];

type Props = { slug: string; title: string; photos: string[]; attendees: string[] };

/** The big screen during an event: one full-screen page with the tools an organiser reaches for. */
export default function Stage({ slug, title, photos, attendees }: Props) {
  const [tab, setTab] = useState<Tab>("Timer");
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // The tools remember things on this device, so they're drawn once the browser has taken over.
  const ready = useReady();
  const party = () => confetti(canvas.current);
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {});

  // Stops the laptop dimming mid-event, where the browser allows it.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const hold = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => (lock = l), () => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, []);

  const panels: Record<Tab, React.ReactNode> = ready
    ? {
        Timer: (
          <Timer
            slug={slug}
            onDone={() => {
              sounds.Alarm();
              party();
              setTab("Timer");
            }}
          />
        ),
        Message: <Announce slug={slug} />,
        Slides: <Slides slug={slug} photos={photos} active={tab === "Slides"} />,
        "Photo wall": <Wall slug={slug} active={tab === "Photo wall"} />,
        Wheel: (
          <Wheel
            slug={slug}
            attendees={attendees}
            onWin={() => {
              sounds.Fanfare();
              party();
            }}
          />
        ),
        Teams: <TeamMaker slug={slug} attendees={attendees} />,
        Scores: <Scores slug={slug} />,
        Sounds: <SoundBoard onConfetti={party} />,
        Music: <Music slug={slug} />,
        "QR codes": <Scan slug={slug} />,
      }
    : ({} as Record<Tab, React.ReactNode>);

  return (
    <div ref={root} className="fixed inset-0 z-[70] flex flex-col bg-[#101014] text-white [color-scheme:dark]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 px-4 py-3">
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
        <button type="button" onClick={full} className={btn}>
          Full screen
        </button>
        {/* A full page load, so the event page gets its own security settings back. */}
        <a href={`/events/${slug}`} className="text-sm text-white/60 hover:text-white">
          Exit
        </a>
        <nav aria-label="Tools" className="flex w-full gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-current={t === tab ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm ${t === tab ? "bg-white font-semibold text-black" : "text-white/70 hover:bg-white/10"}`}
            >
              {t}
            </button>
          ))}
        </nav>
      </header>
      {/* Every tool stays on the page, so a timer keeps counting and music keeps playing. */}
      <main className="flex-1 overflow-y-auto">
        {!ready && <p className="p-10 text-center text-white/50">Getting the stage ready…</p>}
        {TABS.map((t) => (
          <div key={t} hidden={t !== tab} className="min-h-full">
            <div className="mx-auto flex min-h-full max-w-6xl items-center justify-center px-4 py-8">{panels[t]}</div>
          </div>
        ))}
      </main>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
    </div>
  );
}
