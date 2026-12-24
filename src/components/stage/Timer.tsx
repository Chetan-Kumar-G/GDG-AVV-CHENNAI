"use client";

import { useEffect, useRef, useState } from "react";
import { sounds } from "./fx";
import { btn, field, primary } from "./styles";
import { useStored } from "./useStored";

type State = { endsAt: number | null; left: number; label: string };

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

const PRESETS = [1, 5, 10, 15, 30, 60];

export default function Timer({ slug, onDone }: { slug: string; onDone: () => void }) {
  // The finishing time is saved, not a tick count, so a reload or a sleeping laptop loses nothing.
  const [timer, setTimer] = useStored<State>(`stage:${slug}:timer`, { endsAt: null, left: 5 * 60_000, label: "" });
  const [now, setNow] = useState(() => Date.now());
  const [custom, setCustom] = useState({ h: "", m: "" });
  const running = timer.endsAt !== null;
  const left = timer.endsAt === null ? timer.left : Math.max(0, timer.endsAt - now);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (timer.endsAt === null) return;
    const end = timer.endsAt;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t < end) return;
      clearInterval(id);
      setTimer((s) => ({ ...s, endsAt: null, left: 0 }));
      done.current();
    }, 200);
    return () => clearInterval(id);
  }, [timer.endsAt, setTimer]);

  const set = (ms: number) => setTimer((s) => ({ ...s, endsAt: null, left: ms }));
  const toggle = () => {
    const t = Date.now();
    setNow(t);
    sounds.Tick(); // also lets the alarm play later
    setTimer((s) => (s.endsAt === null ? { ...s, endsAt: t + (s.left || 60_000) } : { ...s, endsAt: null, left: Math.max(0, s.endsAt - t) }));
  };
  const minutes = (Number(custom.h) || 0) * 60 + (Number(custom.m) || 0);

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <input
        value={timer.label}
        onChange={(e) => setTimer((s) => ({ ...s, label: e.target.value }))}
        maxLength={60}
        placeholder="What's being timed? e.g. Hacking ends in"
        aria-label="Timer label"
        className="w-full max-w-2xl bg-transparent text-center text-2xl font-semibold text-white placeholder:text-white/30 sm:text-4xl"
      />
      <p role="timer" className={`font-mono text-[18vw] font-bold leading-none tabular-nums ${running && left <= 10_000 ? "animate-pulse text-g-red" : left === 0 ? "text-g-red" : ""}`}>
        {clock(left)}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={toggle} className={primary}>
          {running ? "Pause" : "Start"}
        </button>
        <button type="button" onClick={() => set(left + 60_000)} disabled={running} className={btn}>
          +1 min
        </button>
        {PRESETS.map((m) => (
          <button key={m} type="button" onClick={() => set(m * 60_000)} className={btn}>
            {m} min
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2 text-sm text-white/60"
        onSubmit={(e) => {
          e.preventDefault();
          if (minutes > 0) set(Math.min(minutes, 99 * 60) * 60_000);
        }}
      >
        <input value={custom.h} onChange={(e) => setCustom({ ...custom, h: e.target.value })} inputMode="numeric" maxLength={2} aria-label="Hours" placeholder="0" className={`${field} w-16 text-center`} />
        hours
        <input value={custom.m} onChange={(e) => setCustom({ ...custom, m: e.target.value })} inputMode="numeric" maxLength={3} aria-label="Minutes" placeholder="0" className={`${field} w-16 text-center`} />
        minutes
        <button type="submit" className={btn}>
          Set
        </button>
      </form>
    </div>
  );
}
