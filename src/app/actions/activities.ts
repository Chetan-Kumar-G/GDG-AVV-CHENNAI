"use server";

import { reload as refresh } from "@/lib/acting";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import * as data from "@/lib/db/activities";
import { logAction } from "@/lib/db/audit";
import { isId } from "@/lib/db/ids";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { questionsOpen } from "@/lib/events";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { featureOn } from "@/lib/features-cache";

const text = (min: number, max: number) => z.string().trim().min(min, "Too short").max(max);

/** Writes and reports. Every caller checks who is asking first. */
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
async function submit<T>(schema: z.ZodType<T>, fd: FormData, ok: string, write: (d: T) => Promise<string | void>): Promise<FormState> {
  const parsed = schema.safeParse(formObject(fd));
  return parsed.success ? act(ok, () => write(parsed.data)) : fromZod(parsed.error);
}

export async function postTeam(_prev: FormState, fd: FormData) {
  const me = await requireUser();
  if (!(await featureOn("teams"))) return { error: "Team posts are switched off." };
  const schema = z.object({ looking: text(5, 120), skills: text(2, 300), contact: text(3, 100), staying: z.string().trim().max(40).default("") });
  return submit(schema, fd, "Posted.", async (d) => {
    if (!(await rateLimit("team-post", me.id, 10, 60 * 60))) return "Too many changes. Try again later.";
    await data.saveTeamPost(me.id, d);
  });
}
export async function deleteTeam(userId: string) {
  const me = await requireUser();
  if (!isId(userId) || (userId !== me.id && me.role !== "admin")) return { error: "That isn't your post." };
  return act("Removed.", async () => {
    await data.removeTeamPost(userId);
    if (userId !== me.id) await logAction(me, "Removed a looking-for-team post");
  });
}

const eventFor = async (id: string) => (isId(id) ? await getEventById(id) : null);

export async function askQuestion(eventId: string, _prev: FormState, fd: FormData) {
  const me = await requireUser();
  return submit(z.object({ text: text(5, 300) }), fd, "Asked.", async (d) => {
    const event = await eventFor(eventId);
    if (!event || !questionsOpen(event)) return "Questions are closed for this event.";
    if (!(await rateLimit("question", me.id, 10, 60 * 60))) return "Too many questions. Try again later.";
    await data.addQuestion(eventId, me.id, d.text);
  });
}
export async function voteQuestion(id: string, eventId: string, up: boolean) {
  const me = await requireUser();
  if (!isId(id)) return { error: "Unknown question." };
  return act("", async () => {
    const event = await eventFor(eventId);
    if (!event || !questionsOpen(event)) return "Questions are closed for this event.";
    if (!(await data.setVote(id, eventId, me.id, Boolean(up)))) return "That question was removed.";
  });
}
export async function handleQuestion(id: string, eventId: string, action: "answered" | "remove") {
  const me = await requireUser();
  const event = await eventFor(eventId);
  if (!event || !canManageBoard(me, event) || !isId(id)) return { error: "Only admins and the event lead can do that." };
  return act("Done.", () => data.markQuestion(id, eventId, action === "remove" ? "remove" : "answered"));
}

export async function createTrack(_prev: FormState, fd: FormData) {
  const me = await requireAdmin();
  const schema = z.object({
    title: text(3, 100),
    steps: z
      .string()
      .max(4000)
      .transform((v) => v.split("\n").map((s) => s.trim()).filter(Boolean))
      .refine((v) => v.length >= 1 && v.length <= 30 && v.every((s) => s.length <= 200), "1 to 30 steps, one per line"),
  });
  return submit(schema, fd, "Track added.", async (d) => {
    await data.addTrack(d.title, d.steps);
    await logAction(me, `Added study track ${d.title}`);
  });
}
export async function deleteTrack(id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown track." };
  return act("Removed.", async () => {
    await data.removeTrack(id);
    await logAction(me, "Removed a study track");
  });
}
export async function tickSteps(trackId: string, _prev: FormState, fd: FormData) {
  const me = await requireUser();
  if (!isId(trackId)) return { error: "Unknown track." };
  if (!(await featureOn("learn"))) return { error: "Study tracks are switched off." };
  const done = Object.keys(formObject(fd)).flatMap((k) => (/^step\d{1,2}$/.test(k) ? Number(k.slice(4)) : []));
  return act("Progress saved.", async () => {
    if (!(await data.saveProgress(trackId, me.id, done))) return "That track was removed.";
  });
}

export async function addMoney(_prev: FormState, fd: FormData) {
  const me = await requireAdmin();
  const schema = z.object({
    kind: z.enum(["spent", "received"]),
    amount: z.coerce.number("Enter an amount").int("Whole rupees").min(1).max(10_000_000),
    what: text(3, 200),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
    eventId: z.string().refine((v) => v === "" || isId(v), "Unknown event"),
  });
  return submit(schema, fd, "Recorded.", async (d) => {
    await data.addEntry({ ...d, by: me.name });
    await logAction(me, `Recorded ₹${d.amount} ${d.kind}: ${d.what}`);
  });
}
export async function deleteMoney(id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown entry." };
  return act("Removed.", async () => {
    await data.removeEntry(id);
    await logAction(me, "Removed a money entry");
  });
}
