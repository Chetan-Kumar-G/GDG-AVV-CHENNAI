"use server";

// Staying in the loop: browser notifications and the newsletter.
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { resultsOut } from "@/lib/countdown";
import { logAction } from "@/lib/db/audit";
import { getEvent } from "@/lib/db/events";
import { isId } from "@/lib/db/ids";
import * as news from "@/lib/db/newsletter";
import * as push from "@/lib/db/push";
import { sendEmail } from "@/lib/email";
import { dbErrorState, emailField, formObject, fromZod, type FormState } from "@/lib/forms";
import { confirmMail, newsletterReady, sendNewsletter } from "@/lib/newsletter";
import { notifyBrowsers } from "@/lib/push";
import { allowedEndpoint } from "@/lib/push-core";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

const slow = "Too many tries. Please wait a while.";

/** What this browser has switched on: all news, or this event. */
export async function alertState(endpoint: string, eventId: string | null) {
  if (!allowedEndpoint(endpoint)) return false;
  const sub = await push.getSub(endpoint);
  return eventId ? Boolean(sub?.events.includes(eventId)) : Boolean(sub?.all);
}

export async function setAlert(endpoint: string, eventId: string | null, on: boolean): Promise<FormState> {
  if (!allowedEndpoint(endpoint)) return { error: "This browser's notification service isn't supported." };
  try {
    if (!(await rateLimit("push", await clientIp(), 30, 10 * 60))) return { error: slow };
    if (eventId !== null) {
      const event = isId(eventId) ? await getEvent(eventId) : null;
      if (on && event?.status !== "published") return { error: "This event isn't open." };
      if (!isId(eventId)) return { error: "Unknown event." };
    }
    await push.setChoice(endpoint, eventId, on === true);
  } catch (err) {
    return dbErrorState(err);
  }
  return { ok: on ? "Notifications are on." : "Notifications are off." };
}

export async function subscribeNewsletter(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ email: emailField }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  if (!newsletterReady()) return { error: "The newsletter isn't open yet." };
  const { email } = parsed.data;
  try {
    if (!(await rateLimit("newsletter-ip", await clientIp(), 5, 60 * 60))) return { error: slow };
    // The same answer whether or not the address is already on the list.
    if (await rateLimit("newsletter-email", email, 3, 24 * 60 * 60)) {
      const token = await news.addReader(email);
      if (token) after(() => confirmMail(email, token));
    }
  } catch (err) {
    return dbErrorState(err);
  }
  return { ok: "Check your inbox and confirm to start receiving it." };
}

// Confirm and unsubscribe are buttons, not the link itself: email scanners open links.
export async function answerNewsletter(token: string, join: boolean): Promise<FormState> {
  try {
    const found = await (join ? news.confirmReader(token) : news.removeReaderByToken(token));
    if (!found) return { error: "This link is no longer valid." };
  } catch (err) {
    return dbErrorState(err);
  }
  return { ok: join ? "You're subscribed. See you in your inbox." : "You're unsubscribed. No more newsletters." };
}

export async function writeNewsletter(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const schema = z.object({ subject: z.string().trim().min(3, "Too short").max(150), body: z.string().trim().min(10, "Too short").max(10000), test: z.string().optional() });
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { subject, body, test } = parsed.data;
  if (!newsletterReady()) return { error: "Set up email and NEXT_PUBLIC_SITE_URL first." };
  try {
    if (test) {
      return (await sendEmail({ email: me.email, name: me.name }, `[Test] ${subject}`, body, site.chapter))
        ? { ok: `Test sent to ${me.email}.` }
        : { error: "The test email didn't send. Check the email settings." };
    }
    if (!(await rateLimit("newsletter-send", me.id, 3, 60 * 60))) return { error: slow };
    await news.addMailing(subject, body);
    after(() => sendNewsletter());
    await logAction(me, `Sent the newsletter "${subject}"`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Sending now. Large lists finish over the next days, because of the daily email limit." };
}

/** An admin's "tell the followers" button. */
export async function notifyFollowers(eventId: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    const e = await getEvent(eventId);
    if (!e || e.status === "draft") return { error: "Publish the event first." };
    if (!(await rateLimit("notify", eventId, 3, 60 * 60))) return { error: "Already sent a few times this hour." };
    const title = e.status === "cancelled" ? `Cancelled: ${e.title}` : resultsOut(e.resultsAt) ? `Results are out: ${e.title}` : `Update: ${e.title}`;
    const sent = await notifyBrowsers(eventId, { title, body: "Tap to see the details.", url: `/events/${e.slug}` });
    await logAction(me, `Notified followers of ${e.title}`);
    return { ok: `Sent to ${sent} browser${sent === 1 ? "" : "s"}.` };
  } catch (err) {
    return dbErrorState(err);
  }
}
