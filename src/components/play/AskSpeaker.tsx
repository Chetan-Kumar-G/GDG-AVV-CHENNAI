"use client";

import { useEffect, useState } from "react";
import { chip } from "./ui";

// Tech Talks: put a question to a speaker and applaud. The speaker is made up.
const QUESTIONS = [
  { q: "How do I start?", a: "Pick one tiny thing you wish existed and build it badly. Then build it again." },
  { q: "Do grades matter?", a: "They open some doors. A project you can demo opens different ones." },
  { q: "I'm shy. Should I still come?", a: "Yes. Half the room is. Ask one person what they're building." },
];

export default function AskSpeaker() {
  const [asked, setAsked] = useState<number | null>(null);
  const [typed, setTyped] = useState(0);
  const [claps, setClaps] = useState(0);
  const answer = asked === null ? "Ask me anything. Well, any of these three." : QUESTIONS[asked].a;
  const talking = typed < answer.length;

  // The answer appears as it is spoken.
  useEffect(() => {
    if (!talking) return;
    const id = setTimeout(() => setTyped((n) => n + 2), 30);
    return () => clearTimeout(id);
  }, [typed, talking]);

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="text-4xl" aria-hidden>
          🎤
        </span>
        <span className="flex h-10 items-end gap-1" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <span
              key={i}
              className={`w-1.5 rounded-full bg-white ${talking ? "motion-safe:animate-pulse" : "opacity-50"}`}
              style={{ height: talking ? `${30 + ((i * 37 + typed * 11) % 70)}%` : "15%", animationDelay: `${i * 70}ms` }}
            />
          ))}
        </span>
      </div>
      <p aria-live="polite" aria-atomic className="min-h-20 rounded-2xl bg-black/30 p-3 text-sm sm:text-base">
        <span className="sr-only">{talking ? "" : answer}</span>
        <span aria-hidden>{answer.slice(0, typed)}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUESTIONS.map((x, i) => (
          <button key={x.q} type="button" className={chip} onClick={() => (setAsked(i), setTyped(0))}>
            {x.q}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setClaps((n) => n + 1)} className="relative mt-3 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black active:scale-95">
        👏 Applaud{claps > 0 && ` · ${claps}`}
        {claps > 0 && (
          <span key={claps} aria-hidden className="pointer-events-none absolute -top-2 right-2 motion-safe:animate-[clap-up_0.8s_ease-out_forwards] motion-reduce:hidden">
            {["👏", "🎉", "✨", "💙"][claps % 4]}
          </span>
        )}
      </button>
    </div>
  );
}
