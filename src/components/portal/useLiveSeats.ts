"use client";

import { useEffect, useState } from "react";

export type LiveSeats = { going: number; held: number; capacity: number | null; taken: string[]; mine: string };
const EVERY = 6_000;

/** Seat numbers that keep up with other people booking. Waits while the tab is hidden. */
export function useLiveSeats(eventId: string, first: LiveSeats) {
  const [live, setLive] = useState(first);
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/events/${eventId}/seats`, { cache: "no-store" }).catch(() => null);
      if (res?.ok && !stopped) {
        const seats = await res.json();
        setLive((old) => ({ ...old, ...seats }));
      }
    };
    load();
    const timer = setInterval(load, EVERY);
    document.addEventListener("visibilitychange", load);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [eventId]);
  // The lookup is shared by everyone; your own seat comes with the page.
  return { ...live, mine: first.mine };
}
