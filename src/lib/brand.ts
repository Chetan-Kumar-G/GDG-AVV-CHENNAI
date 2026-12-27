// The GDG on Campus brand kit: colour sets and the shapes used on certificates,
// avatars, slides and posters. Pure strings, so both server and browser can use it.
import type { EventKind } from "./events";

export const INK = "#1e1e1e";
export const OFF_WHITE = "#f0f0f0";

export type Tone = "blue" | "green" | "yellow" | "red";
export type Palette = { core: string; halftone: string; pastel: string };

export const PALETTES: Record<Tone, Palette> = {
  blue: { core: "#4285f4", halftone: "#57caff", pastel: "#c3ecf6" },
  green: { core: "#34a853", halftone: "#5cdb6d", pastel: "#ccf6c5" },
  yellow: { core: "#f9ab00", halftone: "#ffd427", pastel: "#ffe7a5" },
  red: { core: "#ea4335", halftone: "#ff7daf", pastel: "#f8d8d8" },
};

export const KIND_TONES: Record<EventKind, Tone> = {
  Workshop: "blue",
  "Study Jam": "green",
  Hackathon: "red",
  Talk: "yellow",
  Meetup: "blue",
  Other: "green",
};

/** The same name always gets the same colour. */
export const toneFor = (text: string): Tone => (["blue", "red", "yellow", "green"] as const)[[...text].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];

const line = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

export const shapes = {
  slashes: (x: number, y: number, h: number, fill: string) => {
    const w = h * 0.28;
    const bar = (at: number) => `<path d="M${at + h * 0.42} ${y}h${w}l${-h * 0.42} ${h}h${-w}z" fill="${fill}" ${line}/>`;
    return bar(x) + bar(x + w * 1.5);
  },
  dots: (x: number, y: number, r: number, count: number, fill: string, down = false) =>
    Array.from({ length: count }, (_, i) => `<circle cx="${x + (down ? 0 : i * r * 2.3)}" cy="${y + (down ? i * r * 2.1 : 0)}" r="${r}" fill="${fill}" ${line}/>`).join(""),
  globe: (x: number, y: number, r: number) =>
    `<g fill="none" ${line}><circle cx="${x}" cy="${y}" r="${r}"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.45}" ry="${r}"/><path d="M${x - r * 0.93} ${y - r * 0.36}h${r * 1.86}M${x - r * 0.93} ${y + r * 0.36}h${r * 1.86}"/></g>`,
  scallops: (x: number, y: number, r: number, count: number) =>
    `<path d="M${x} ${y}${`a${r} ${r} 0 0 0 ${r * 2} 0`.repeat(count)}" fill="none" ${line}/>`,
  arrow: (x: number, y: number, length: number, down = false) =>
    `<path d="${down ? `M${x} ${y}v${length}m-18 -18q14 4 18 18q4 -14 18 -18` : `M${x} ${y}h${length}m-18 -18q4 14 18 18q-14 4 -18 18`}" fill="none" ${line}/>`,
  pill: (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" ${line}/>`,
  card: (x: number, y: number, w: number, h: number, r: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${line}/>`,
  /** The block with a notch cut from its lower right. */
  block: (x: number, y: number, w: number, h: number, fill: string) =>
    `<path d="M${x + 16} ${y}h${w - 32}q16 0 16 16v${h * 0.4}q0 16 -16 16h${-w * 0.25}q-16 0 -16 16v${h * 0.6 - 48}q0 16 -16 16h${-(w * 0.75 - 32)}q-16 0 -16 -16v${-(h - 32)}q0 -16 16 -16z" fill="${fill}" ${line}/>`,
  hash: (x: number, y: number, s: number) =>
    `<path d="M${x + s * 0.35} ${y}l${-s * 0.15} ${s}M${x + s * 0.8} ${y}l${-s * 0.15} ${s}M${x} ${y + s * 0.3}h${s}M${x - s * 0.05} ${y + s * 0.7}h${s}" fill="none" ${line}/>`,
};

/** The four-pill "< >" mark, `size` wide. */
export function mark(x: number, y: number, size: number) {
  const pills = [
    [60, 40, -45, PALETTES.red.core],
    [60, 80, 45, PALETTES.blue.core],
    [140, 80, -45, PALETTES.yellow.core],
    [140, 40, 45, PALETTES.green.core],
  ] as const;
  return `<g transform="translate(${x} ${y}) scale(${size / 200})">${pills
    .map(([cx, cy, rot, fill]) => `<rect x="${cx - 42}" y="${cy - 14}" width="84" height="28" rx="14" fill="${fill}" stroke="${INK}" stroke-width="3" transform="rotate(${rot} ${cx} ${cy})"/>`)
    .join("")}</g>`;
}

/* ---------- speakers ---------- */

export type Speaker = { name: string; title: string; talk: string; photo: string; bio: string };

/** One a line: "Name | Role, organisation | Talk title | Photo link | Short bio". The last two can be left out. */
export const parseSpeakers = (text: string): Speaker[] =>
  text.split("\n").flatMap((raw) => {
    const [name = "", title = "", talk = "", photo = "", ...bio] = raw.split("|").map((p) => p.trim());
    if (!name || !title || !talk) return [];
    return [{ name, title, talk, photo: /^https:\/\/\S+$/i.test(photo) ? photo : "", bio: bio.join(" | ") }];
  });

export const linesOf = (text: string) => text.split("\n").map((l) => l.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);

/**
 * Google hands out small thumbnails; ask for a bigger one. A separate address also means the browser
 * fetches it afresh, so it can be copied onto a canvas even after the thumbnail was shown.
 */
export const sharpPhoto = (url: string, size: number) => url.replace(/(googleusercontent\.com\/.*=s)\d+(-c)?$/, `$1${size}$2`);
