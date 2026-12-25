"use client";

import Counter from "@/components/bits/Counter";
import { useLiveSeats, type LiveSeats } from "./useLiveSeats";

export function SeatsLeft({ going, held, capacity }: Pick<LiveSeats, "going" | "held" | "capacity">) {
  const left = capacity ? Math.max(0, capacity - going - held) : null;
  return (
    <p className="text-sm text-ink/60" aria-live="polite">
      {going} going{held > 0 && ` · ${held} kept for teams`}
      {left !== null && (
        <>
          {" · "}
          <strong className={left === 0 ? "text-g-red" : left <= 10 ? "text-g-yellow" : "text-success"}>
            {left === 0 ? "full" : <><Counter value={left} fontSize="1em" locale="en-IN" intro={false} /> seat{left === 1 ? "" : "s"} left</>}
          </strong>
          <span className="ml-2 text-xs text-ink/40">live</span>
        </>
      )}
    </p>
  );
}

export default function SeatCount({ eventId, first }: { eventId: string; first: LiveSeats }) {
  return <SeatsLeft {...useLiveSeats(eventId, first)} />;
}
