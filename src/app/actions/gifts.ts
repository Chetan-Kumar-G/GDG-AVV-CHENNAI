"use server";

import { randomInt } from "node:crypto";
import { refresh } from "next/cache";
import { after } from "next/server";
import { requireMember, requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import * as gifts from "@/lib/db/gifts";
import { isId } from "@/lib/db/ids";
import { listEventRsvps } from "@/lib/db/rsvps";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, type FormState } from "@/lib/forms";
import { siteUrl } from "@/lib/links";
import { telegramUsers } from "@/lib/tg-notify";

/** Admins and the event's lead. */
async function organiser(eventId: string) {
  const me = await requireMember();
  const event = isId(eventId) ? await getEventById(eventId) : null;
  return event && canManageBoard(me, event) ? { me, event } : null;
}
const denied = { error: "Only admins and the event lead can give gifts." };

async function save(work: () => Promise<FormState>): Promise<FormState> {
  try {
    const result = await work();
    if (result.ok) refresh();
    return result;
  } catch (err) {
    return dbErrorState(err);
  }
}

/** One gift to a chosen person, or the same prize to a few drawn at random from those checked in. */
export async function giveGifts(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    const prize = String(fd.get("prize") ?? "").trim();
    if (!prize || prize.length > 80) return { error: "Name the gift, in 80 characters or fewer." };

    const [signedUp, given] = await Promise.all([listEventRsvps(eventId), gifts.listEventGifts(eventId)]);
    const has = new Set(given.map((g) => g.userId));
    const going = signedUp.filter((r) => r.status === "going" && !has.has(r.userId));
    const to = String(fd.get("to") ?? "");

    let winners: string[];
    if (to === "random") {
      const pool = going.filter((r) => r.checkedInAt).map((r) => r.userId);
      const count = Number(fd.get("count") || 1);
      if (!Number.isInteger(count) || count < 1 || count > 50) return { error: "Draw between 1 and 50 winners." };
      if (!pool.length) return { error: "Nobody is checked in and still without a gift." };
      winners = [];
      while (pool.length && winners.length < count) winners.push(...pool.splice(randomInt(pool.length), 1));
    } else {
      if (!going.some((r) => r.userId === to)) return { error: "Pick someone who is signed up and has no gift yet." };
      winners = [to];
    }

    let sent = 0;
    for (const id of winners) if (await gifts.giveGift(eventId, id, prize, who.me.id)) sent++;
    await logAction(who.me, `Gave ${sent} gift(s) at ${who.event.title}: ${prize}`);
    after(() => telegramUsers(winners, `You've won a scratch card at ${who.event.title}!\n\n${siteUrl}/events/${who.event.slug}`));
    return { ok: `Sent ${sent} scratch card${sent === 1 ? "" : "s"}.` };
  });
}

export async function handOverGift(eventId: string, userId: string): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    await gifts.markHanded(eventId, userId);
    return { ok: "Marked as handed over." };
  });
}

export async function takeBackGift(eventId: string, userId: string): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    if (!(await gifts.withdrawGift(eventId, userId))) return { error: "They've already scratched it." };
    await logAction(who.me, `Took back a gift at ${who.event.title}`);
    return { ok: "Taken back." };
  });
}

/** The winner has scratched their own card. */
export async function scratchGift(eventId: string): Promise<void> {
  const me = await requireUser();
  if (isId(eventId)) await gifts.markScratched(eventId, me.id);
}
