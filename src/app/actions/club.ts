"use server";

import { reload as refresh } from "@/lib/acting";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin, requireMember, requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import * as club from "@/lib/db/community";
import { isId } from "@/lib/db/ids";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { siteUrl } from "@/lib/links";
import { broadcast } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { featureOn } from "@/lib/features-cache";

const text = (min: number, max: number) => z.string().trim().min(min, "Too short").max(max);

/** Parses, writes, and reports. The permission check is done by the caller first. */
async function run<T>(schema: z.ZodType<T>, fd: FormData, ok: string, write: (data: T) => Promise<string | void>): Promise<FormState> {
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const problem = await write(parsed.data);
    if (problem) return { error: problem };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok };
}

async function act(ok: string, write: () => Promise<string | void>): Promise<FormState> {
  try {
    const problem = await write();
    if (problem) return { error: problem };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok };
}

export async function postAnnouncement(_prev: FormState, fd: FormData) {
  const me = await requireAdmin();
  return run(z.object({ title: text(3, 100), body: text(3, 1500), send: z.string().optional() }), fd, "Posted.", async (d) => {
    await club.addAnnouncement(d.title, d.body);
    await logAction(me, `Posted announcement ${d.title}`);
    if (d.send === "on") after(() => broadcast([d.title, d.body, siteUrl && `${siteUrl}/announcements`].filter(Boolean).join("\n\n")));
  });
}
export async function deleteAnnouncement(id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown announcement." };
  return act("Removed.", async () => {
    await club.removeAnnouncement(id);
    await logAction(me, "Removed an announcement");
  });
}

export async function createPoll(_prev: FormState, fd: FormData) {
  const me = await requireAdmin();
  const schema = z.object({
    question: text(5, 200),
    options: z
      .string()
      .max(800)
      .transform((v) => [...new Set(v.split("\n").map((o) => o.trim()).filter(Boolean))])
      .refine((v) => v.length >= 2 && v.length <= 8 && v.every((o) => o.length <= 80), "2 to 8 different choices, one per line"),
  });
  return run(schema, fd, "Poll opened.", async (d) => {
    await club.addPoll(d.question, d.options);
    await logAction(me, `Opened poll ${d.question}`);
  });
}
export async function endPoll(id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown poll." };
  return act("Closed.", async () => {
    await club.closePoll(id);
    await logAction(me, "Closed a poll");
  });
}
export async function castVote(pollId: string, _prev: FormState, fd: FormData) {
  const me = await requireMember();
  if (!isId(pollId)) return { error: "Unknown poll." };
  if (!(await featureOn("polls"))) return { error: "Polls are switched off." };
  return run(z.object({ choice: z.coerce.number("Pick a choice") }), fd, "Vote saved.", async (d) => {
    if (!(await club.vote(pollId, me.id, d.choice))) return "This poll is closed.";
  });
}

export async function proposeTalk(_prev: FormState, fd: FormData) {
  const me = await requireUser();
  if (!(await featureOn("propose"))) return { error: "Proposals are switched off." };
  return run(z.object({ title: text(5, 120), about: text(30, 1500) }), fd, "Sent. An admin will look at it.", async (d) => {
    if (!(await rateLimit("propose", me.id, 5, 60 * 60))) return "Too many tries. Come back in an hour.";
    await club.addProposal(me.id, d.title, d.about);
  });
}
export async function answerProposal(id: string, accept: boolean) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown proposal." };
  return act(accept ? "Accepted." : "Rejected.", async () => {
    const found = await club.decideProposal(id, accept ? "accepted" : "rejected");
    if (!found) return "Already decided.";
    await logAction(me, `${accept ? "Accepted" : "Rejected"} talk proposal ${found.title}`);
  });
}

async function manager(eventId: string) {
  const me = await requireMember();
  const event = isId(eventId) ? await getEventById(eventId) : null;
  return event && canManageBoard(me, event) ? me : null;
}
export async function createShift(eventId: string, _prev: FormState, fd: FormData) {
  if (!(await manager(eventId))) return { error: "Only admins and the event lead can add shifts." };
  return run(z.object({ title: text(2, 80), time: z.string().trim().max(60), slots: z.coerce.number("Enter a number").int().min(1).max(100) }), fd, "Shift added.", async (d) => {
    await club.addShift(eventId, d.title, d.time, d.slots);
  });
}
export async function deleteShift(id: string, eventId: string) {
  if (!(await manager(eventId))) return { error: "Only admins and the event lead can remove shifts." };
  if (!isId(id)) return { error: "Unknown shift." };
  return act("Removed.", () => club.removeShift(id, eventId));
}
export async function takeShift(id: string, join: boolean) {
  const me = await requireMember();
  if (!isId(id)) return { error: "Unknown shift." };
  return act(join ? "You're on." : "Removed.", async () => {
    const result = await club.setShift(id, me.id, Boolean(join));
    if (result === "full") return "That shift just filled up.";
    if (result === "gone") return "That shift was removed.";
  });
}
