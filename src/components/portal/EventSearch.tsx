"use client";

import { useState } from "react";

/** Filters cards drawn on the server, as you type. */
export default function EventSearch({ items }: { items: { id: string; text: string; card: React.ReactNode }[] }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = items.filter((i) => words.every((w) => i.text.toLowerCase().includes(w)));
  return (
    <>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search past events by name, type or place"
        aria-label="Search past events"
        className="mt-3 w-full max-w-md rounded-full border border-ink/10 bg-surface px-4 py-2.5 text-[15px]"
      />
      <p className="sr-only" aria-live="polite">
        {found.length} events
      </p>
      {found.length === 0 && <p className="mt-4 text-sm text-ink/50">No past event matches that.</p>}
      {/* Each card brings its own <li>, keyed where it was made. */}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{found.map((i) => i.card)}</ul>
    </>
  );
}
