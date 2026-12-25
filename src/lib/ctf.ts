// The rules of a capture-the-flag contest. Server only (it hashes flags), and pure so it can be tested.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const CATEGORIES = ["Web", "Crypto", "Forensics", "Reverse", "Pwn", "OSINT", "Misc"] as const;
export const MAX_FILE = 700 * 1024; // one Firestore document holds 1 MB
export const MAX_TEAM = 6;

export type Contest = { id: string; title: string; description: string; rules: string; notice: string; startsAt: Date; endsAt: Date; freezeMinutes: number; teamSize: number; published: boolean };
export type Hint = { text: string; cost: number };
export type Challenge = {
  id: string; ctfId: string; title: string; category: string; description: string; links: string[]; hints: Hint[]; writeup: string;
  points: number; minPoints: number; decay: number; visible: boolean; salt: string; flagHash: string; fileName: string;
};
export type Team = { id: string; ctfId: string; name: string; code: string; memberIds: string[]; banned: boolean };
export type Solve = { teamId: string; challengeId: string; userId: string; at: Date };
export type Unlock = { teamId: string; challengeId: string; index: number; cost: number; at: Date };

export type Phase = "upcoming" | "running" | "frozen" | "ended";
export function phaseOf(c: Pick<Contest, "startsAt" | "endsAt" | "freezeMinutes">, now = new Date()): Phase {
  if (now < c.startsAt) return "upcoming";
  if (now >= c.endsAt) return "ended";
  return c.freezeMinutes > 0 && now.getTime() >= c.endsAt.getTime() - c.freezeMinutes * 60_000 ? "frozen" : "running";
}
/** Flags and hints are accepted while the contest runs, frozen scoreboard or not. */
export const isOpen = (p: Phase) => p === "running" || p === "frozen";

/** A challenge is worth less as more teams solve it, down to its minimum. A decay of 0 keeps it fixed. */
export function pointsFor(c: Pick<Challenge, "points" | "minPoints" | "decay">, solves: number) {
  if (!c.decay) return c.points;
  const share = Math.min(1, Math.max(0, solves - 1) / c.decay);
  return Math.round(c.points - (c.points - Math.min(c.minPoints, c.points)) * share);
}

const digest = (salt: string, flag: string) => createHash("sha256").update(`${salt}:${flag.trim()}`).digest("hex");
export function hashFlag(flag: string) {
  const salt = randomBytes(16).toString("hex");
  return { salt, flagHash: digest(salt, flag) };
}
export const flagMatches = (c: Pick<Challenge, "salt" | "flagHash">, guess: string) =>
  timingSafeEqual(Buffer.from(digest(c.salt, guess)), Buffer.from(c.flagHash));

export type Row = { teamId: string; name: string; score: number; solved: number; lastSolve: number; bloods: number };

/**
 * Ranks teams by score, then by who got there first. Banned teams and hidden challenges don't count.
 * `until` leaves out what happened after the scoreboard froze.
 */
export function scoreboard(teams: Team[], challenges: Challenge[], solves: Solve[], unlocks: Unlock[], until?: Date) {
  const playing = new Map(teams.filter((t) => !t.banned).map((t) => [t.id, t]));
  const counted = <T extends { teamId: string; at: Date }>(list: T[]) => list.filter((x) => playing.has(x.teamId) && (!until || x.at <= until));
  const shown = new Map(challenges.filter((c) => c.visible).map((c) => [c.id, c]));
  const good = counted(solves).filter((s) => shown.has(s.challengeId)).sort((a, b) => a.at.getTime() - b.at.getTime());

  const count = new Map<string, number>();
  const first = new Map<string, string>();
  for (const s of good) {
    count.set(s.challengeId, (count.get(s.challengeId) ?? 0) + 1);
    if (!first.has(s.challengeId)) first.set(s.challengeId, s.teamId);
  }
  const value = new Map([...shown.values()].map((c) => [c.id, pointsFor(c, count.get(c.id) ?? 0)]));

  const rows = new Map<string, Row>([...playing.values()].map((t) => [t.id, { teamId: t.id, name: t.name, score: 0, solved: 0, lastSolve: 0, bloods: 0 }]));
  for (const s of good) {
    const row = rows.get(s.teamId)!;
    row.score += value.get(s.challengeId)!;
    row.solved++;
    row.lastSolve = s.at.getTime();
    if (first.get(s.challengeId) === s.teamId) row.bloods++;
  }
  for (const u of counted(unlocks)) rows.get(u.teamId)!.score -= u.cost;

  const ranked = [...rows.values()].sort((a, b) => b.score - a.score || (a.lastSolve || Infinity) - (b.lastSolve || Infinity) || a.name.localeCompare(b.name));
  return { rows: ranked, value, count };
}

/** "20 | Look at the headers" per line -> hints. A line without a number is free. */
export const parseHints = (text: string): Hint[] =>
  text.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 5).map((line) => {
    const m = line.match(/^(\d{1,4})\s*\|\s*(.+)$/);
    return m ? { cost: Number(m[1]), text: m[2] } : { cost: 0, text: line };
  });

/** A download name that can't break out of its header or folder. */
export const safeFileName = (name: string) => name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "").slice(-80) || "file";
