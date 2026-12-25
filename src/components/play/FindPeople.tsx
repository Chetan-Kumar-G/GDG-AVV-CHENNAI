"use client";

import { useState } from "react";
import { site } from "@/lib/site";
import { chip, chipOn, solid } from "./ui";

// Networking: pick what you like and watch the connections appear. Everyone here is made up.
const TOPICS = ["Android", "Web", "Cloud", "AI", "Design"];
const PEOPLE = [
  { name: "An app tinkerer", icon: "📱", likes: ["Android", "Design"], x: 50, y: 24 },
  { name: "A pixel perfectionist", icon: "🎨", likes: ["Design", "Web"], x: 148, y: 14 },
  { name: "A server whisperer", icon: "☁️", likes: ["Cloud", "Web"], x: 250, y: 30 },
  { name: "A model trainer", icon: "🤖", likes: ["AI", "Cloud"], x: 262, y: 118 },
  { name: "A hackathon regular", icon: "⚡", likes: ["Web", "AI"], x: 150, y: 138 },
  { name: "A first-year explorer", icon: "🧭", likes: ["Android", "AI"], x: 40, y: 110 },
];
const ME = { x: 150, y: 76 };

export default function FindPeople() {
  const [mine, setMine] = useState<string[]>([]);
  const matches = PEOPLE.filter((p) => p.likes.some((l) => mine.includes(l)));
  const toggle = (t: string) => setMine((m) => (m.includes(t) ? m.filter((x) => x !== t) : [...m, t]));

  return (
    <div>
      <p className="mb-2 text-sm font-semibold">What are you into?</p>
      <div className="flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <button key={t} type="button" aria-pressed={mine.includes(t)} className={mine.includes(t) ? chipOn : chip} onClick={() => toggle(t)}>
            {t}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 300 160" className="mx-auto my-2 max-h-44 w-full" aria-hidden="true">
        {PEOPLE.map((p) => (
          <line
            key={p.name}
            x1={ME.x}
            y1={ME.y}
            x2={p.x}
            y2={p.y}
            stroke="#fff"
            strokeWidth="2"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={matches.includes(p) ? 0 : 1}
            className="transition-[stroke-dashoffset] duration-700"
          />
        ))}
        {PEOPLE.map((p) => (
          <g key={p.name} opacity={matches.includes(p) ? 1 : 0.4} className="transition-opacity duration-500">
            <circle cx={p.x} cy={p.y} r="17" fill={matches.includes(p) ? "#fff" : "#000"} fillOpacity={matches.includes(p) ? 1 : 0.35} />
            <text x={p.x} y={p.y + 6} textAnchor="middle" fontSize="17">
              {p.icon}
            </text>
          </g>
        ))}
        <circle cx={ME.x} cy={ME.y} r="21" fill="#111" stroke="#fff" strokeWidth="2" />
        <text x={ME.x} y={ME.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
          You
        </text>
      </svg>
      <p aria-live="polite" className="min-h-10 text-sm">
        {matches.length === 0 ? "Pick a topic to find your people." : `You'd get on with ${matches.map((p) => p.name.replace(/^An? /, "the ")).join(", ")}.`}
      </p>
      {matches.length > 0 && site.discordUrl && (
        <a href={site.discordUrl} target="_blank" rel="noopener noreferrer" className={`${solid} mt-2 inline-block`}>
          Meet real ones on Discord ↗
        </a>
      )}
    </div>
  );
}
