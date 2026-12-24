"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { isPremium, seatLabel, type SeatPlan } from "@/lib/venues";
import { SeatsLeft } from "./SeatCount";
import { useLiveSeats, type LiveSeats } from "./useLiveSeats";

// The 3D hall is only downloaded when a seat map is on screen, and only runs in the browser.
const SeatView = dynamic(() => import("@/components/SeatView3D"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-ink/50">Loading the view…</div>,
});

/**
 * Pick one seat: a flat map (works with a keyboard and on any phone) and the view from it.
 * Sits inside the sign-up form, which receives the choice as the "seat" field.
 */
export default function SeatChooser({ eventId, plan, first, readOnly, noCount, premiumRows = 0, premiumExtra = 0 }: { eventId: string; plan: SeatPlan; first: LiveSeats; readOnly?: boolean; noCount?: boolean; premiumRows?: number; premiumExtra?: number }) {
  const live = useLiveSeats(eventId, first);
  const [picked, setPicked] = useState(first.mine);
  const [show3d, setShow3d] = useState(true);
  const taken = new Set(live.taken.filter((s) => s !== live.mine));
  const lost = picked !== "" && taken.has(picked); // someone else got there first
  const seat = lost ? "" : picked;

  return (
    <div className="space-y-3">
      {!noCount && <SeatsLeft going={live.going} held={live.held} capacity={live.capacity} />}
      <input type="hidden" name="seat" value={seat} />
      <div className="overflow-x-auto rounded-2xl p-3 ring-1 ring-ink/10">
        <p className="mx-auto mb-3 w-2/3 rounded-b-2xl bg-ink/10 py-1 text-center text-xs font-medium uppercase tracking-widest">{plan.front}</p>
        <div className="mx-auto w-max space-y-1">
          {Array.from({ length: plan.rows }, (_, row) => (
            <div key={row} className="flex items-center gap-1">
              <span className="w-4 text-xs text-ink/40">{seatLabel(row, 0)[0]}</span>
              {Array.from({ length: plan.perRow }, (_, col) => {
                const label = seatLabel(row, col);
                const gone = taken.has(label);
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={gone}
                    aria-pressed={seat === label}
                    aria-label={`Seat ${label}${gone ? ", taken" : ""}`}
                    title={gone ? `${label} is taken` : isPremium(label, premiumRows) ? `${label}, ₹${premiumExtra} extra` : label}
                    onClick={() => setPicked(label)}
                    className={`h-6 w-6 rounded-md text-[9px] font-medium ${plan.layout === "rows" && col === Math.ceil(plan.perRow / 2) ? "ml-3" : ""} ${
                      seat === label ? "bg-g-blue text-white" : gone ? "cursor-not-allowed bg-ink/40 text-transparent" : isPremium(label, premiumRows) ? "bg-g-yellow/25 ring-1 ring-g-yellow hover:bg-g-yellow/60" : "bg-ink/10 hover:bg-g-yellow/60"
                    }`}
                  >
                    {col + 1}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-sm" aria-live="polite">
        {lost ? <span className="text-g-red">Seat {picked} was just taken. Pick another.</span> : seat ? <>Seat <strong>{seat}</strong>{readOnly ? "" : " selected"}.{isPremium(seat, premiumRows) && ` Front row: ₹${premiumExtra} extra.`}</> : "Pick a seat to see the view from it."}
      </p>
      {premiumRows > 0 && <p className="text-xs text-ink/60">Yellow seats are front rows and cost ₹{premiumExtra} more.</p>}
      <button type="button" onClick={() => setShow3d(!show3d)} className="text-sm text-g-blue hover:underline">
        {show3d ? "Hide the 3D view" : "Show the 3D view"}
      </button>
      {show3d && (
        <figure>
          <div className="h-72 overflow-hidden rounded-2xl ring-1 ring-ink/10 sm:h-96">
            <SeatView plan={plan} taken={[...taken]} selected={seat} onPick={setPicked} />
          </div>
          <figcaption className="mt-1 text-xs text-ink/50">{seat ? `View from seat ${seat}. Drag to look around.` : "The whole room. Drag to turn, or tap a seat."} A model, not a photo.</figcaption>
        </figure>
      )}
    </div>
  );
}
