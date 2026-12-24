// Which events to remind about, and the wording. Pure, so it can be tested.
import { formatDateTime, toDateInput } from "./time.ts";

type Notice = { title: string; slug: string; venue: string; startsAt: Date };

/** True if the event starts on the next calendar day in India. */
export const startsTomorrow = (startsAt: Date, now = new Date()) =>
  toDateInput(startsAt.toISOString()) === toDateInput(new Date(now.getTime() + 24 * 3600_000).toISOString());

export function noticeText(kind: "new" | "reminder", e: Notice, siteUrl: string) {
  return [
    kind === "new" ? `New event: ${e.title}` : `Tomorrow: ${e.title}`,
    `${formatDateTime(e.startsAt.toISOString())}${e.venue ? ` · ${e.venue}` : ""}`,
    siteUrl && `${siteUrl}/events/${e.slug}`,
  ]
    .filter(Boolean)
    .join("\n");
}
