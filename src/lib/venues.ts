// The places a university club meets, and how their seats are laid out. Pure, so it can be tested
// and used in the browser.

export type Layout = "curved" | "rows" | "none"; // none = no fixed seats to choose
export const VENUES = [
  { key: "auditorium", label: "Auditorium", layout: "curved", rows: 10, perRow: 20, front: "Stage" },
  { key: "seminar", label: "Seminar hall", layout: "rows", rows: 8, perRow: 12, front: "Screen" },
  { key: "classroom", label: "Classroom", layout: "rows", rows: 6, perRow: 8, front: "Board" },
  { key: "lab", label: "Computer lab", layout: "rows", rows: 5, perRow: 8, front: "Board" },
  { key: "conference", label: "Conference room", layout: "rows", rows: 3, perRow: 8, front: "Screen" },
  { key: "library", label: "Library hall", layout: "rows", rows: 4, perRow: 10, front: "Screen" },
  { key: "amphitheatre", label: "Open-air amphitheatre", layout: "curved", rows: 8, perRow: 18, front: "Stage" },
  { key: "indoor", label: "Indoor stadium", layout: "curved", rows: 12, perRow: 24, front: "Stage" },
  { key: "ground", label: "Sports ground", layout: "none", rows: 0, perRow: 0, front: "" },
  { key: "cafeteria", label: "Cafeteria", layout: "none", rows: 0, perRow: 0, front: "" },
  { key: "online", label: "Online", layout: "none", rows: 0, perRow: 0, front: "" },
  { key: "other", label: "Somewhere else", layout: "rows", rows: 5, perRow: 10, front: "Front" },
] as const;

export const MAX_ROWS = 20;
export const MAX_PER_ROW = 30;
const ROW_LETTERS = "ABCDEFGHIJKLMNOPQRST";

export type SeatPlan = { venueType: string; layout: Layout; front: string; rows: number; perRow: number };
type Stored = { venueType?: string; seatRows?: number; seatsPerRow?: number };

/** The seats people choose from, or null if this event doesn't offer a choice. */
export function seatPlan(e: Stored): SeatPlan | null {
  const v = VENUES.find((x) => x.key === e.venueType);
  if (!v || v.layout === "none" || !e.seatRows || !e.seatsPerRow) return null;
  return { venueType: v.key, layout: v.layout, front: v.front, rows: e.seatRows, perRow: e.seatsPerRow };
}

export const seatLabel = (row: number, col: number) => `${ROW_LETTERS[row]}${col + 1}`;

export function isSeat(label: string, plan: SeatPlan | null) {
  const m = /^([A-T])([1-9]\d?)$/.exec(label);
  return Boolean(plan && m && ROW_LETTERS.indexOf(m[1]) < plan.rows && Number(m[2]) <= plan.perRow);
}

/** Where a seat stands, facing the front at the far (negative z) end. */
export function seatPosition(plan: SeatPlan, row: number, col: number) {
  if (plan.layout === "curved") {
    const radius = Math.max(8, plan.perRow * 0.45) + row * 1.15;
    const step = 0.85 / radius;
    const a = step * (col - (plan.perRow - 1) / 2);
    return { x: Math.sin(a) * radius, y: row * 0.35, z: Math.cos(a) * radius - 6, turn: a };
  }
  const aisle = col < plan.perRow / 2 ? -0.45 : 0.45;
  return { x: (col - (plan.perRow - 1) / 2) * 0.85 + aisle, y: row * 0.12, z: 3 + row * 1.25, turn: 0 };
}

/** Reads "A1, A2, C1-C4" (or "C1-4"). Null if any of it isn't a seat in this room. */
export function parseSeatList(text: string, plan: SeatPlan) {
  const seats = new Set<string>();
  for (const part of text.toUpperCase().replace(/\s*-\s*/g, "-").split(/[\s,;]+/).filter(Boolean)) {
    const m = /^([A-T])(\d{1,2})(?:-([A-T])?(\d{1,2}))?$/.exec(part);
    if (!m || (m[3] && m[3] !== m[1])) return null;
    const from = Number(m[2]);
    const to = m[4] ? Number(m[4]) : from;
    if (to < from) return null;
    for (let n = from; n <= to; n++) {
      if (!isSeat(`${m[1]}${n}`, plan)) return null;
      seats.add(`${m[1]}${n}`);
    }
  }
  return [...seats];
}

/** Front rows that cost more: row A is the first. */
export const isPremium = (seat: string, premiumRows = 0) => seat !== "" && ROW_LETTERS.indexOf(seat[0]) < premiumRows;

/**
 * `size` free seats side by side that include `seat`, filling to the right first. Null if the row
 * can't hold them.
 */
export function blockAround(seat: string, size: number, plan: SeatPlan, unavailable: Set<string>) {
  const row = ROW_LETTERS.indexOf(seat[0]);
  const free = (col: number) => col >= 0 && col < plan.perRow && !unavailable.has(seatLabel(row, col));
  let from = Number(seat.slice(1)) - 1;
  if (!free(from)) return null;
  let to = from;
  while (to - from + 1 < size && free(to + 1)) to++;
  while (to - from + 1 < size && free(from - 1)) from--;
  return to - from + 1 === size ? Array.from({ length: size }, (_, i) => seatLabel(row, from + i)) : null;
}

/** Team seats nobody has claimed yet. A day before the event they open to everyone. */
export function teamHeld(teamSeats: Record<string, string> | undefined, startsAt: number, now = Date.now()) {
  return startsAt - now > 24 * 3600_000 ? (teamSeats ?? {}) : {};
}
