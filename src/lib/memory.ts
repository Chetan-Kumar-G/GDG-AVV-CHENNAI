// The shape of a memory book page, and the maths for drawing it. Pure, so it can be tested.
import { z } from "zod";

export const PAGE_W = 600;
export const PAGE_H = 800;
export const MAX_PAGES = 60;
export const MAX_PHOTOS = 150;
export const MAX_BODY = 600_000; // characters; a Firestore document holds about 1 MB

export const INKS = [
  { name: "Black", value: "#1f2533" },
  { name: "Red", value: "#9b2f2f" },
  { name: "Blue", value: "#1d4ed8" },
  { name: "Green", value: "#15803d" },
  { name: "Orange", value: "#c2410c" },
  { name: "Purple", value: "#7e22ce" },
  { name: "Yellow", value: "#eab308" },
] as const;
export const PENS = ["pen", "pencil", "marker", "highlighter", "blow"] as const;
export type Pen = (typeof PENS)[number];
export const STICKERS = ["⭐", "❤️", "🎉", "🏆", "🚀", "💡", "🔥", "✨", "😂", "😎", "🥳", "😴", "🤯", "💻", "🐛", "☕", "🍕", "🎧", "📌", "🌈", "👏", "🫶", "🤝", "🎄"];

const num = z.number().min(-200).max(1400);
const color = z.enum(INKS.map((i) => i.value) as [string, ...string[]]);
const id = z.string().max(20);

const stroke = z.object({ pen: z.enum(PENS), color, size: z.number().min(1).max(40), p: z.array(z.number().int().min(-50).max(900)).min(2).max(4000) });
const item = z.discriminatedUnion("t", [
  z.object({ t: z.literal("photo"), id, photo: z.string().max(40), x: num, y: num, w: z.number().min(60).max(600), h: z.number().min(40).max(800), rot: z.number().min(-180).max(180), at: z.string().max(30), caption: z.string().max(120) }),
  z.object({ t: z.literal("text"), id, x: num, y: num, text: z.string().max(600), color, size: z.number().min(14).max(72) }),
  z.object({ t: z.literal("sticker"), id, x: num, y: num, s: z.string().max(8), size: z.number().min(20).max(200), rot: z.number().min(-180).max(180) }),
]);
export const pageBody = z.object({ title: z.string().max(40), items: z.array(item).max(60), strokes: z.array(stroke).max(600) });

export type Stroke = z.infer<typeof stroke>;
export type Item = z.infer<typeof item>;
export type Body = z.infer<typeof pageBody>;
export const emptyBody = (): Body => ({ title: "", items: [], strokes: [] });

export function parseBody(text: string): Body | null {
  if (text.length > MAX_BODY) return null;
  try {
    const parsed = pageBody.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** A smooth line through flat [x, y, x, y…] points. */
export function strokePath(p: number[], shift = 0) {
  if (p.length < 4) return `M${p[0] + shift} ${p[1]}l0.1 0`;
  let d = `M${p[0] + shift} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += ` Q${p[i] + shift} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2 + shift} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d} L${p[p.length - 2] + shift} ${p[p.length - 1]}`;
}

/** Blow pen: paint droplets around each point. The same points always give the same splatter. */
export function sprayPath(p: number[], size: number) {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let d = "";
  for (let i = 0; i < p.length; i += 2) {
    for (let n = 0; n < 7; n++) {
      const angle = next() * Math.PI * 2;
      const far = next() ** 0.6 * size * 2.6;
      const r = Math.round((1.1 + next() * next() * size * 0.35) * 10) / 10;
      d += `M${Math.round(p[i] + Math.cos(angle) * far)} ${Math.round(p[i + 1] + Math.sin(angle) * far)}m-${r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0-${r * 2} 0`;
    }
  }
  return d;
}

/** Whether the rubber at (x, y) touches a stroke. */
export const touches = (s: Stroke, x: number, y: number, reach: number) => {
  // Measured to the line between points, so long straight strokes can be rubbed out anywhere.
  for (let i = 0; i < s.p.length; i += 2) {
    const [ax, ay] = [s.p[i], s.p[i + 1]];
    const [bx, by] = [s.p[i + 2] ?? ax, s.p[i + 3] ?? ay];
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    if (Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) <= reach + s.size) return true;
  }
  return false;
};

/** Breaks handwriting into lines that fit the page. */
export function wrap(text: string, width: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if (line && `${line} ${word}`.length > width) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
      while (line.length > width) {
        lines.push(line.slice(0, width));
        line = line.slice(width);
      }
    }
    lines.push(line);
  }
  return lines;
}
