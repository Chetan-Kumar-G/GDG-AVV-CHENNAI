"use server";

import { reload as refresh } from "@/lib/acting";
import { after } from "next/server";
import { z } from "zod";
import { requireMember, requireUser } from "@/lib/auth/dal";
import { getEvent } from "@/lib/db/events";
import { getUser } from "@/lib/db/users";
import type { Member } from "@/lib/members";
import { isId } from "@/lib/db/ids";
import * as rsvps from "@/lib/db/rsvps";
import { setWatching } from "@/lib/db/watchers";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { eventEnd, type ClubEvent } from "@/lib/events";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { parseSignup } from "@/lib/registration";
import { asksCommute, parseCommute } from "@/lib/dayplan";
import { mailPromoted, mailTicket } from "@/lib/ticket-mail";

const ended = (e: ClubEvent) => eventEnd(e) < new Date();
const slow = { error: "Slow down a little, and try again in a few minutes." };

const TEAM_PROBLEMS: Record<string, string> = {
  "no-team": "Create a team or enter a team code.",
  "bad-team": "No team has that code for this event.",
  "team-full": "That team is already full.",
  "no-seat": "Pick a seat.",
  "seat-taken": "Someone just took that seat. Pick another.",
  "seat-tier": "Paid places can only move within the same price rows.",
  "no-block": "There aren't enough seats side by side there. Pick another spot, or untick keeping your team together.",
};

export async function joinEvent(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    const event = await getEventById(eventId);
    if (!event || event.status !== "published" || ended(event) || event.registrationUrl) return { error: "Sign-up isn't open for this event." };
    const fields = formObject(fd);
    const form = parseSignup(fields, event);
    if ("error" in form) return { error: form.error };
    const result = await rsvps.joinEvent(eventId, me.id, form.signup, fields.seat, fields.keepTogether === "on");
    if (!result) return { error: "Sign-up isn't open for this event." };
    if (TEAM_PROBLEMS[result]) return { error: TEAM_PROBLEMS[result] };
    if (fields.noPhotos === "on") await rsvps.setNoPhotos(eventId, me.id, true);
    after(() => mailTicket(eventId, me.id));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

/** Plans change, so travel details can be updated without giving up the place. */
export async function saveCommute(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    const event = await getEventById(eventId);
    if (!event || !asksCommute(event.dayPlan) || ended(event) || !(await rsvps.getRsvp(eventId, me.id))) return { error: "There's nothing to update." };
    const read = parseCommute(formObject(fd), event.dayPlan);
    if ("error" in read) return { error: read.error };
    await rsvps.setCommute(eventId, me.id, read.commute);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Saved." };
}

export async function cancelRsvp(eventId: string): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    if (!(await rsvps.cancelRsvp(eventId, me.id))) return { error: "There's nothing to cancel." };
    after(() => mailPromoted(eventId));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

/** "Tell me when sign-up opens", on or off. Uses the email on their account. */
export async function toggleSignupAlert(eventId: string, on: boolean): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    const event = await getEventById(eventId);
    if (on && (!event || event.status !== "published" || ended(event))) return { error: "This event isn't open." };
    await setWatching(eventId, me.id, on === true);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function setPhotoChoice(eventId: string, noPhotos: boolean): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    if (!(await rsvps.setNoPhotos(eventId, me.id, noPhotos === true))) return { error: "You don't have a place at this event." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function changeSeat(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  const seat = String(fd.get("seat") ?? "");
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    const event = await getEventById(eventId);
    if (!event || ended(event)) return { error: "This event is over." };
    const result = await rsvps.chooseSeat(eventId, me.id, seat);
    if (result === "closed") return { error: "You can't change your seat now." };
    if (result !== "done") return { error: TEAM_PROBLEMS[result] };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: `Your seat is ${seat}.` };
}

const feedbackSchema = z.object({
  rating: z.coerce.number("Pick a rating").int().min(1, "Pick a rating").max(5),
  comment: z.string().trim().max(600, "Keep it under 600 characters"),
});

export async function submitFeedback(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  const parsed = feedbackSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await rateLimit("feedback", me.id, 20, 60 * 60))) return slow;
    const event = await getEvent(eventId);
    if (!event || !(await rsvps.saveFeedback(eventId, me.id, parsed.data.rating, parsed.data.comment))) {
      return { error: "Only people who checked in can rate this event." };
    }
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Thanks for the feedback." };
}

const notAllowed = "Only admins and the event lead can check people in.";

// Shared by the Check in button and the camera scanner.
async function admit(me: Member, r: rsvps.RsvpRecord | null): Promise<FormState> {
  const event = r && (await getEventById(r.eventId));
  if (!r || !event) return { error: "Ticket not found." };
  if (!canManageBoard(me, event)) return { error: notAllowed };
  if (event.status !== "published") return { error: "This event isn't running." };
  if (Date.parse(event.startsAt) - Date.now() > 24 * 3600_000) return { error: "Check-in opens a day before the event." };
  const result = await rsvps.checkIn(r.id);
  if (result === "missing") return { error: "Ticket not found." };
  if (result === "unpaid") return { error: "They haven't paid yet." };
  const name = (await getUser(r.userId))?.name ?? "Deleted account";
  const at = r.seat ? ` Seat ${r.seat}.` : "";
  return { ok: (result === "already" ? `${name} was already checked in.` : `Checked in ${name}.`) + at };
}

/** Admins and the event lead only. */
export async function checkInAttendee(rsvpId: string): Promise<FormState> {
  const me = await requireMember();
  if (!/^[A-Za-z0-9]{20}_[A-Za-z0-9]{20}$/.test(rsvpId)) return { error: "Unknown ticket." };
  let state: FormState;
  try {
    state = await admit(me, await rsvps.getRsvpById(rsvpId));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return state;
}

/** From the camera scanner: only tickets for the event being scanned are accepted. */
export async function checkInByCode(eventId: string, code: string): Promise<FormState> {
  const me = await requireMember();
  if (!isId(eventId) || typeof code !== "string" || !/^[\w-]{22}$/.test(code)) return { error: "That isn't a ticket from this site." };
  try {
    const event = await getEventById(eventId);
    if (!event || !canManageBoard(me, event)) return { error: notAllowed };
    const r = await rsvps.findByCode(code);
    if (r && r.eventId !== eventId) return { error: "That ticket is for a different event." };
    return await admit(me, r);
  } catch (err) {
    return dbErrorState(err);
  }
}
