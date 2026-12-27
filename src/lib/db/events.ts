import { randomBytes } from "node:crypto";
import type { EventKind, EventStatus } from "../events.ts";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type EventRecord = {
  id: string;
  title: string;
  slug: string;
  kind: EventKind;
  status: EventStatus; // draft = only the team sees it
  summary: string;
  description: string;
  venue: string;
  startsAt: Date;
  endsAt: Date | null;
  posterUrl: string;
  registrationUrl: string;
  lead: string | null; // user id; can run the task board
  createdBy: string | null;
  // Added later, so older events may not have them.
  capacity?: number | null; // seats; empty = no limit
  price?: number; // rupees; 0 or missing = free
  memberPrice?: number; // rupees, for club members; 0 or missing = same as everyone
  teamSize?: number; // 2 or more = people sign up in teams
  dayPlan?: string; // what day scholars need to do, a key of DAY_PLANS. Missing on older events.
  busArrives?: string; // "HH:MM"
  busLeaves?: string;
  schedule?: string; // one item a line, see parseSchedule
  speakers?: string; // one a line, see parseSpeakers
  audience?: string;
  takeaways?: string; // one a line
  prerequisites?: string; // one a line
  snacksOn?: boolean; // the creator switched snack sales on
  room?: string;
  floor?: string;
  coordinatorIds?: string[]; // on the ground: hand out snacks, answer help requests
  helpOn?: boolean; // teams can ask for a mentor
  drawn?: Record<string, number>; // snacks taken from the club's stock and not returned
  snackMenu?: string; // "Samosa:20, Tea:10", see parseMenu
  questions?: string[]; // asked at sign-up
  videoUrls?: string[]; // YouTube links shown as players
  rules?: string; // this event's own rules, one a line, on top of the standard ones
  goingCount?: number;
  venueType?: string; // a key from lib/venues
  signupOpensAt?: Date | null; // empty = open as soon as published
  reservedSeats?: string[]; // blocked by organisers
  teamSeats?: Record<string, string>; // seat -> team id, kept for teammates
  premiumRows?: number; // front rows that cost premiumExtra more
  premiumExtra?: number;
  seatRows?: number; // set only when people choose their seat
  seatsPerRow?: number;
  seatMap?: Record<string, string>; // seat -> user id. Never send the ids to the browser.
  recap?: string;
  slidesUrl?: string;
  recordingUrl?: string;
  photoUrls?: string[];
  resultsAt?: Date | null; // results stay hidden until then
  results?: string;
  resultsNotifiedAt?: Date | null;
  announcedAt?: Date | null;
  remindedAt?: Date | null;
};

const events = () => db().collection("events");
const slugLock = (slug: string) => db().collection("eventSlugs").doc(slug);
export const eventVector = (id: string) => db().collection("eventVectors").doc(id);

export async function getEvent(id: string) {
  return fromDoc<EventRecord>(await events().doc(id).get());
}

export async function findEventBySlug(slug: string) {
  return fromDocs<EventRecord>((await events().where("slug", "==", slug).limit(1).get()).docs)[0] ?? null;
}

/** All events, or only those with one of the given statuses. Unsorted. */
export async function listEvents(statuses?: EventStatus[]) {
  const query = statuses ? events().where("status", "in", statuses) : events();
  return fromDocs<EventRecord>((await query.get()).docs);
}

export async function createEvent(data: Omit<EventRecord, "id" | "slug">, baseSlug: string) {
  const ref = events().doc();
  await db().runTransaction(async (tx) => {
    const taken = (await tx.get(slugLock(baseSlug))).exists;
    const slug = taken ? `${baseSlug}-${randomBytes(3).toString("hex")}` : baseSlug;
    tx.create(slugLock(slug), { eventId: ref.id });
    tx.create(ref, { ...data, slug, createdAt: new Date() });
  });
  return ref.id;
}

/** Marks a notice as sent. Returns false if it already was, so it only goes out once. */
export async function claimNotice(id: string, field: "announcedAt" | "remindedAt" | "resultsNotifiedAt") {
  const ref = events().doc(id);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()![field]) return false;
    tx.update(ref, { [field]: new Date() });
    return true;
  });
}

/** Returns false if the event doesn't exist. The slug never changes, so links keep working. */
export async function updateEvent(id: string, data: Partial<Omit<EventRecord, "id" | "slug">>) {
  const ref = events().doc(id);
  if (!(await ref.get()).exists) return false;
  await ref.update(data);
  if (data.status === "draft") await eventVector(id).delete(); // drafts aren't searchable
  return true;
}

export async function deleteEvent(id: string) {
  const event = await getEvent(id);
  if (!event) return;
  const tasks = [
    ...(await db().collection("tasks").where("eventId", "==", id).get()).docs,
    ...(await db().collection("rsvps").where("eventId", "==", id).get()).docs,
    ...(await db().collection("teams").where("eventId", "==", id).get()).docs,
    ...(await db().collection("signupWatchers").where("eventId", "==", id).get()).docs,
    ...(await db().collection("eventWall").where("eventId", "==", id).get()).docs,
    ...(await db().collection("submissions").where("eventId", "==", id).get()).docs,
    ...(await db().collection("scores").where("eventId", "==", id).get()).docs,
    ...(await db().collection("eventNews").where("eventId", "==", id).get()).docs,
    ...(await db().collection("eventHelp").where("eventId", "==", id).get()).docs,
    ...(await db().collection("lostFound").where("eventId", "==", id).get()).docs,
    ...(await db().collection("eventExpenses").where("eventId", "==", id).get()).docs,
  ];
  // A batch holds at most 500 writes.
  for (let i = 0; i < tasks.length; i += 450) {
    const batch = db().batch();
    tasks.slice(i, i + 450).forEach((t) => batch.delete(t.ref));
    await batch.commit();
  }
  const batch = db().batch();
  batch.delete(events().doc(id));
  batch.delete(slugLock(event.slug));
  batch.delete(eventVector(id));
  batch.delete(db().collection("eventExtras").doc(id));
  batch.delete(db().collection("eventAccess").doc(id));
  await batch.commit();
}

export const listCoordinating = async (userId: string) => fromDocs<EventRecord>((await events().where("coordinatorIds", "array-contains", userId).get()).docs);
