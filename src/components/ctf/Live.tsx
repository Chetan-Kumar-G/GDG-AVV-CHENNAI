"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${s >= 86400 ? `${Math.floor(s / 86400)}d ` : ""}${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};

/** Counts down to `until`, reloads the figures every minute, and again when the time is up. */
export default function Live({ until, label }: { until: string; label: string }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const end = new Date(until).getTime();
    let ticks = 0;
    const id = setInterval(() => {
      const rest = end - Date.now();
      setLeft(rest);
      ticks++;
      if (rest <= 0) clearInterval(id);
      if ((rest <= 0 && rest > -2000) || (ticks % 60 === 0 && !document.hidden)) router.refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [until, router]);

  return (
    <p className="font-mono text-sm">
      {label} <span className="text-2xl font-bold tabular-nums text-g-green">{left === null ? "--:--:--" : clock(left)}</span>
    </p>
  );
}
