"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { sendEmail } from "@/lib/email";
import { telegramUsers } from "@/lib/tg-notify";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";
import * as expenses from "@/lib/db/expenses";
import { z } from "zod";
import { requireAdmin, requireMember } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import * as eventsDb from "@/lib/db/events";
import { isId } from "@/lib/db/ids";
import * as stock from "@/lib/db/snack-stock";
import { getUser } from "@/lib/db/users";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { validSnackName } from "@/lib/snacks-stock";

const money = z.coerce.number("Enter a price").int("Whole rupees").min(1, "At least ₹1").max(9999);
const count = z.coerce.number("Enter a number").int("Whole numbers").min(0, "Can't be negative").max(9999);

/** Admins and the event's lead. Coordinators hand out and help, but don't change stock. */
async function organiser(eventId: string) {
  const me = await requireMember();
  const event = isId(eventId) ? await getEventById(eventId) : null;
  return event && canManageBoard(me, event) ? { me, event } : null;
}
const denied = { error: "Only admins and the event lead can change this." };

async function save(work: () => Promise<FormState>): Promise<FormState> {
  try {
    const result = await work();
    if (result.ok) refresh();
    return result;
  } catch (err) {
    return dbErrorState(err);
  }
}

export async function addCoordinator(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    const id = String(fd.get("member") ?? "");
    const user = isId(id) ? await getUser(id) : null;
    if (user?.status !== "active" || user.role === "guest") return { error: "Pick an active member." };
    const ids = [...new Set([...who.event.coordinatorIds, id])];
    if (ids.length > 20) return { error: "Up to 20 coordinators." };
    await eventsDb.updateEvent(eventId, { coordinatorIds: ids });
    await logAction(who.me, `Made ${user.name} a coordinator of ${who.event.title}`);
    if (!who.event.coordinatorIds.includes(id)) {
      after(() => telegramUsers([id], `You're a coordinator for ${who.event.title}.\n${formatDateTime(who.event.startsAt)}\n\n${siteUrl}/events/${who.event.slug}`));
      after(() =>
        sendEmail({ email: user.email, name: user.name }, `You're a coordinator: ${who.event.title}`, `Hi ${user.name},\n\nYou're a coordinator for ${who.event.title} on ${formatDateTime(who.event.startsAt)}.\n\n${siteUrl}/dashboard`, site.chapter).catch((err) =>
          console.error("[email]", err)
        )
      );
    }
    return { ok: `${user.name} is a coordinator.` };
  });
}

export async function removeCoordinator(eventId: string, userId: string): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    await eventsDb.updateEvent(eventId, { coordinatorIds: who.event.coordinatorIds.filter((c) => c !== userId) });
    await logAction(who.me, `Removed a coordinator from ${who.event.title}`);
    return { ok: "Removed." };
  });
}

export async function setSnackSales(eventId: string, on: boolean): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    if (on && !who.event.snackMenu) return { error: "Add a snack first." };
    await eventsDb.updateEvent(eventId, { snacksOn: on === true });
    await logAction(who.me, `Turned snack sales ${on ? "on" : "off"} for ${who.event.title}`);
    return { ok: on ? "Snacks are on sale." : "Snack sales are off." };
  });
}

/** Draws `amount` from the club's shelf, or with `back` returns unsold ones to it. */
export async function moveSnacks(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ item: z.string().max(30), amount: count.min(1, "At least 1"), back: z.string().optional() }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { item, amount, back } = parsed.data;
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    if (!validSnackName(item)) return { error: "Pick a snack." };
    const result = await stock.moveStock(eventId, item, back ? -amount : amount);
    const problems = { gone: "That snack isn't in stock any more.", short: "The club doesn't have that many.", sold: "Only unsold ones can go back.", full: "This event's menu is full." };
    if (result !== "moved") return { error: problems[result] };
    await logAction(who.me, `${back ? "Returned" : "Drew"} ${amount} × ${item} ${back ? "from" : "for"} ${who.event.title}`);
    return { ok: back ? "Returned to stock." : "Added to this event." };
  });
}

/** For a snack that isn't on the shelf. */
export async function editSnack(eventId: string, name: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ price: money, stock: z.string().trim().regex(/^\d{0,4}$/, "A number, or empty for no limit") }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    const limit = parsed.data.stock === "" ? null : Number(parsed.data.stock);
    if (!(await stock.setMenuItem(eventId, name, parsed.data.price, limit))) return { error: "That snack isn't on the menu." };
    await logAction(who.me, `Changed ${name} for ${who.event.title}`);
    return { ok: "Saved." };
  });
}

/* ---------- the club's shelf (admins) ---------- */

export async function saveSnackStock(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = z.object({ name: z.string().trim().refine(validSnackName, "Up to 30 characters, without : or ,"), price: money, qty: count }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { name, price, qty } = parsed.data;
  return save(async () => {
    await stock.saveStock(name, price, qty);
    await logAction(me, `Set snack stock: ${qty} × ${name} at ₹${price}`);
    return { ok: "Saved." };
  });
}

export async function deleteSnackStock(name: string): Promise<FormState> {
  const me = await requireAdmin();
  return save(async () => {
    if (!validSnackName(name)) return { error: "Unknown snack." };
    await stock.removeStock(name);
    await logAction(me, `Removed ${name} from snack stock`);
    return { ok: "Removed." };
  });
}

/* ---------- what the event cost ---------- */

export async function addEventExpense(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ what: z.string().trim().min(2, "Too short").max(80), amount: z.coerce.number("Enter a number").int("Whole rupees").min(1).max(1_000_000) }).safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  return save(async () => {
    const who = await organiser(eventId);
    if (!who) return denied;
    await expenses.addExpense(eventId, parsed.data.what, parsed.data.amount);
    await logAction(who.me, `Added an expense of ₹${parsed.data.amount} to ${who.event.title}`);
    return { ok: "Added." };
  });
}

export async function removeEventExpense(eventId: string, id: string): Promise<FormState> {
  return save(async () => {
    const who = await organiser(eventId);
    if (!who || !isId(id)) return denied;
    await expenses.removeExpense(id, eventId);
    await logAction(who.me, `Removed an expense from ${who.event.title}`);
    return { ok: "Removed." };
  });
}
