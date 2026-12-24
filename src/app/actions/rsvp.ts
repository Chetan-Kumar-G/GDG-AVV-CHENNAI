"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember, requireUser } from "@/lib/auth/dal";
import { getEvent } from "@/lib/db/events";
import { isId } from "@/lib/db/ids";
import * as rsvps from "@/lib/db/rsvps";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { eventEnd, type ClubEvent } from "@/lib/events";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

const ended = (e: ClubEvent) => eventEnd(e) < new Date();
const slow = { error: "Slow down a little, and try again in a few minutes." };

export async function joinEvent(eventId: string): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    const event = await getEventById(eventId);
    if (!event || event.status !== "published" || ended(event) || event.registrationUrl) return { error: "Sign-up isn't open for this event." };
    if (!(await rsvps.joinEvent(eventId, me.id))) return { error: "Sign-up isn't open for this event." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function cancelRsvp(eventId: string): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("rsvp", me.id, 30, 10 * 60))) return slow;
    if (!(await rsvps.cancelRsvp(eventId, me.id))) return { error: "There's nothing to cancel." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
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

/** Admins and the event lead only. */
export async function checkInAttendee(rsvpId: string): Promise<FormState> {
  const me = await requireMember();
  if (!/^[A-Za-z0-9]{20}_[A-Za-z0-9]{20}$/.test(rsvpId)) return { error: "Unknown ticket." };
  try {
    const r = await rsvps.getRsvpById(rsvpId);
    const event = r && (await getEventById(r.eventId));
    if (!r || !event) return { error: "Ticket not found." };
    if (!canManageBoard(me, event)) return { error: "Only admins and the event lead can check people in." };
    if (event.status !== "published") return { error: "This event isn't running." };
    if (Date.parse(event.startsAt) - Date.now() > 24 * 3600_000) return { error: "Check-in opens a day before the event." };
    const result = await rsvps.checkIn(r.id);
    if (result === "missing") return { error: "Ticket not found." };
    if (result === "unpaid") return { error: "They haven't paid yet." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Checked in." };
}
