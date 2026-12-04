"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { isValidObjectId } from "mongoose";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Event, EVENT_KINDS, EVENT_STATUSES } from "@/lib/db/event.model";
import { Task, TASK_STATUSES } from "@/lib/db/task.model";
import { User } from "@/lib/db/user.model";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { parseDateInput, parseDateTimeInput } from "@/lib/time";

/* ---------- validation ---------- */

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must start with http:// or https://");

const optionalId = z
  .string()
  .trim()
  .refine((v) => v === "" || isValidObjectId(v), "Unknown member")
  .transform((v) => v || null);

const eventSchema = z
  .object({
    title: z.string().trim().min(3, "Too short").max(120),
    kind: z.enum(EVENT_KINDS),
    status: z.enum(EVENT_STATUSES),
    startsAt: z.string().transform((v, ctx) => {
      const d = parseDateTimeInput(v);
      if (!d) ctx.addIssue({ code: "custom", message: "Pick a start date and time" });
      return d!;
    }),
    endsAt: z.string().transform((v, ctx) => {
      if (!v) return null;
      const d = parseDateTimeInput(v);
      if (!d) ctx.addIssue({ code: "custom", message: "Invalid end time" });
      return d;
    }),
    venue: z.string().trim().max(120),
    summary: z.string().trim().max(200, "Keep it under 200 characters"),
    description: z.string().trim().max(5000),
    posterUrl: optionalUrl,
    registrationUrl: optionalUrl,
    lead: optionalId,
  })
  .refine((v) => !v.endsAt || !v.startsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "Must be after the start" });

const taskSchema = z.object({
  title: z.string().trim().min(2, "Too short").max(140),
  notes: z.string().trim().max(1000),
  assignee: optionalId,
  dueAt: z.string().transform((v, ctx) => {
    if (!v) return null;
    const d = parseDateInput(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Invalid date" });
    return d;
  }),
});

async function assertActiveMember(id: string | null) {
  if (!id) return true;
  return (await User.countDocuments({ _id: id, status: "active" })) > 0;
}

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "event";
}

/* ---------- events (admins) ---------- */

export async function createEvent(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  let id: string;
  try {
    if (!(await assertActiveMember(parsed.data.lead))) return { error: "Pick an active member as lead.", fieldErrors: { lead: "Not an active member" } };
    let slug = slugify(parsed.data.title);
    if (await Event.exists({ slug })) slug = `${slug}-${randomBytes(2).toString("hex")}`;
    const doc = await Event.create({ ...parsed.data, slug, createdBy: me.id });
    id = String(doc._id);
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(`/admin/events/${id}?created=1`);
}

export async function updateEvent(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Unknown event." };
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await assertActiveMember(parsed.data.lead))) return { error: "Pick an active member as lead.", fieldErrors: { lead: "Not an active member" } };
    const res = await Event.updateOne({ _id: id }, { $set: parsed.data }); // slug stays the same so links keep working
    if (res.matchedCount === 0) return { error: "Event not found." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Event saved." };
}

export async function deleteEvent(id: string): Promise<FormState> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Unknown event." };
  try {
    await Task.deleteMany({ event: id });
    await Event.deleteOne({ _id: id });
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/admin/events?deleted=1");
}

/* ---------- tasks (admins and the event lead) ---------- */

async function requireBoardManager(eventId: string) {
  const me = await requireUser();
  const event = await getEventById(eventId);
  if (!event) return { me, event: null, allowed: false };
  return { me, event, allowed: canManageBoard(me, event) };
}

export async function createTask(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { me, event, allowed } = await requireBoardManager(eventId);
  if (!event) return { error: "Event not found." };
  if (!allowed) return { error: "Only admins and the event lead can add tasks." };
  const parsed = taskSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await assertActiveMember(parsed.data.assignee))) return { error: "Pick an active member.", fieldErrors: { assignee: "Not an active member" } };
    await Task.create({ ...parsed.data, event: eventId, createdBy: me.id });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Task added." };
}

async function loadTaskForManager(taskId: string) {
  if (!isValidObjectId(taskId)) return { error: "Unknown task." } as const;
  const me = await requireUser();
  const task = await Task.findById(taskId).lean();
  if (!task) return { error: "Task not found." } as const;
  const event = await getEventById(String(task.event));
  if (!event) return { error: "Event not found." } as const;
  return { me, task, event, manager: canManageBoard(me, event) } as const;
}

export async function updateTask(taskId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  try {
    const r = await loadTaskForManager(taskId);
    if ("error" in r) return { error: r.error };
    if (!r.manager) return { error: "Only admins and the event lead can edit tasks." };
    const parsed = taskSchema.safeParse(formObject(fd));
    if (!parsed.success) return fromZod(parsed.error);
    if (!(await assertActiveMember(parsed.data.assignee))) return { error: "Pick an active member.", fieldErrors: { assignee: "Not an active member" } };
    await Task.updateOne({ _id: taskId }, { $set: parsed.data });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Task saved." };
}

// The person a task is assigned to can move it between columns too.
export async function setTaskStatus(taskId: string, status: string): Promise<FormState> {
  const next = TASK_STATUSES.find((s) => s === status);
  if (!next) return { error: "Unknown status." };
  try {
    const r = await loadTaskForManager(taskId);
    if ("error" in r) return { error: r.error };
    const isAssignee = r.task.assignee && String(r.task.assignee) === r.me.id;
    if (!r.manager && !isAssignee) return { error: "Only the assignee, the event lead or an admin can move this task." };
    await Task.updateOne({ _id: taskId }, { $set: { status: next, completedAt: next === "done" ? new Date() : null } });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function deleteTask(taskId: string): Promise<FormState> {
  try {
    const r = await loadTaskForManager(taskId);
    if ("error" in r) return { error: r.error };
    if (!r.manager) return { error: "Only admins and the event lead can delete tasks." };
    await Task.deleteOne({ _id: taskId });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}
