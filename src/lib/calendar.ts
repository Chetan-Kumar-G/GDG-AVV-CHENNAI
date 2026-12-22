// Calendar formats. Relative imports only, so it can be tested with plain Node.
import { eventEnd, type ClubEvent } from "./events.ts";

/** 20270214T043000Z */
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const title = (e: ClubEvent) => (e.status === "cancelled" ? `Cancelled: ${e.title}` : e.title);
const about = (e: ClubEvent, siteUrl: string) =>
  [e.summary, e.description.slice(0, 800), siteUrl && `${siteUrl}/events/${e.slug}`].filter(Boolean).join("\n\n");

export function googleCalendarUrl(e: ClubEvent, siteUrl = "") {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: title(e),
    dates: `${stamp(new Date(e.startsAt))}/${stamp(eventEnd(e))}`,
    details: about(e, siteUrl),
    location: e.venue,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

const escapeText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n|\r/g, "\\n").replace(/[;,]/g, "\\$&");

// The format limits lines to 75 bytes; longer ones continue on the next line after a space.
function fold(line: string) {
  const encoder = new TextEncoder();
  let out = "";
  let used = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (used + size > 75) {
      out += "\r\n ";
      used = 1;
    }
    out += ch;
    used += size;
  }
  return out;
}

export function toIcs(events: ClubEvent[], name: string, siteUrl = "") {
  const now = stamp(new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GDG on Campus//Events//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(name)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    ...events.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${e.id}@gdg-events`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(new Date(e.startsAt))}`,
      `DTEND:${stamp(eventEnd(e))}`,
      `SUMMARY:${escapeText(title(e))}`,
      `LOCATION:${escapeText(e.venue)}`,
      `DESCRIPTION:${escapeText(about(e, siteUrl))}`,
      `STATUS:${e.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
