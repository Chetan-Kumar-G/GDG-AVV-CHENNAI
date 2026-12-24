// Which festival is on. Pure, so it can be tested.

export const SEASONS = ["christmas", "pongal", "onam"] as const;
export type Season = (typeof SEASONS)[number];

// Thiruvonam follows the Malayalam calendar, so its date moves. Add years as they come.
const THIRUVONAM: Record<number, string> = { 2026: "08-26", 2027: "09-12", 2028: "09-01", 2029: "08-22", 2030: "09-09" };
const DAY = 86_400_000;

export function seasonFor(date: Date): Season | null {
  const [y, m, d] = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  if (m === 12 && d >= 15) return "christmas";
  if (m === 1 && d <= 1) return "christmas";
  if (m === 1 && d >= 12 && d <= 17) return "pongal";
  const onam = THIRUVONAM[y];
  if (onam) {
    const [om, od] = onam.split("-").map(Number);
    const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, om - 1, od)) / DAY);
    if (days >= -10 && days <= 3) return "onam";
  }
  return null;
}
