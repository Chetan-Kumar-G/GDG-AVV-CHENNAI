"use client";

import { useState } from "react";
import { solid } from "./ui";

// Study Jams: find the line with the bug.
const ROUNDS = [
  { lang: "Kotlin", lines: ["val members = 40", "members = members + 1", "println(members)"], bug: 1, why: "A val can't be reassigned. Declare it with var." },
  { lang: "JavaScript", lines: ["const list = [1, 2, 3];", "for (let i = 0; i <= list.length; i++) {", "  console.log(list[i]);", "}"], bug: 1, why: "<= runs one step too far. Use <." },
  { lang: "Python", lines: ["def greet(name):", "    message = 'Hi ' + name", "    print(mesage)"], bug: 2, why: "Spelling: it's message, not mesage." },
];

export default function BugHunt() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  if (round === ROUNDS.length) {
    return (
      <div className="text-center">
        <p className="text-5xl font-bold">
          {score}/{ROUNDS.length}
        </p>
        <p className="mt-2 text-white/85">{score === ROUNDS.length ? "Clean sweep. You'd enjoy a Study Jam." : "That's what Study Jams are for."}</p>
        <button type="button" className={`${solid} mt-5`} onClick={() => (setRound(0), setScore(0), setPicked(null))}>
          Play again
        </button>
      </div>
    );
  }

  const r = ROUNDS[round];
  const choose = (i: number) => {
    setPicked(i);
    if (i === r.bug) setScore((s) => s + 1);
  };
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">
        Tap the broken line · {r.lang} {round + 1}/{ROUNDS.length}
      </p>
      <div className="overflow-hidden rounded-2xl bg-black/50 py-2 font-mono text-[11px] sm:text-sm">
        {r.lines.map((line, i) => {
          const shown = picked !== null && i === r.bug ? "bg-g-green/60" : picked === i ? "bg-g-red/70" : "hover:bg-white/10";
          return (
            <button key={i} type="button" disabled={picked !== null} onClick={() => choose(i)} className={`flex w-full gap-3 px-3 py-1.5 text-left ${shown}`}>
              <span className="text-white/40">{i + 1}</span>
              <span className="whitespace-pre-wrap">{line}</span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="mt-3 min-h-20 text-sm">
        {picked !== null && (
          <>
            <p>
              {picked === r.bug ? "Got it. " : "Not that one. "}
              {r.why}
            </p>
            <button type="button" className={`${solid} mt-2`} onClick={() => (setRound(round + 1), setPicked(null))}>
              {round + 1 === ROUNDS.length ? "See score" : "Next"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
