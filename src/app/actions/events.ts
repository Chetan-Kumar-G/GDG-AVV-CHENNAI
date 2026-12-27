"use server";

import { redirect } from "next/navigation";
import { reload as refresh } from "@/lib/acting";
import { isId } from "@/lib/db/ids";
import { logAction } from "@/lib/db/audit";
import { z } from "zod";
import * as eventsDb from "@/lib/db/events";
import * as tasksDb from "@/lib/db/tasks";
import { EVENT_KINDS, EVENT_STATUSES, TASK_STATUSES } from "@/lib/events";
import { getUser } from "@/lib/db/users";
import { requireAdmin, requireMember } from "@/lib/auth/dal";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { indexEvent, rebuildIndex } from "@/lib/ai/event-index";
import { isAiConfigured } from "@/lib/ai/gemini";
import { linesOf, parseSpeakers } from "@/lib/brand";
import { DAY_PLAN_KEYS, isTime } from "@/lib/dayplan";
import { parseMenu } from "@/lib/snacks";
import { returnLeftovers } from "@/lib/db/snack-stock";
import { saveWifi } from "@/lib/db/access";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { parseDateInput, parseDateTimeInput } from "@/lib/time";
import { announceEvent } from "@/lib/notify";
import { addPhoto, prunePhotos } from "@/lib/db/photos";
import { sniffImage } from "@/lib/image";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_QUESTIONS } from "@/lib/registration";
import { after } from "next/server";
import { mailPromoted } from "@/lib/ticket-mail";
import { sendSignupAlerts } from "@/lib/signup-alerts";
import { youtubeEmbed } from "@/lib/embeds";
import { hasPayments } from "@/lib/db/payments";
import { fillFromWaitlist } from "@/lib/db/rsvps";
import { isSeat, MAX_PER_ROW, MAX_ROWS, parseSeatList, seatPlan, VENUES } from "@/lib/venues";
import { isCalendarSyncConfigured, removeFromCalendar, syncAllEvents, syncEvent } from "@/lib/google-calendar";

/* ---------- validation ---------- */

const optionalId = z
  .string()
  .trim()
  .refine((v) => v === "" || isId(v), "Unknown member")
  .transform((v) => v || null);

const REQUIRED = [
  ["summary", "Add a one-line summary"],
  ["description", "Describe the event"],
  ["venue", "Say where it is"],
  ["schedule", "Add at least one agenda item"],
  ["speakers", "Add at least one speaker or host"],
  ["audience", "Say who it's for"],
  ["takeaways", "Say what people will learn"],
  ["prerequisites", "Say what to bring, or write: Nothing"],
] as const;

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
    signupOpensAt: z
      .string()
      .default("")
      .transform((v, ctx) => {
        if (!v) return null;
        const d = parseDateTimeInput(v);
        if (!d) ctx.addIssue({ code: "custom", message: "Invalid date and time" });
        return d;
      }),
    dayPlan: z.enum(DAY_PLAN_KEYS, "Choose what day scholars need to do"),
    busArrives: z.string().default("").refine((v) => v === "" || isTime(v), "Invalid time"),
    busLeaves: z.string().default("").refine((v) => v === "" || isTime(v), "Invalid time"),
    schedule: z.string().trim().max(3000, "Keep the schedule under 3000 characters").default(""),
    speakers: z
      .string()
      .trim()
      .max(3000, "Keep it under 3000 characters")
      .default("")
      .refine((v) => parseSpeakers(v).length === linesOf(v).length, "Each line needs at least: Name | Role, organisation | Talk title"),
    audience: z.string().trim().max(300, "Keep it under 300 characters").default(""),
    takeaways: z.string().trim().max(1000, "Keep it under 1000 characters").default(""),
    prerequisites: z.string().trim().max(1000, "Keep it under 1000 characters").default(""),
    snacksOn: z.string().optional().transform((v) => v === "on"),
    helpOn: z.string().optional().transform((v) => v === "on"),
    snackMenu: z.string().trim().max(500).default("").refine((v) => parseMenu(v) !== "bad", "Write them like Samosa:20, Tea:10"),
    venue: z.string().trim().max(120),
    room: z.string().trim().max(40).default(""),
    floor: z.string().trim().max(40).default(""),
    wifiName: z.string().trim().max(60).default(""),
    wifiPassword: z.string().trim().max(63).default(""),
    venueType: z.enum(["", ...VENUES.map((v) => v.key)]),
    seatChoice: z.string().optional(),
    seatRows: z.coerce.number().int().min(0).max(MAX_ROWS, `Up to ${MAX_ROWS} rows`),
    seatsPerRow: z.coerce.number().int().min(0).max(MAX_PER_ROW, `Up to ${MAX_PER_ROW} in a row`),
    reservedSeats: z.string().max(1000).default(""),
    premiumRows: z.coerce.number().int().min(0).max(MAX_ROWS),
    premiumExtra: z.coerce.number("Whole rupees").int("Whole rupees").min(0).max(50000, "Up to 50000"),
    summary: z.string().trim().max(200, "Keep it under 200 characters"),
    description: z.string().trim().max(5000),
    posterUrl: optionalUrl,
    registrationUrl: optionalUrl,
    lead: optionalId,
    capacity: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{1,5}$/.test(v) && Number(v) > 0), "Enter a number, or leave empty")
      .transform((v) => (v ? Number(v) : null)),
    price: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{1,5}$/.test(v) && Number(v) <= 50000), "Whole rupees, up to 50000")
      .transform((v) => Number(v || 0)),
    memberPrice: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{1,5}$/.test(v) && Number(v) <= 50000), "Whole rupees, up to 50000")
      .transform((v) => Number(v || 0)),
    teamSize: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{1,2}$/.test(v) && Number(v) <= 20), "A number up to 20, or leave empty")
      .transform((v) => (Number(v) > 1 ? Number(v) : 0)),
    questions: z
      .string()
      .max(1000)
      .transform((v) => v.split("\n").map((q) => q.trim()).filter(Boolean))
      .refine((v) => v.length <= MAX_QUESTIONS && v.every((q) => q.length <= 120), `Up to ${MAX_QUESTIONS} questions, one per line, each under 120 characters`),
    rules: z.string().trim().max(2000, "Keep the rules under 2000 characters").default(""),
    videoUrls: z
      .string()
      .max(2000)
      .default("")
      .transform((v) => v.split(/\s+/).filter(Boolean))
      .refine((v) => v.length <= 4 && v.every((u) => youtubeEmbed(u)), "Up to 4 YouTube video or playlist links, one a line"),
    recap: z.string().trim().max(3000),
    resultsAt: z
      .string()
      .default("")
      .transform((v, ctx) => {
        if (!v) return null;
        const d = parseDateTimeInput(v);
        if (!d) ctx.addIssue({ code: "custom", message: "Invalid date and time" });
        return d;
      }),
    results: z.string().trim().max(3000).default(""),
    slidesUrl: optionalUrl,
    recordingUrl: optionalUrl,
    photoUrls: z
      .string()
      .max(8000)
      .transform((v) => v.split(/\s+/).filter(Boolean))
      .refine((v) => v.length <= 12 && v.every((u) => /^(https:\/\/\S+|\/api\/photo\/[A-Za-z0-9]{20})$/i.test(u)), "Up to 12 photos: uploaded ones, or links starting with https://"),
  })
  // Everything the event page, posters and slides are built from. A cancelled event needs none of it.
  .superRefine((v, ctx) => {
    if (v.status === "cancelled") return;
    for (const [field, message] of REQUIRED) {
      if (!v[field]) ctx.addIssue({ code: "custom", path: [field], message });
    }
  })
  .refine((e) => !e.snacksOn || e.snackMenu, { path: ["snackMenu"], message: "List at least one snack, or untick the box" })
  .refine((v) => !v.endsAt || !v.startsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "Must be after the start" })
  .refine((v) => !v.results || v.resultsAt, { path: ["resultsAt"], message: "Say when to reveal the results" })
  .refine((v) => !v.signupOpensAt || !v.startsAt || v.signupOpensAt < v.startsAt, { path: ["signupOpensAt"], message: "Must be before the event starts" });

/** Without seat choice the sizes are cleared; with it, there can't be more places than seats. */
function withSeats({ seatChoice, reservedSeats, ...data }: Omit<z.infer<typeof eventSchema>, "wifiName" | "wifiPassword">) {
  const venue = VENUES.find((v) => v.key === data.venueType);
  const none = { ...data, seatRows: 0, seatsPerRow: 0, reservedSeats: [] as string[], premiumRows: 0, premiumExtra: 0 };
  if (!seatChoice || !venue || venue.layout === "none") return { data: none };
  const seatRows = data.seatRows || venue.rows;
  const seatsPerRow = data.seatsPerRow || venue.perRow;
  const reserved = parseSeatList(reservedSeats, seatPlan({ ...data, seatRows, seatsPerRow })!);
  if (!reserved) return { error: "Reserved seats must be seats in this room, like A1, A2 or C1-C6." };
  const places = seatRows * seatsPerRow - reserved.length;
  if (places < 1) return { error: "Leave at least one seat free." };
  const premium = data.price > 0 && data.premiumExtra > 0 ? Math.min(data.premiumRows, seatRows) : 0;
  return {
    data: {
      ...data, seatRows, seatsPerRow, reservedSeats: reserved, premiumRows: premium, premiumExtra: premium ? data.premiumExtra : 0,
      capacity: Math.min(data.capacity ?? Infinity, places),
    },
  };
}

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
  const user = await getUser(id);
  return user?.status === "active" && user.role !== "guest";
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

// The search index and Google Calendar are extras: saving an event must work even if they're down.
const logAs = (label: string) => (err: unknown) => console.error(label, err);
const publish = (id: string) =>
  Promise.all([
    indexEvent(id).catch(logAs("[search]")),
    syncEvent(id).catch(logAs("[calendar]")),
    announceEvent(id).catch(logAs("[announce]")),
  ]);

// Run once after setup, or to repair a search index or calendar that has fallen behind.
export async function rebuildSearchIndex(): Promise<FormState> {
  await requireAdmin();
  if (!isAiConfigured() && !isCalendarSyncConfigured()) return { error: "Set up Gemini or Google Calendar first (see the README)." };
  const done: string[] = [];
  try {
    if (isAiConfigured()) done.push(`indexed ${(await rebuildIndex()).count} event(s) for search`);
    if (isCalendarSyncConfigured()) done.push(`copied ${await syncAllEvents()} event(s) to Google Calendar`);
  } catch (err) {
    return dbErrorState(err);
  }
  return { ok: `Done: ${done.join(", ")}.` };
}

/* ---------- events (admins) ---------- */

export async function createEvent(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  let id: string;
  try {
    if (!(await assertActiveMember(parsed.data.lead))) return { error: "Pick an active member as lead.", fieldErrors: { lead: "Not an active member" } };
    const { wifiName, wifiPassword, ...fields } = parsed.data;
    const seats = withSeats(fields);
    if (!seats.data) return { error: seats.error, fieldErrors: { reservedSeats: seats.error } };
    id = await eventsDb.createEvent({ ...seats.data, createdBy: me.id }, slugify(parsed.data.title));
    await saveWifi(id, wifiName, wifiPassword);
    await publish(id);
    await logAction(me, `Created event ${parsed.data.title} (${parsed.data.status})`);
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(`/admin/events/${id}?created=1`);
}

export async function updateEvent(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown event." };
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await assertActiveMember(parsed.data.lead))) return { error: "Pick an active member as lead.", fieldErrors: { lead: "Not an active member" } };
    const { wifiName, wifiPassword, ...fields } = parsed.data;
    const { data, error } = withSeats(fields);
    if (!data) return { error, fieldErrors: { reservedSeats: error } };
    const current = await eventsDb.getEvent(id);
    const taken = [...Object.keys(current?.seatMap ?? {}), ...Object.keys(current?.teamSeats ?? {})];
    const clash = data.reservedSeats.filter((s) => taken.includes(s));
    if (clash.length) return { error: `People already have ${clash.join(", ")}. Reserve other seats.` };
    if (taken.some((s) => !isSeat(s, seatPlan(data)))) {
      return { error: "People have already chosen seats that this change would remove. Keep the seats at least as big." };
    }
    if (!(await eventsDb.updateEvent(id, data))) return { error: "Event not found." };
    await saveWifi(id, wifiName, wifiPassword);
    await prunePhotos(id, parsed.data.photoUrls);
    await fillFromWaitlist(id);
    after(() => mailPromoted(id));
    // Opening sign-up early tells the people waiting straight away.
    after(() => sendSignupAlerts().catch(logAs("[signup alerts]")));
    await publish(id);
    await logAction(me, `Edited event ${parsed.data.title} (${parsed.data.status})`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Event saved." };
}

export async function deleteEvent(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown event." };
  try {
    if (await hasPayments(id)) return { error: "People have paid for this event. Set it to Cancelled and refund them instead." };
    const title = (await getEventById(id))?.title ?? id;
    await returnLeftovers(id);
    await eventsDb.deleteEvent(id);
    await prunePhotos(id, []);
    await logAction(me, `Deleted event ${title}`);
    await removeFromCalendar(id).catch(logAs("[calendar]"));
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/admin/events?deleted=1");
}

/* ---------- tasks (admins and the event lead) ---------- */

async function requireBoardManager(eventId: string) {
  const me = await requireMember();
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
    await tasksDb.createTask({ ...parsed.data, eventId, createdBy: me.id });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Task added." };
}

async function loadTaskForManager(taskId: string) {
  if (!isId(taskId)) return { error: "Unknown task." } as const;
  const me = await requireMember();
  const task = await tasksDb.getTask(taskId);
  if (!task) return { error: "Task not found." } as const;
  const event = await getEventById(task.eventId);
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
    await tasksDb.updateTask(taskId, parsed.data);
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
    const isAssignee = r.task.assignee === r.me.id;
    if (!r.manager && !isAssignee) return { error: "Only the assignee, the event lead or an admin can move this task." };
    await tasksDb.updateTask(taskId, { status: next, completedAt: next === "done" ? new Date() : null });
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
    await tasksDb.deleteTask(taskId);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function uploadEventPhoto(eventId: string, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const file = fd.get("photo");
  if (!isId(eventId) || !(file instanceof File) || file.size === 0 || file.size > 800 * 1024) return { error: "Pick a smaller image." };
  const data = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(data);
  if (!type) return { error: "Only JPG, PNG or WebP images." };
  try {
    const event = await eventsDb.getEvent(eventId);
    if (!event) return { error: "That event no longer exists." };
    const current = event.photoUrls ?? [];
    if (current.length >= 12) return { error: "An event holds up to 12 photos. Remove one first." };
    if (!(await rateLimit("event-photo", me.id, 60, 60 * 60))) return { error: "Too many uploads. Try again later." };
    const url = await addPhoto(eventId, type, data);
    await eventsDb.updateEvent(eventId, { photoUrls: [...current, url] });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Photo added." };
}
