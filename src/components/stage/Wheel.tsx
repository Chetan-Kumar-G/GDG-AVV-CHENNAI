"use client";

import { useState } from "react";
import { sounds } from "./fx";
import { btn, field, primary } from "./styles";
import { useStored } from "./useStored";

const COLOURS = ["#4285f4", "#ea4335", "#f29900", "#34a853", "#a142f4", "#12a4af"];
const SPIN_MS = 4000;

const random = (below: number) => crypto.getRandomValues(new Uint32Array(1))[0] % below;
export const toNames = (text: string) => text.split("\n").map((n) => n.trim()).filter(Boolean);

export default function Wheel({ slug, attendees, onWin }: { slug: string; attendees: string[]; onWin: () => void }) {
  const [text, setText] = useStored(`stage:${slug}:wheel`, "Team A\nTeam B\nTeam C\nTeam D");
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState("");
  const names = toNames(text);
  const slice = 360 / Math.max(names.length, 1);

  const spin = () => {
    if (spinning || names.length < 2) return;
    const i = random(names.length);
    // Several full turns, ending with the winner's slice under the pointer.
    const middle = i * slice + slice / 2;
    setTurn((t) => t + 360 * 5 + ((360 - middle - (t % 360) + 360) % 360));
    setSpinning(true);
    setWinner("");
    sounds.Tick();
    setTimeout(() => {
      setSpinning(false);
      setWinner(names[i]);
      onWin();
    }, SPIN_MS);
  };

  const background = `conic-gradient(${names.map((_, i) => `${COLOURS[(i === names.length - 1 && i % COLOURS.length === 0 ? 1 : i) % COLOURS.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(",")})`;

  return (
    <div className="grid w-full items-center gap-8 lg:grid-cols-[1fr_18rem]">
      <div className="flex flex-col items-center gap-5">
        <div className="relative aspect-square w-full max-w-[min(62vh,32rem)]">
          <span aria-hidden className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-2 border-x-[16px] border-t-[30px] border-x-transparent border-t-white" />
          <div
            className="size-full overflow-hidden rounded-full"
            style={{ background, transform: `rotate(${turn}deg)`, transition: `transform ${SPIN_MS}ms cubic-bezier(0.17, 0.67, 0.12, 1)` }}
          >
            {names.length <= 24 &&
              names.map((n, i) => (
                <span key={`${n}-${i}`} className="absolute inset-0 flex justify-center pt-[9%] text-sm font-semibold text-white" style={{ transform: `rotate(${i * slice + slice / 2}deg)` }}>
                  <span className="h-fit max-h-[36%] overflow-hidden [writing-mode:vertical-rl]">{n}</span>
                </span>
              ))}
          </div>
        </div>
        <p aria-live="polite" className="min-h-12 text-center text-4xl font-bold">
          {winner && `🎉 ${winner}`}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={spin} disabled={spinning || names.length < 2} className={primary}>
            Spin
          </button>
          {winner && (
            <button
              type="button"
              className={btn}
              onClick={() => {
                const at = names.indexOf(winner);
                setText(names.filter((_, i) => i !== at).join("\n"));
                setWinner("");
              }}
            >
              Remove winner
            </button>
          )}
        </div>
      </div>
      <div className="space-y-3">
        <label className="block text-sm text-white/60">
          Names, one a line ({names.length})
          <textarea value={text} onChange={(e) => setText(e.target.value)} disabled={spinning} rows={12} className={`${field} mt-1 w-full`} />
        </label>
        {attendees.length > 0 && (
          <button type="button" onClick={() => setText(attendees.join("\n"))} disabled={spinning} className={btn}>
            Use attendee names ({attendees.length})
          </button>
        )}
      </div>
    </div>
  );
}
