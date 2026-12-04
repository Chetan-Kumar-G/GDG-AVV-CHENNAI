// The club runs in India, so every date typed into a form means India time,
// whatever timezone the server happens to run in.

export const TIME_ZONE = "Asia/Kolkata";
const OFFSET = "+05:30";
const OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** "2027-02-14T10:00" from a datetime-local input -> Date */
export function parseDateTimeInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00${OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "2027-02-14" from a date input -> end of that day */
export function parseDateInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T23:59:00${OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date -> value for a datetime-local input */
export function toDateTimeInput(iso: string | null) {
  return iso ? new Date(new Date(iso).getTime() + OFFSET_MS).toISOString().slice(0, 16) : "";
}

/** Date -> value for a date input */
export function toDateInput(iso: string | null) {
  return toDateTimeInput(iso).slice(0, 10);
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, ...opts }).format(new Date(iso));
}

export function formatDateTime(iso: string) {
  return formatDate(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
