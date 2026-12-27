import "server-only";
import { resultsOut } from "@/lib/countdown";
import { isId } from "@/lib/db/ids";
import { findEventBySlug, getEvent, listEvents, type EventRecord } from "@/lib/db/events";
import { listAssignedTasks, listEventTasks, listTasksForEvents, type TaskRecord } from "@/lib/db/tasks";
import { getUsersByIds, listByRole, type UserRecord } from "@/lib/db/users";
import type { Member } from "@/lib/members";
import { splitByTime } from "@/lib/events";
import { teamHeld } from "@/lib/venues";
import type { ClubEvent, Person, Task as TaskDTO, TaskWithEvent } from "@/lib/events";

// All event and task reads go through here. Lists are sorted in code, so Firestore needs no
// composite indexes, which is plenty for a club's worth of data.

const iso = (d?: Date | null) => (d ? d.toISOString() : null);

const toPerson = (u: UserRecord | undefined): Person | null =>
  u ? { id: u.id, name: u.name, avatarUrl: u.avatarUrl, removed: u.status === "removed" } : null;

function toEvent(d: EventRecord, people?: Map<string, UserRecord>): ClubEvent {
  const held = Object.keys(d.price ? {} : teamHeld(d.teamSeats, d.startsAt.getTime()));
  return {
    id: d.id,
    title: d.title,
    slug: d.slug,
    kind: d.kind,
    status: d.status,
    summary: d.summary,
    description: d.description,
    venue: d.venue,
    startsAt: d.startsAt.toISOString(),
    endsAt: iso(d.endsAt),
    posterUrl: d.posterUrl,
    registrationUrl: d.registrationUrl,
    lead: d.lead ? toPerson(people?.get(d.lead)) : null,
    capacity: d.capacity ?? null,
    price: d.price ?? 0,
    memberPrice: d.memberPrice ?? 0,
    teamSize: d.teamSize ?? 0,
    dayPlan: d.dayPlan ?? "",
    busArrives: d.busArrives ?? "",
    busLeaves: d.busLeaves ?? "",
    schedule: d.schedule ?? "",
    speakers: d.speakers ?? "",
    audience: d.audience ?? "",
    takeaways: d.takeaways ?? "",
    prerequisites: d.prerequisites ?? "",
    snacksOn: d.snacksOn ?? false,
    snackMenu: d.snackMenu ?? "",
    helpOn: d.helpOn ?? false,
    room: d.room ?? "",
    floor: d.floor ?? "",
    coordinatorIds: d.coordinatorIds ?? [],
    questions: d.questions ?? [],
    rules: d.rules ?? "",
    videoUrls: d.videoUrls ?? [],
    going: d.goingCount ?? 0,
    venueType: d.venueType ?? "",
    seatRows: d.seatRows ?? 0,
    seatsPerRow: d.seatsPerRow ?? 0,
    takenSeats: [...Object.keys(d.seatMap ?? {}), ...(d.reservedSeats ?? []), ...held],
    signupOpensAt: iso(d.signupOpensAt),
    reservedSeats: d.reservedSeats ?? [],
    held: held.length,
    premiumRows: d.premiumRows ?? 0,
    premiumExtra: d.premiumExtra ?? 0,
    recap: d.recap ?? "",
    resultsAt: iso(d.resultsAt),
    results: resultsOut(d.resultsAt) ? (d.results ?? "") : "",
    resultsNotified: Boolean(d.resultsNotifiedAt),
    slidesUrl: d.slidesUrl ?? "",
    recordingUrl: d.recordingUrl ?? "",
    photoUrls: d.photoUrls ?? [],
  };
}

function toTask(d: TaskRecord, people: Map<string, UserRecord>): TaskDTO {
  return {
    id: d.id,
    eventId: d.eventId,
    title: d.title,
    notes: d.notes,
    status: d.status,
    dueAt: iso(d.dueAt),
    assignee: d.assignee ? toPerson(people.get(d.assignee)) : null,
    completedAt: iso(d.completedAt),
  };
}

async function withLeads(docs: EventRecord[]) {
  const people = await getUsersByIds(docs.flatMap((d) => d.lead ?? []));
  return docs.map((d) => toEvent(d, people));
}

// Soonest due first; tasks without a due date go last.
const byDue = (a: TaskDTO, b: TaskDTO) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");

export function canManageBoard(user: Member, event: Pick<ClubEvent, "lead">) {
  return user.role === "admin" || event.lead?.id === user.id;
}

/* ---------- public ---------- */

export async function listPublicEvents() {
  const docs = await listEvents(["published", "cancelled"]);
  docs.sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return splitByTime(docs.slice(0, 200).map((d) => toEvent(d))); // if there are ever more, keep the newest
}

export async function getPublicEvent(slug: string) {
  const d = await findEventBySlug(slug);
  return d && d.status !== "draft" ? toEvent(d) : null;
}

/* ---------- team only (callers must check the session first) ---------- */

export async function listAllEvents() {
  const docs = await listEvents();
  docs.sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return withLeads(docs.slice(0, 300));
}

export async function getEventById(id: string) {
  if (!isId(id)) return null;
  const d = await getEvent(id);
  return d ? (await withLeads([d]))[0] : null;
}

export async function getEventBySlug(slug: string) {
  const d = await findEventBySlug(slug);
  return d ? (await withLeads([d]))[0] : null;
}

export async function getEventTasks(eventId: string) {
  const docs = (await listEventTasks(eventId)).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const people = await getUsersByIds(docs.flatMap((t) => t.assignee ?? []));
  return docs.map((t) => toTask(t, people)).sort(byDue);
}

export async function getTaskCounts(eventIds: string[]) {
  const out: Record<string, { total: number; done: number }> = {};
  for (const t of await listTasksForEvents(eventIds.filter(isId))) {
    out[t.eventId] ??= { total: 0, done: 0 };
    out[t.eventId].total += 1;
    if (t.status === "done") out[t.eventId].done += 1;
  }
  return out;
}

export async function getMyOpenTasks(userId: string): Promise<TaskWithEvent[]> {
  const docs = (await listAssignedTasks(userId)).filter((t) => t.status !== "done");
  const [people, events] = await Promise.all([getUsersByIds([userId]), Promise.all([...new Set(docs.map((t) => t.eventId))].map(getEvent))]);
  const byId = new Map(events.flatMap((e) => (e ? [[e.id, e] as const] : [])));
  return docs
    .flatMap((d) => {
      const event = byId.get(d.eventId);
      return event ? [{ ...toTask(d, people), event: { title: event.title, slug: event.slug } }] : [];
    })
    .sort(byDue);
}

export async function listUpcomingForTeam(limit = 6) {
  const since = Date.now() - 24 * 60 * 60 * 1000;
  const docs = (await listEvents())
    .filter((e) => e.status !== "cancelled" && e.startsAt.getTime() >= since)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return withLeads(docs.slice(0, limit));
}

export async function listActiveMembers(): Promise<Person[]> {
  return (await listByRole("member", "admin"))
    .filter((u) => u.status === "active")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((u) => toPerson(u)!);
}
