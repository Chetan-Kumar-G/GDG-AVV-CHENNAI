"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { timeLeft } from "@/lib/countdown";

// One clock for every countdown on the page.
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(f: () => void) {
  listeners.add(f);
  now = Date.now();
  timer ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((l) => l());
  }, 1000);
  return () => {
    listeners.delete(f);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
/** The time now, or 0 on the server, so the first render matches. */
const useNow = () => useSyncExternalStore(subscribe, () => now || (now = Date.now()), () => 0);

/** Reloads the page once when the time is reached, to show what comes next. */
function useArrival(target: number, at: number) {
  const router = useRouter();
  const waiting = useRef(false);
  useEffect(() => {
    if (!at) return;
    if (at < target) waiting.current = true;
    else if (waiting.current) {
      waiting.current = false;
      router.refresh();
    }
  }, [at, target, router]);
}

/** Large tiles for the top of an event. `spoken` is what a screen reader says instead of ticking numbers. */
export default function Countdown({ to, label, spoken, color = "#4285F4" }: { to: string; label: string; spoken: string; color?: string }) {
  const at = useNow();
  const target = Date.parse(to);
  useArrival(target, at);
  const left = timeLeft(target, at || target);
  return (
    <section className="relative mt-6 overflow-hidden rounded-3xl bg-night p-5 text-white sm:p-7" aria-label={label}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full opacity-40 blur-3xl" style={{ background: color }} />
      <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{label}</p>
      <p className="sr-only">{spoken}</p>
      <div aria-hidden="true" className="relative mt-3 grid grid-cols-4 gap-2 sm:max-w-md sm:gap-3">
        {(["days", "hours", "minutes", "seconds"] as const).map((unit) => (
          <div key={unit} className="rounded-2xl bg-white/10 py-3 text-center ring-1 ring-white/10 backdrop-blur">
            <span className="block font-mono text-3xl font-bold tabular-nums sm:text-4xl">{at ? String(left[unit]).padStart(2, "0") : "--"}</span>
            <span className="mt-1 block text-[10px] uppercase tracking-wider text-white/55 sm:text-[11px]">{unit === "minutes" ? "mins" : unit === "seconds" ? "secs" : unit}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** A small "in 3d 4h" for lists. */
export function CountdownChip({ to, prefix = "in" }: { to: string; prefix?: string }) {
  const at = useNow();
  const target = Date.parse(to);
  if (!at || at >= target) return null;
  const { days, hours, minutes, seconds } = timeLeft(target, at);
  const text = days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m ${seconds}s`;
  return (
    <span className="rounded-full bg-ink/5 px-2.5 py-0.5 font-mono text-xs tabular-nums text-ink/70">
      ⏱ {prefix} {text}
    </span>
  );
}
