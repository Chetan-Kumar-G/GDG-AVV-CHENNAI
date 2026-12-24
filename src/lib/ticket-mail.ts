import "server-only";
import { getEvent, type EventRecord } from "@/lib/db/events";
import { claimTicketMail, getRsvp, listEventRsvps } from "@/lib/db/rsvps";
import { getUser } from "@/lib/db/users";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

// Emails to the people signed up for one event. A failed email never breaks a sign-up.

async function mail(e: EventRecord, userId: string, subject: string, opening: string, extra = "") {
  const user = await getUser(userId);
  if (!user || user.status !== "active") return;
  const text = [
    `Hi ${user.name},`,
    opening,
    `${e.title}\n${formatDateTime(e.startsAt.toISOString())}${e.venue ? ` · ${e.venue}` : ""}`,
    extra,
    siteUrl && `${siteUrl}/events/${e.slug}`,
    site.chapter,
  ]
    .filter(Boolean)
    .join("\n\n");
  await sendEmail({ email: user.email, name: user.name }, subject, text, site.chapter);
}

/** The confirmation (or waitlist) email, sent once for each of those states. */
export async function mailTicket(eventId: string, userId: string) {
  if (!isEmailConfigured()) return;
  try {
    const [e, r] = await Promise.all([getEvent(eventId), getRsvp(eventId, userId)]);
    const status = e && r && (await claimTicketMail(r.id));
    if (!e || !r || !status) return;
    const team = [r.seat && `Your seat: ${r.seat}.`, r.teamId && `Your team: ${r.teamName}. Teammates join with the code ${r.teamId.split("_")[1]}.`].filter(Boolean).join("\n");
    if (status === "waitlist") await mail(e, userId, `Waitlist: ${e.title}`, "The event is full, so you're on the waitlist. We'll email you if a seat opens.", team);
    else await mail(e, userId, `You're in: ${e.title}`, "Your place is confirmed. Your entry QR code is on the event page.", team);
  } catch (err) {
    console.error("[email]", err);
  }
}

/** After a seat frees up: tells anyone who has just moved off the waitlist. */
export async function mailPromoted(eventId: string) {
  if (!isEmailConfigured()) return;
  try {
    for (const r of await listEventRsvps(eventId)) {
      if (r.status === "going" && r.mailed === "waitlist") await mailTicket(eventId, r.userId);
    }
  } catch (err) {
    console.error("[email]", err);
  }
}

export async function mailReminders(e: EventRecord) {
  if (!isEmailConfigured()) return;
  for (const r of await listEventRsvps(e.id)) {
    if (r.status === "going") await mail(e, r.userId, `Tomorrow: ${e.title}`, "A reminder that this is tomorrow. Bring your entry QR code.");
  }
}
