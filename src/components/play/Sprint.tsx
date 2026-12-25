"use client";

import { useState } from "react";
import { chip, solid } from "./ui";

// Solution Challenge: spend your 36 hours well enough to ship.
const PROBLEMS = ["Campus food waste", "Lectures everyone can follow", "Saving water in hostels"];
const HOURS = 36;
const MOVES = [
  { label: "💻 Code", hours: 6, progress: 22, energy: -25, note: "Features are landing." },
  { label: "🧪 Test", hours: 4, progress: 12, energy: -10, note: "Caught a crash before the judges did." },
  { label: "😴 Sleep", hours: 6, progress: 0, energy: 55, note: "Brain restored." },
  { label: "🍕 Pizza", hours: 2, progress: 0, energy: 20, note: "Team morale is up." },
];
const START = { hours: HOURS, progress: 0, energy: 100, note: "The clock is running." };

export default function Sprint() {
  const [problem, setProblem] = useState("");
  const [s, setS] = useState(START);
  const shipped = s.progress >= 100;
  const over = shipped || s.hours <= 0;

  if (!problem) {
    return (
      <div>
        <p className="mb-3 text-sm font-semibold">36 hours. Pick a problem to solve.</p>
        <div className="flex flex-col items-start gap-2">
          {PROBLEMS.map((p) => (
            <button key={p} type="button" className={chip} onClick={() => (setProblem(p), setS(START))}>
              {p}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const act = (m: (typeof MOVES)[number]) => {
    // Coding or testing while exhausted only gets half as far.
    const tired = m.energy < 0 && s.energy < 30;
    setS({
      hours: Math.max(0, s.hours - m.hours),
      progress: Math.min(100, s.progress + (tired ? m.progress / 2 : m.progress)),
      energy: Math.max(0, Math.min(100, s.energy + m.energy)),
      note: tired ? "Too tired: half of that was bugs. Rest!" : m.note,
    });
  };

  const bar = (label: string, value: number, colour: string) => (
    <div className="mb-2 flex items-center gap-2 text-xs">
      <span className="w-14">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-black/40">
        <span className={`block h-full rounded-full transition-[width] duration-500 ${colour}`} style={{ width: `${value}%` }} />
      </span>
      <span className="w-9 text-right tabular-nums">{Math.round(value)}%</span>
    </div>
  );

  return (
    <div>
      <p className="text-sm text-white/80">{problem}</p>
      <p className="my-1 text-4xl font-bold tabular-nums">{s.hours}h left</p>
      {bar("Project", s.progress, "bg-g-green")}
      {bar("Energy", s.energy, "bg-g-yellow")}
      <p aria-live="polite" className="my-2 min-h-10 text-sm">
        {shipped ? `🚀 Shipped with ${s.hours}h to spare. The judges love it.` : over ? "⏰ Time's up. A good demo of what you learned. Try another plan." : s.note}
      </p>
      {over ? (
        <button type="button" className={solid} onClick={() => setProblem("")}>
          Start over
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {MOVES.map((m) => (
            <button key={m.label} type="button" className={chip} onClick={() => act(m)}>
              {m.label} <span className="text-white/60">{m.hours}h</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
