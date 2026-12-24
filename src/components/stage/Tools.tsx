"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { sounds, type Sound } from "./fx";
import { btn, field, primary } from "./styles";
import { useStored } from "./useStored";
import { toNames } from "./Wheel";

export function Scores({ slug }: { slug: string }) {
  const [teams, setTeams] = useStored<{ id: number; name: string; score: number }[]>(`stage:${slug}:scores`, []);
  const [name, setName] = useState("");
  const top = Math.max(0, ...teams.map((t) => t.score));
  const change = (id: number, by: number) => setTeams((all) => all.map((t) => (t.id === id ? { ...t, score: t.score + by } : t)));
  return (
    <div className="w-full max-w-3xl space-y-4">
      <ol className="space-y-2">
        {[...teams].sort((a, b) => b.score - a.score).map((t) => (
          <li key={t.id} className={`flex flex-wrap items-center gap-3 rounded-2xl px-5 py-3 ${top > 0 && t.score === top ? "bg-g-yellow/25" : "bg-white/5"}`}>
            <span className="min-w-0 flex-1 truncate text-2xl font-semibold">{t.name}</span>
            <span className="w-24 text-right font-mono text-4xl font-bold tabular-nums">{t.score}</span>
            <button type="button" onClick={() => change(t.id, -1)} className={btn} aria-label={`Take a point from ${t.name}`}>
              −1
            </button>
            <button type="button" onClick={() => change(t.id, 1)} className={btn}>
              +1
            </button>
            <button type="button" onClick={() => change(t.id, 10)} className={btn}>
              +10
            </button>
            <button type="button" onClick={() => setTeams((all) => all.filter((x) => x.id !== t.id))} className="text-white/40 hover:text-white" aria-label={`Remove ${t.name}`}>
              ✕
            </button>
          </li>
        ))}
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setTeams((all) => [...all, { id: Date.now(), name: name.trim(), score: 0 }]);
          setName("");
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Team name" aria-label="Team name" className={`${field} flex-1`} />
        <button type="submit" className={primary}>
          Add team
        </button>
      </form>
    </div>
  );
}

/** Deals names into teams of about the size asked for. */
export function TeamMaker({ slug, attendees }: { slug: string; attendees: string[] }) {
  const [text, setText] = useStored(`stage:${slug}:people`, "");
  const [size, setSize] = useState(4);
  const [teams, setTeams] = useState<string[][]>([]);
  const names = toNames(text);
  const make = () => {
    const mixed = [...names];
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
    const count = Math.max(1, Math.ceil(mixed.length / size));
    setTeams(Array.from({ length: count }, (_, t) => mixed.filter((_, i) => i % count === t)));
  };
  return (
    <div className="grid w-full gap-6 lg:grid-cols-[18rem_1fr]">
      <div className="space-y-3">
        <label className="block text-sm text-white/60">
          Names, one a line ({names.length})
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} className={`${field} mt-1 w-full`} />
        </label>
        {attendees.length > 0 && (
          <button type="button" onClick={() => setText(attendees.join("\n"))} className={btn}>
            Use attendee names ({attendees.length})
          </button>
        )}
        <label className="flex items-center gap-2 text-sm text-white/60">
          People per team
          <input type="number" min={2} max={20} value={size} onChange={(e) => setSize(Math.min(20, Math.max(2, Number(e.target.value) || 2)))} className={`${field} w-20`} />
        </label>
        <button type="button" onClick={make} disabled={names.length < 2} className={primary}>
          Make teams
        </button>
      </div>
      <ul className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {teams.map((team, i) => (
          <li key={i} className="rounded-2xl bg-white/5 p-4">
            <h3 className="font-semibold text-g-yellow">Team {i + 1}</h3>
            <ul className="mt-2 text-lg">
              {team.map((n, k) => (
                <li key={k}>{n}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Announce({ slug }: { slug: string }) {
  const [text, setText] = useStored(`stage:${slug}:message`, "Lunch is served!");
  return (
    <div className="flex w-full flex-col items-center gap-6 text-center">
      <p className="w-full whitespace-pre-line break-words text-[7vw] font-bold leading-tight">{text}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={2} aria-label="Message to show" className={`${field} w-full max-w-xl text-center`} />
    </div>
  );
}

export function SoundBoard({ onConfetti }: { onConfetti: () => void }) {
  return (
    <div className="grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
      <button type="button" onClick={onConfetti} className="aspect-square rounded-3xl bg-g-blue text-xl font-semibold transition active:scale-95">
        🎊 Confetti
      </button>
      {(Object.keys(sounds) as Sound[])
        .filter((s) => s !== "Tick")
        .map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              sounds[s]();
              if (s === "Fanfare") onConfetti();
            }}
            className="aspect-square rounded-3xl bg-white/10 text-xl font-semibold transition hover:bg-white/20 active:scale-95"
          >
            {s}
          </button>
        ))}
    </div>
  );
}

export function Qr({ link, size = 320 }: { link: string; size?: number }) {
  const [made, setMade] = useState({ link: "", src: "" });
  useEffect(() => {
    QRCode.toDataURL(link, { width: size * 2, margin: 2 }).then((src) => setMade({ link, src }));
  }, [link, size]);
  if (made.link !== link) return null;
  // eslint-disable-next-line @next/next/no-img-element -- drawn in the browser
  return <img src={made.src} alt={`QR code for ${link}`} width={size} height={size} className="max-w-full rounded-3xl bg-white" />;
}

/** QR codes for the room to scan. */
export function Scan({ slug }: { slug: string }) {
  const pages = [
    { label: "Event page", path: `/events/${slug}` },
    { label: "Ask a question", path: `/events/${slug}/questions` },
    { label: "Photo gallery", path: "/gallery" },
  ];
  const [at, setAt] = useState(0);
  const link = `${location.origin}${pages[at].path}`;
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="flex flex-wrap justify-center gap-2">
        {pages.map((p, i) => (
          <button key={p.label} type="button" onClick={() => setAt(i)} className={i === at ? primary : btn}>
            {p.label}
          </button>
        ))}
      </div>
      <Qr link={link} />
      <p className="break-all text-xl text-white/70">{link}</p>
    </div>
  );
}
