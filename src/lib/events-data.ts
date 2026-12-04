import "server-only";
import { Types } from "mongoose";
import { isObjectId } from "@/lib/db/ids";
import { connectDB } from "@/lib/db/mongoose";
import { Event } from "@/lib/db/event.model";
import { Task } from "@/lib/db/task.model";
import { User } from "@/lib/db/user.model";
import type { Member } from "@/lib/members";
import { splitByTime } from "@/lib/events";
import type { ClubEvent, EventKind, EventStatus, Person, Task as TaskDTO, TaskStatus, TaskWithEvent } from "@/lib/events";

// All event and task reads go through here.

type PersonDoc = { _id: Types.ObjectId; name: string; avatarUrl?: string | null; status?: string | null } | null;

function toPerson(p: unknown): Person | null {
  const d = p as PersonDoc;
  if (!d || typeof d !== "object" || !("name" in d)) return null; // not populated or deleted user
  return { id: String(d._id), name: d.name, avatarUrl: d.avatarUrl ?? "", removed: d.status === "removed" };
}

const PERSON_FIELDS = "name avatarUrl status";

// Lean documents as they come back from MongoDB. Refs are ids, or documents when populated.
type EventLean = {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  kind?: string | null;
  status?: string | null;
  summary?: string | null;
  description?: string | null;
  venue?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  posterUrl?: string | null;
  registrationUrl?: string | null;
  lead?: unknown;
};

type TaskLean = {
  _id: Types.ObjectId;
  event: unknown;
  title: string;
  notes?: string | null;
  status?: string | null;
  dueAt?: Date | null;
  assignee?: unknown;
  completedAt?: Date | null;
};

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);

function toEvent(d: EventLean): ClubEvent {
  return {
    id: String(d._id),
    title: d.title,
    slug: d.slug,
    kind: (d.kind ?? "Other") as EventKind,
    status: (d.status ?? "draft") as EventStatus,
    summary: d.summary ?? "",
    description: d.description ?? "",
    venue: d.venue ?? "",
    startsAt: iso(d.startsAt)!,
    endsAt: iso(d.endsAt),
    posterUrl: d.posterUrl ?? "",
    registrationUrl: d.registrationUrl ?? "",
    lead: toPerson(d.lead),
  };
}

function toTask(d: TaskLean): TaskDTO {
  const event = d.event as { _id?: Types.ObjectId } | Types.ObjectId;
  return {
    id: String(d._id),
    eventId: String("_id" in event && event._id ? event._id : event),
    title: d.title,
    notes: d.notes ?? "",
    status: (d.status ?? "todo") as TaskStatus,
    dueAt: iso(d.dueAt),
    assignee: toPerson(d.assignee),
    completedAt: iso(d.completedAt),
  };
}

export function canManageBoard(user: Member, event: Pick<ClubEvent, "lead">) {
  return user.role === "admin" || event.lead?.id === user.id;
}

/* ---------- public ---------- */

export async function listPublicEvents() {
  await connectDB();
  const docs = await Event.find({ status: { $in: ["published", "cancelled"] } })
    .sort({ startsAt: 1 })
    .limit(200)
    .lean();
  return splitByTime(docs.map(toEvent));
}

export async function getPublicEvent(slug: string) {
  await connectDB();
  const d = await Event.findOne({ slug, status: { $in: ["published", "cancelled"] } }).lean();
  return d ? toEvent(d) : null;
}

/* ---------- team only (callers must check the session first) ---------- */

export async function listAllEvents() {
  await connectDB();
  const docs = await Event.find().sort({ startsAt: -1 }).limit(300).populate("lead", PERSON_FIELDS).lean();
  return docs.map(toEvent);
}

export async function getEventById(id: string) {
  if (!isObjectId(id)) return null;
  await connectDB();
  const d = await Event.findById(id).populate("lead", PERSON_FIELDS).lean();
  return d ? toEvent(d) : null;
}

export async function getEventBySlug(slug: string) {
  await connectDB();
  const d = await Event.findOne({ slug }).populate("lead", PERSON_FIELDS).lean();
  return d ? toEvent(d) : null;
}

export async function getEventTasks(eventId: string) {
  await connectDB();
  const docs = await Task.find({ event: eventId })
    .sort({ dueAt: 1, createdAt: 1 })
    .populate("assignee", PERSON_FIELDS)
    .lean();
  // Soonest due first; tasks without a due date go last.
  return docs.map(toTask).sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"));
}

export async function getTaskCounts(eventIds: string[]) {
  await connectDB();
  const rows = await Task.aggregate<{ _id: { event: Types.ObjectId; status: TaskStatus }; n: number }>([
    { $match: { event: { $in: eventIds.filter(isObjectId).map((id) => new Types.ObjectId(id)) } } },
    { $group: { _id: { event: "$event", status: "$status" }, n: { $sum: 1 } } },
  ]);
  const out: Record<string, { total: number; done: number }> = {};
  for (const r of rows) {
    const k = String(r._id.event);
    out[k] ??= { total: 0, done: 0 };
    out[k].total += r.n;
    if (r._id.status === "done") out[k].done += r.n;
  }
  return out;
}

export async function getMyOpenTasks(userId: string): Promise<TaskWithEvent[]> {
  await connectDB();
  const docs = await Task.find({ assignee: userId, status: { $ne: "done" } })
    .populate("event", "title slug")
    .populate("assignee", PERSON_FIELDS)
    .lean();
  const out: TaskWithEvent[] = [];
  for (const d of docs) {
    const event = d.event as unknown as { title?: string; slug?: string } | null;
    if (!event?.slug) continue; // event was deleted
    out.push({ ...toTask(d), event: { title: event.title ?? "", slug: event.slug } });
  }
  return out.sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"));
}

export async function listUpcomingForTeam(limit = 6) {
  await connectDB();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const docs = await Event.find({ status: { $ne: "cancelled" }, startsAt: { $gte: since } })
    .sort({ startsAt: 1 })
    .limit(limit)
    .populate("lead", PERSON_FIELDS)
    .lean();
  return docs.map(toEvent);
}

export async function listActiveMembers(): Promise<Person[]> {
  await connectDB();
  const docs = await User.find({ status: "active" }).select(PERSON_FIELDS).sort({ name: 1 }).lean();
  return docs.map((d) => toPerson(d)!);
}
