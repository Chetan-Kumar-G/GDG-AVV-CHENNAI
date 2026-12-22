import "server-only";
import { GoogleAuth } from "google-auth-library";
import { getEvent, listEvents, type EventRecord } from "@/lib/db/events";
import { eventEnd } from "@/lib/events";
import { calendarId, siteUrl } from "@/lib/links";

// Keeps one shared Google Calendar in step with the website. It signs in with the same service
// account as the database, so that account must be allowed to edit the calendar (see the README).

export const isCalendarSyncConfigured = () =>
  Boolean(calendarId && (process.env.FIREBASE_SERVICE_ACCOUNT || process.env.GOOGLE_APPLICATION_CREDENTIALS));

let auth: GoogleAuth | undefined;

async function call(method: "PUT" | "POST" | "DELETE", path: string, body?: unknown) {
  const key = process.env.FIREBASE_SERVICE_ACCOUNT;
  auth ??= new GoogleAuth({
    scopes: "https://www.googleapis.com/auth/calendar.events",
    ...(key ? { credentials: JSON.parse(key) } : {}),
  });
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events${path}`, {
    method,
    headers: { Authorization: `Bearer ${await auth.getAccessToken()}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  return res;
}

async function fail(res: Response): Promise<never> {
  throw new Error(`Google Calendar said ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

// Google only allows a-v and 0-9 in an event id, so spell ours in hex.
const googleId = (id: string) => Buffer.from(id).toString("hex");

export async function removeFromCalendar(id: string) {
  if (!isCalendarSyncConfigured()) return;
  const res = await call("DELETE", `/${googleId(id)}`);
  if (!res.ok && res.status !== 404 && res.status !== 410) await fail(res); // already gone is fine
}

async function put(e: EventRecord) {
  const body = {
    id: googleId(e.id),
    status: "confirmed", // also brings back one that was removed earlier
    summary: e.status === "cancelled" ? `Cancelled: ${e.title}` : e.title,
    description: [e.summary, e.description.slice(0, 4000), siteUrl && `${siteUrl}/events/${e.slug}`].filter(Boolean).join("\n\n"),
    location: e.venue,
    start: { dateTime: e.startsAt.toISOString() },
    end: { dateTime: eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }).toISOString() },
  };
  let res = await call("PUT", `/${body.id}`, body);
  if (res.status === 404) res = await call("POST", "", body);
  if (!res.ok) await fail(res);
}

/** Copies one event to the calendar, or takes it off if it is a draft. */
export async function syncEvent(id: string) {
  if (!isCalendarSyncConfigured()) return;
  const event = await getEvent(id);
  if (!event || event.status === "draft") return removeFromCalendar(id);
  await put(event);
}

export async function syncAllEvents() {
  const events = await listEvents();
  for (const e of events) await (e.status === "draft" ? removeFromCalendar(e.id) : put(e)); // one at a time, to stay within Google's limits
  return events.filter((e) => e.status !== "draft").length;
}
