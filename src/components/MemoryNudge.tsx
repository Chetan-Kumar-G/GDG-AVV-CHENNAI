"use client";

import { useEffect, useState } from "react";
import { NUDGE_KEY } from "@/lib/nudge-key";

const LATER = 90 * 60_000;

/** During an event you signed up for: a small reminder to keep a memory of it. */
export default function MemoryNudge() {
  const [event, setEvent] = useState("");

  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        if (/^\/(memories|ctf)|\/stage$/.test(location.pathname)) return;
        const saved = localStorage.getItem(NUDGE_KEY);
        if (saved === "never" || Number(saved) > Date.now()) return;
        const data = (await (await fetch("/api/memory/nudge", { cache: "no-store" })).json()) as { event?: string };
        if (!stop && data.event) setEvent(data.event);
      } catch {
        // Offline or storage blocked: no reminder.
      }
    }
    const first = setTimeout(check, 8000);
    const again = setInterval(check, 10 * 60_000);
    return () => {
      stop = true;
      clearTimeout(first);
      clearInterval(again);
    };
  }, []);

  if (!event) return null;
  const close = (value: string) => {
    try {
      localStorage.setItem(NUDGE_KEY, value);
    } catch {
      // It will just ask again.
    }
    setEvent("");
  };
  return (
    <aside role="status" className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-sm rounded-3xl bg-surface p-5 shadow-2xl ring-1 ring-ink/10 sm:right-4 sm:left-auto">
      <p className="font-semibold">📸 Keep a memory of this</p>
      <p className="mt-1 text-sm text-ink/70">You&apos;re at {event}. Snap a photo or jot something down in your memory book.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <a href={`/memories?capture=1&event=${encodeURIComponent(event)}`} onClick={() => close(String(Date.now() + LATER))} className="rounded-full bg-ink px-4 py-2 font-medium text-surface">
          Capture now
        </a>
        <button type="button" onClick={() => close(String(Date.now() + LATER))} className="rounded-full px-4 py-2 ring-1 ring-ink/15">
          Later
        </button>
        <button type="button" onClick={() => close("never")} className="ml-auto text-xs text-ink/60 underline">
          Don&apos;t show again
        </button>
      </div>
    </aside>
  );
}
