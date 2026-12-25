"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireMember, requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { isId } from "@/lib/db/ids";
import * as live from "@/lib/db/live";
import { getRsvp } from "@/lib/db/rsvps";
import * as swag from "@/lib/db/swag";
import { getUser } from "@/lib/db/users";
import { siteUrl } from "@/lib/links";
import { SOS, type SosKind } from "@/lib/assign";
import { sendSos } from "@/lib/sos";
import { postDiscord } from "@/lib/discord";
import { telegramUsers } from "@/lib/tg-notify";
import { listEventRsvps } from "@/lib/db/rsvps";
import { eventEnd } from "@/lib/events";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { isHelper } from "@/lib/helpers";
import { notifyBrowsers } from "@/lib/push";
import { rateLimit } from "@/lib/rate-limit";
import { snackProductId } from "@/lib/snacks";

const slow = { error: "Slow down a little, and try again in a few minutes." };

export async function postNews(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = z.object({ text: z.string().trim().min(2, "Too short").max(200) }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || event.status !== "published" || !canManageBoard(me, event)) return { error: "You can't post for this event." };
    if (!(await rateLimit("news", me.id, 20, 60 * 60))) return slow;
    await live.addNews(eventId, me.id, parsed.data.text);
    // Followers of this event only: people who want general club news aren't pinged.
    after(() => notifyBrowsers(eventId, { title: event.title, body: parsed.data.text, url: `/events/${event.slug}` }, true));
    after(async () => {
      const text = `📢 ${event.title}\n${parsed.data.text}\n\n${siteUrl}/events/${event.slug}`;
      await postDiscord(process.env.DISCORD_WEBHOOK_URL, text);
      // On Telegram only the people coming hear it, and only if they linked their account.
      await telegramUsers((await listEventRsvps(eventId)).filter((r) => r.status === "going").map((r) => r.userId), text);
    });
    await logAction(me, `Announced at ${event.title}: ${parsed.data.text}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Posted." };
}

export async function deleteNews(eventId: string, id: string): Promise<FormState> {
  const me = await requireMember();
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !isId(id) || !canManageBoard(me, event)) return { error: "You can't change this." };
    await live.removeNews(id, eventId);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Removed." };
}

const askSchema = z.object({ topic: z.string().trim().min(3, "Say what you're stuck on").max(150), place: z.string().trim().min(1, "Say where you're sitting").max(60) });

export async function askForHelp(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = askSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !event.helpOn || event.status !== "published" || eventEnd(event) < new Date()) return { error: "The help queue is closed." };
    const rsvp = await getRsvp(eventId, me.id);
    if (rsvp?.status !== "going") return { error: "Sign up for the event first." };
    if (!(await rateLimit("help", me.id, 20, 60 * 60))) return slow;
    await live.askHelp(eventId, rsvp.teamId ?? me.id, { ...parsed.data, userId: me.id, name: rsvp.teamName || me.name });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "You're in line." };
}

export async function takeHelp(eventId: string, id: string): Promise<FormState> {
  const me = await requireUser();
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !(await isHelper(me, event))) return { error: "Only organisers and volunteers can take requests." };
    if (!(await live.claimHelp(id, eventId, me.id, me.name))) return { error: "Someone else already took it." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "It's yours." };
}

export async function finishHelp(eventId: string, id: string): Promise<FormState> {
  const me = await requireUser();
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    const h = event ? await live.getHelp(id) : null;
    if (!event || !h || h.eventId !== eventId) return { error: "That request is gone." };
    const rsvp = await getRsvp(eventId, me.id);
    const theirs = h.userId === me.id || h.id === live.helpId(eventId, rsvp?.teamId ?? me.id);
    if (!theirs && !(await isHelper(me, event))) return { error: "You can't close this." };
    await live.closeHelp(id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Closed." };
}

/** Volunteers hand over snacks for their own event only, never store orders. */
export async function handOverSnack(eventId: string, orderId: string): Promise<FormState> {
  const me = await requireUser();
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !(await isHelper(me, event))) return { error: "Only organisers and volunteers can hand over snacks." };
    const order = isId(orderId) ? await swag.getOrder(orderId) : null;
    if (!order || order.productId !== snackProductId(eventId)) return { error: "That isn't a snack order for this event." };
    const who = (await getUser(order.userId))?.name ?? "Deleted account";
    const item = `${order.qty} × ${order.snack}`;
    if (!(await swag.markCollected(orderId))) return { error: `${who}: ${item} is ${order.status === "collected" ? "already collected" : "not paid for"}.` };
    await logAction(me, `Handed ${item} to ${who} at ${event.title}`);
    refresh();
    return { ok: `Give ${who}: ${item}` };
  } catch (err) {
    return dbErrorState(err);
  }
}

/** The one-press button: assigns a representative straight away and tells them. */
export async function raiseSos(eventId: string, kind: SosKind): Promise<FormState> {
  const me = await requireUser();
  if (!(kind in SOS)) return { error: "Unknown request." };
  try {
    if (!isId(eventId)) return { error: "This event is over." };
    if (!(await rateLimit("sos", me.id, 10, 60 * 60))) return slow;
    const sent = await sendSos(me, eventId, kind);
    if ("error" in sent) return { error: sent.error };
    after(sent.notify);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function sosPlace(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = z.object({ place: z.string().trim().min(1, "Say where you are").max(60) }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const id = isId(eventId) ? live.helpId(eventId, `sos-${me.id}`) : "";
    if (!id || !(await live.getHelp(id))) return { error: "There's no request to update." };
    await live.setHelpPlace(id, parsed.data.place);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Sent." };
}

/** A cash sale at the counter, recorded so stock and totals stay right. */
export async function sellForCash(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = z.object({ item: z.string().max(30), qty: z.coerce.number().int().min(1, "At least 1").max(50) }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !(await isHelper(me, event))) return { error: "Only organisers and volunteers can sell snacks." };
    const sold = await swag.sellCash(eventId, me.id, parsed.data.item, parsed.data.qty);
    if (sold === "closed") return { error: "That snack isn't on the menu." };
    if (sold === "sold-out") return { error: "There aren't that many left." };
    await logAction(me, `Sold ${parsed.data.qty} × ${parsed.data.item} for ₹${sold} cash at ${event.title}`);
    refresh();
    return { ok: `Take ₹${sold}.` };
  } catch (err) {
    return dbErrorState(err);
  }
}

export async function undoCashSale(eventId: string, orderId: string): Promise<FormState> {
  const me = await requireUser();
  try {
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !(await isHelper(me, event))) return { error: "You can't change this." };
    if (!isId(orderId) || !(await swag.undoCash(orderId, eventId))) return { error: "That sale can't be undone." };
    await logAction(me, `Undid a cash snack sale at ${event.title}`);
    refresh();
    return { ok: "Undone." };
  } catch (err) {
    return dbErrorState(err);
  }
}
