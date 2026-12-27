// Turns an event's details into slides and posters in the brand's layouts.
// A slide is plain data, drawn once on a canvas (preview, PNG) and once as PowerPoint.
import { INK, KIND_TONES, mark, OFF_WHITE, PALETTES, shapes, type Palette, type Speaker } from "./brand.ts";
import type { EventKind } from "./events.ts";

export const SLIDE_W = 1280;
export const SLIDE_H = 720;

export type Words = { text: string; x: number; y: number; w: number; size: number; lines?: number; bold?: boolean; color?: string; align?: "center" };
export type Picture = { src: string; x: number; y: number; w: number; h: number; initials: string };
export type Slide = { name: string; bg: string; art: string; photos: Picture[]; words: Words[] };

export type DeckInput = {
  title: string;
  kind: EventKind;
  when: string;
  venue: string;
  summary: string;
  description: string;
  chapter: string;
  college: string;
  speakers: Speaker[];
  agenda: { when: string; what: string }[];
  audience: string;
  takeaways: string[];
  prerequisites: string[];
  rules: string[];
  teamSize: number;
  busLeaves: string;
  wifi?: { name: string; password: string };
  questionsQr?: string;
  eventQr?: string;
};

const initialsOf = (name: string) => name.split(/\s+/).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase();

const chunk = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/** The description without its Markdown marks, cut at a sentence so it fits a slide. */
export function plain(markdown: string, max = 380) {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]*(#{1,6}|[-*+>]|\d+\.)[ \t]+/gm, "")
    .replace(/[*_`|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = cut.lastIndexOf(". ");
  return stop > max / 2 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

const lockup = (color: string, college: string, x = 64, y = 40): { art: string; words: Words[] } => ({
  art: mark(x, y, 80),
  words: [
    { text: "Google Developer Group", x: x + 96, y: y + 2, w: 420, size: 24 },
    { text: `On Campus · ${college}`, x: x + 96, y: y + 32, w: 420, size: 15, color },
  ],
});

const bigArrow = (x: number, y: number, fill: string) =>
  `<path d="M${x} ${y}h100v-28l62 52-62 52v-28h-100z" fill="${fill}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;

function make(input: DeckInput, palette: Palette) {
  return (name: string, parts: { bg?: string; art?: string; words?: Words[]; photos?: Picture[]; brand?: boolean }): Slide => {
    const brand = parts.brand === false ? { art: "", words: [] } : lockup(palette.core, input.college);
    return { name, bg: parts.bg ?? OFF_WHITE, art: brand.art + (parts.art ?? ""), words: [...brand.words, ...(parts.words ?? [])], photos: parts.photos ?? [] };
  };
}

/** A headline with a list under it, and a column of shapes on the right. */
function list(slide: ReturnType<typeof make>, p: Palette, title: string, items: string[]) {
  return chunk(items, 5).map((part, page, all) =>
    slide(all.length > 1 ? `${title} ${page + 1}` : title, {
      art: shapes.block(960, 180, 240, 180, p.pastel) + shapes.scallops(970, 440, 29, 4) + shapes.arrow(970, 520, 200) + shapes.dots(1000, 610, 26, 3, p.halftone) + part.map((_, i) => `<circle cx="92" cy="${262 + i * 84}" r="14" fill="${p.core}" stroke="${INK}" stroke-width="2"/>`).join(""),
      words: [
        { text: title, x: 64, y: 140, w: 850, size: 56 },
        ...part.map((text, i) => ({ text, x: 130, y: 244 + i * 84, w: 780, size: 27, lines: 2 })),
      ],
    }),
  );
}

export function buildDeck(input: DeckInput): { talk: Slide[]; posters: Slide[] } {
  const p = PALETTES[KIND_TONES[input.kind]];
  const slide = make(input, p);
  const talk: Slide[] = [];
  const where = [input.when, input.venue].filter(Boolean).join("  ·  ");

  talk.push(
    slide("Title", {
      art: bigArrow(1040, 560, p.core),
      words: [
        { text: input.title, x: 64, y: 200, w: 1100, size: 84, lines: 3, bold: true },
        { text: input.summary, x: 64, y: 500, w: 900, size: 28, lines: 2 },
        { text: where, x: 64, y: 620, w: 900, size: 22, color: p.core, bold: true },
      ],
    }),
  );

  talk.push(
    slide("About", {
      art: shapes.slashes(940, 170, 150, p.core) + shapes.globe(1070, 450, 110) + shapes.dots(975, 620, 24, 4, p.halftone),
      words: [
        { text: "What this is about", x: 64, y: 150, w: 850, size: 56 },
        { text: plain(input.description) || input.summary, x: 64, y: 260, w: 800, size: 28, lines: 9 },
      ],
    }),
  );

  const meet = input.speakers.map((s, i) =>
    slide(`Speaker: ${s.name}`, {
      bg: p.pastel,
      art: shapes.card(64, 150, 380, 500, 32, "#ffffff") + shapes.card(490, 170, 726, 300, 32, "#ffffff") + shapes.pill(490, 500, 520, 110, p.core) + shapes.dots(1070, 555, 32, 2, p.halftone) + shapes.arrow(850, 70, 366),
      photos: [{ src: s.photo, x: 84, y: 170, w: 340, h: 460, initials: initialsOf(s.name) }],
      words: [
        { text: i ? "Also speaking" : "Your speaker", x: 530, y: 200, w: 640, size: 20, color: p.core, bold: true },
        { text: s.talk, x: 530, y: 240, w: 640, size: 46, lines: 3, bold: true },
        { text: s.name, x: 536, y: 515, w: 440, size: 34, color: "#ffffff", bold: true },
        { text: s.title, x: 536, y: 562, w: 440, size: 20, color: "#ffffff" },
        { text: s.bio, x: 490, y: 635, w: 720, size: 18, lines: 3 },
      ],
    }),
  );

  const agenda = chunk(input.agenda, 6).map((rows, page, all) =>
    slide(all.length > 1 ? `Agenda ${page + 1}` : "Agenda", {
      art: rows.map((_, i) => shapes.pill(64, 240 + i * 74, 260, 56, p.pastel) + `<path d="M344 ${296 + i * 74}H1216" stroke="${INK}" stroke-width="1.5"/>`).join("") + shapes.slashes(1100, 50, 90, p.core),
      words: [
        { text: "Agenda", x: 64, y: 140, w: 700, size: 56 },
        ...rows.flatMap((r, i): Words[] => [
          { text: r.when, x: 64, y: 254 + i * 74, w: 260, size: 22, align: "center", bold: true },
          { text: r.what, x: 360, y: 252 + i * 74, w: 850, size: 28 },
        ]),
      ],
    }),
  );

  const learn = input.takeaways.length ? list(slide, p, "What you'll leave with", input.takeaways) : [];
  const bring = input.prerequisites.length ? list(slide, p, input.kind === "Workshop" || input.kind === "Study Jam" ? "Set this up now" : "What you need", input.prerequisites) : [];

  const who = slide("Who it's for", {
    bg: p.pastel,
    art: shapes.card(64, 200, 1152, 380, 40, "#ffffff") + shapes.dots(1010, 110, 30, 3, p.halftone) + shapes.scallops(64, 640, 36, 5),
    words: [
      { text: "This one is for", x: 130, y: 260, w: 1000, size: 24, color: p.core, bold: true },
      { text: input.audience, x: 130, y: 320, w: 1000, size: 54, lines: 3, bold: true },
    ],
  });

  // Each kind of event runs in its own order, with its own extra slide.
  const extra: Slide[] = [];
  if (input.kind === "Hackathon") {
    extra.push(...list(slide, p, "How it works", [input.teamSize > 1 ? `Teams of up to ${input.teamSize}` : "Build solo or find a teammate", "Build first, polish later", "Submit your project from the event page before time is up", ...input.rules]));
  } else if (input.rules.length) {
    extra.push(...list(slide, p, "House rules", input.rules));
  }
  if (input.kind === "Meetup" || input.kind === "Other") {
    extra.push(
      slide("Say hello", {
        bg: p.pastel,
        art: shapes.card(64, 190, 800, 440, 40, "#ffffff") + shapes.globe(1050, 300, 120) + [950, 1050, 1150].map((x) => `<circle cx="${x}" cy="520" r="40" fill="${p.halftone}" stroke="${INK}" stroke-width="3"/>`).join("") + shapes.scallops(900, 640, 50, 3),
        words: [
          { text: "Before we start", x: 120, y: 250, w: 680, size: 24, color: p.core, bold: true },
          { text: "Find someone you haven't met. Ask what they're building.", x: 120, y: 320, w: 680, size: 50, lines: 4, bold: true },
        ],
      }),
    );
  }

  if (input.kind === "Talk") talk.push(...meet, who, ...learn, ...agenda, ...extra);
  else if (input.kind === "Hackathon") talk.push(who, ...agenda, ...extra, ...bring, ...meet, ...learn);
  else if (input.kind === "Meetup" || input.kind === "Other") talk.push(...extra, who, ...agenda, ...meet, ...learn, ...bring);
  else talk.push(who, ...bring, ...agenda, ...meet, ...learn, ...extra);

  if (input.busLeaves) {
    talk.push(
      slide("Getting home", {
        art: shapes.card(64, 230, 700, 300, 40, p.pastel) + shapes.arrow(840, 380, 320),
        words: [
          { text: "Last bus leaves at", x: 120, y: 290, w: 600, size: 30 },
          { text: input.busLeaves, x: 120, y: 350, w: 600, size: 120, bold: true },
        ],
      }),
    );
  }
  if (input.wifi?.name) {
    talk.push(
      slide("Wi-Fi", {
        art: shapes.card(64, 220, 1152, 360, 40, "#ffffff") + shapes.slashes(1040, 60, 100, p.core),
        words: [
          { text: "Network", x: 130, y: 270, w: 900, size: 24, color: p.core, bold: true },
          { text: input.wifi.name, x: 130, y: 310, w: 1000, size: 54, bold: true },
          { text: "Password", x: 130, y: 420, w: 900, size: 24, color: p.core, bold: true },
          { text: input.wifi.password || "None", x: 130, y: 460, w: 1000, size: 54, bold: true },
        ],
      }),
    );
  }

  const qrSlide = (name: string, heading: string, note: string, qr: string) =>
    slide(name, {
      art: shapes.card(816, 176, 368, 368, 32, "#ffffff") + shapes.scallops(64, 560, 36, 5),
      photos: [{ src: qr, x: 840, y: 200, w: 320, h: 320, initials: "" }],
      words: [
        { text: heading, x: 64, y: 240, w: 700, size: 72, lines: 2, bold: true },
        { text: note, x: 64, y: 440, w: 680, size: 28, lines: 2 },
      ],
    });
  if (input.questionsQr) talk.push(qrSlide("Questions", "Questions?", "Scan to ask, or vote on what others asked.", input.questionsQr));
  if (input.eventQr) talk.push(qrSlide("Thank you", "Thank you!", "Scan to tell us how it went.", input.eventQr));

  const lock = lockup(p.core, input.college, 64, 610);
  const posters: Slide[] = [
    slide("Announcement", {
      brand: false,
      bg: p.pastel,
      art:
        shapes.card(64, 90, 190, 80, 20, "#ffffff") +
        shapes.card(64, 150, 880, 430, 32, "#ffffff") +
        shapes.arrow(300, 110, 640) +
        shapes.slashes(980, 150, 150, p.halftone) +
        shapes.globe(1100, 440, 110) +
        lock.art,
      words: [
        { text: input.kind, x: 64, y: 118, w: 190, size: 24, align: "center" },
        { text: input.title, x: 120, y: 220, w: 780, size: 68, lines: 3, bold: true },
        { text: where, x: 120, y: 500, w: 780, size: 24, color: p.core, bold: true },
        ...lock.words,
      ],
    }),
    ...input.speakers.map((s) =>
      slide(`Speaker poster: ${s.name}`, {
        brand: false,
        bg: p.pastel,
        art: shapes.card(64, 70, 360, 580, 32, "#ffffff") + shapes.card(470, 190, 746, 280, 32, "#ffffff") + shapes.pill(470, 500, 520, 110, p.core) + shapes.dots(1070, 555, 32, 2, p.halftone) + lockup(p.core, input.college, 700, 70).art,
        photos: [{ src: s.photo, x: 84, y: 90, w: 320, h: 540, initials: initialsOf(s.name) }],
        words: [
          ...lockup(p.core, input.college, 700, 70).words,
          { text: s.talk, x: 510, y: 230, w: 660, size: 46, lines: 3, bold: true },
          { text: s.name, x: 516, y: 515, w: 440, size: 34, color: "#ffffff", bold: true },
          { text: s.title, x: 516, y: 562, w: 440, size: 20, color: "#ffffff" },
          { text: `${input.title}  ·  ${where}`, x: 470, y: 640, w: 746, size: 20, lines: 2 },
        ],
      }),
    ),
  ];
  return { talk, posters };
}
