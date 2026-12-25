// Hackathon scoring rules. Pure, so they can be tested.

export const MAX_CRITERIA = 6;
export const MAX_MARK = 10;

/** One criterion per line; blank lines and repeats dropped. */
export const parseCriteria = (text: string) =>
  [...new Set(text.split("\n").map((l) => l.trim().slice(0, 60)).filter(Boolean))].slice(0, MAX_CRITERIA);

/** Whole marks from 0 to 10, one per criterion, or null. */
export function parseMarks(values: unknown[], count: number) {
  const marks = values.map((v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : NaN));
  return marks.length === count && marks.every((m) => Number.isInteger(m) && m >= 0 && m <= MAX_MARK) ? marks : null;
}

/** Highest average total first. Projects nobody has scored come last, without a place. */
export function rank<T extends { teamKey: string; teamName: string }>(projects: T[], scores: { teamKey: string; marks: number[] }[]) {
  const rows = projects.map((p) => {
    const totals = scores.filter((s) => s.teamKey === p.teamKey).map((s) => s.marks.reduce((a, b) => a + b, 0));
    const average = totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10 : null;
    return { ...p, average, judges: totals.length };
  });
  rows.sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.teamName.localeCompare(b.teamName));
  // Equal scores share a place.
  return rows.map((r) => ({ ...r, place: r.average === null ? null : rows.findIndex((x) => x.average === r.average) + 1 }));
}

/** Who is on each of the top three teams. Only those checked in, when check-in was used at all. */
export function winners(
  ranking: { teamKey: string; place: number | null }[],
  rsvps: { userId: string; teamId?: string; status: string; checkedInAt: Date | null }[]
) {
  const going = rsvps.filter((r) => r.status === "going");
  const present = going.filter((r) => r.checkedInAt);
  const counted = present.length ? present : going;
  return [1, 2, 3].map((place) => {
    const teams = new Set(ranking.filter((p) => p.place === place).map((p) => p.teamKey));
    return counted.filter((r) => teams.has(r.teamId || r.userId)).map((r) => r.userId);
  });
}
