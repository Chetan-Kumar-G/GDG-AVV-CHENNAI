"use client";

import { useEffect } from "react";

const KEY = "club-tickets";
export type SavedTicket = { title: string; when: string; venue: string; seat: string; ends: string; qr: string };

// Storage can be blocked or full. The ticket on screen still works, so failures stay quiet.
function edit(change: (all: Record<string, SavedTicket>) => void) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "{}");
    change(all);
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

/** Keeps this entry code on the phone and makes the ticket page open without internet. */
export function SaveTicket({ eventId, ...ticket }: SavedTicket & { eventId: string }) {
  const { title, when, venue, seat, ends, qr } = ticket;
  useEffect(() => {
    edit((all) => void (all[eventId] = { title, when, venue, seat, ends, qr }));
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, [eventId, title, when, venue, seat, ends, qr]);
  return (
    <p className="mt-2 text-xs text-ink/50">
      Saved for offline use. With no signal, open{" "}
      {/* A plain link: this page lives outside the app. */}
      <a href="/offline/ticket.html" className="underline">
        your tickets
      </a>
      .
    </p>
  );
}

/** For an event this person no longer has a place at. */
export function ForgetTicket({ eventId }: { eventId: string }) {
  useEffect(() => edit((all) => void delete all[eventId]), [eventId]);
  return null;
}

export const forgetAllTickets = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {}
};
