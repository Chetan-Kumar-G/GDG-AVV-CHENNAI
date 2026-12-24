// Who is coming to what. One document per person per event, so nobody can sign up twice.
// The seat counter (goingCount) lives on the event and only changes inside a transaction,
// so two people clicking at once can't both take the last seat.
import { randomBytes } from "node:crypto";
import type { DocumentReference, Transaction } from "firebase-admin/firestore";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type RsvpRecord = {
  id: string;
  eventId: string;
  userId: string;
  status: "going" | "waitlist" | "held"; // held = a seat kept while they pay
  holdUntil?: Date | null;
  paid?: boolean;
  code: string; // in the ticket QR code
  certificateId: string; // address of their certificate, once they have attended
  createdAt: Date;
  checkedInAt: Date | null;
  rating: number | null;
  comment: string;
};

type EventSeats = { status?: string; capacity?: number | null; goingCount?: number; price?: number };

export const HOLD_MINUTES = 15;

const rsvps = () => db().collection("rsvps");
const rsvpRef = (eventId: string, userId: string) => rsvps().doc(`${eventId}_${userId}`);
const eventRef = (id: string) => db().collection("events").doc(id);
const secret = () => randomBytes(16).toString("base64url");
const hasRoom = (e: EventSeats, going: number) => !e.capacity || going < e.capacity;
const newTicket = (eventId: string, userId: string) => ({
  eventId, userId, code: secret(), certificateId: secret(),
  createdAt: new Date(), checkedInAt: null, rating: null, comment: "",
});

export async function getRsvp(eventId: string, userId: string) {
  return fromDoc<RsvpRecord>(await rsvpRef(eventId, userId).get());
}

export async function getRsvpById(id: string) {
  return fromDoc<RsvpRecord>(await rsvps().doc(id).get());
}

export const listEventRsvps = async (eventId: string) => fromDocs<RsvpRecord>((await rsvps().where("eventId", "==", eventId).get()).docs);
export const listUserRsvps = async (userId: string) => fromDocs<RsvpRecord>((await rsvps().where("userId", "==", userId).get()).docs);
export const listAllRsvps = async () => fromDocs<RsvpRecord>((await rsvps().get()).docs);

const findOne = async (field: "code" | "certificateId", value: string) =>
  fromDocs<RsvpRecord>((await rsvps().where(field, "==", value).limit(1).get()).docs)[0] ?? null;
export const findByCode = (code: string) => findOne("code", code);
export const findByCertificate = (id: string) => findOne("certificateId", id);

/** Takes a seat, or a waitlist place if full. Null if the event isn't open. Safe to repeat. */
export async function joinEvent(eventId: string, userId: string) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const existing = (await tx.get(rsvpRef(eventId, userId))).data() as RsvpRecord | undefined;
    if (!event || event.status !== "published" || event.price) return null; // paid events go through payment
    if (existing) return existing.status;

    const going = event.goingCount ?? 0;
    const status = hasRoom(event, going) ? ("going" as const) : ("waitlist" as const);
    tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), status });
    if (status === "going") tx.update(eventRef(eventId), { goingCount: going + 1 });
    return status;
  });
}

/**
 * Keeps a seat for someone about to pay. Unpaid holds that ran out are released here, when the
 * next person asks, so no timer is needed.
 */
export async function holdSeat(eventId: string, userId: string) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const mine = (await tx.get(rsvpRef(eventId, userId))).data();
    if (!event || event.status !== "published" || !event.price) return "closed" as const;
    if (mine && mine.status !== "held") return "have" as const;
    const held = await tx.get(rsvps().where("eventId", "==", eventId).where("status", "==", "held"));
    const expired = held.docs.filter((d) => d.data().userId !== userId && d.data().holdUntil.toMillis() < Date.now());
    let going = Math.max(0, (event.goingCount ?? 0) - expired.length);
    const holdUntil = new Date(Date.now() + HOLD_MINUTES * 60_000);
    let result: "held" | "full" = "held";

    expired.forEach((d) => tx.delete(d.ref));
    if (mine) tx.update(rsvpRef(eventId, userId), { holdUntil });
    else if (hasRoom(event, going)) {
      tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), status: "held", holdUntil });
      going += 1;
    } else result = "full";
    tx.update(eventRef(eventId), { goingCount: going });
    return result;
  });
}

/**
 * Money arrived: turns the hold into a seat. If the hold had already been released they still get
 * one, even over the limit, because they have paid.
 */
export async function grantPaidSeat(eventId: string, userId: string, paymentRef: DocumentReference, paymentId: string) {
  return db().runTransaction(async (tx) => {
    const payment = (await tx.get(paymentRef)).data();
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const mine = (await tx.get(rsvpRef(eventId, userId))).data();
    if (!payment) return false;
    if (payment.status !== "created") return true; // already handled

    tx.update(paymentRef, { status: "paid", paymentId, paidAt: new Date() });
    if (!event) return true; // event gone: the payment record is there for the refund
    if (mine) {
      tx.update(rsvpRef(eventId, userId), { status: "going", paid: true, holdUntil: null });
      if (mine.status === "waitlist") tx.update(eventRef(eventId), { goingCount: (event.goingCount ?? 0) + 1 });
    } else {
      tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), status: "going", paid: true });
      tx.update(eventRef(eventId), { goingCount: (event.goingCount ?? 0) + 1 });
    }
    return true;
  });
}

// Waitlisted people, first come first served. Reads only: callers write afterwards.
async function waiting(tx: Transaction, eventId: string) {
  const found = await tx.get(rsvps().where("eventId", "==", eventId).where("status", "==", "waitlist"));
  return found.docs.sort((a, b) => a.data().createdAt.toMillis() - b.data().createdAt.toMillis());
}

/**
 * Gives up a place and hands the seat to the next person waiting. Someone who has already attended
 * stays on record unless `force` is set (used when their account is deleted).
 */
export async function cancelRsvp(eventId: string, userId: string, { force = false } = {}) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const mine = (await tx.get(rsvpRef(eventId, userId))).data();
    // Paid places are only given up through a refund.
    if (!mine || ((mine.checkedInAt || mine.paid) && !force)) return false;
    const counted = mine.status !== "waitlist"; // going or held
    const queue = counted && event && !event.price ? await waiting(tx, eventId) : [];

    tx.delete(rsvpRef(eventId, userId));
    if (counted && event) {
      let going = Math.max(0, (event.goingCount ?? 0) - 1);
      // Nobody is promoted into an event that has already happened for this person.
      const next = !mine.checkedInAt && hasRoom(event, going) ? queue[0] : undefined;
      if (next) {
        tx.update(next.ref, { status: "going" });
        going += 1;
      }
      tx.update(eventRef(eventId), { goingCount: going });
    }
    return true;
  });
}

/** After the seat limit goes up, moves people off the waitlist. */
export async function fillFromWaitlist(eventId: string) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    if (!event || event.price) return 0; // nobody gets a paid seat for free
    const queue = await waiting(tx, eventId);
    const going = event.goingCount ?? 0;
    const free = event.capacity ? Math.max(0, event.capacity - going) : queue.length;
    const promoted = queue.slice(0, Math.min(free, 400));
    promoted.forEach((d) => tx.update(d.ref, { status: "going" }));
    if (promoted.length) tx.update(eventRef(eventId), { goingCount: going + promoted.length });
    return promoted.length;
  });
}

/** Marks someone as present. A waitlisted walk-in counts as going. "already" if scanned twice. */
export async function checkIn(id: string) {
  return db().runTransaction(async (tx) => {
    const ref = rsvps().doc(id);
    const r = (await tx.get(ref)).data();
    if (!r) return "missing" as const;
    if (r.checkedInAt) return "already" as const;
    if (r.status === "held") return "unpaid" as const;
    const event = (await tx.get(eventRef(r.eventId))).data() as EventSeats | undefined;
    if (!event) return "missing" as const;
    tx.update(ref, { checkedInAt: new Date(), status: "going" });
    if (r.status === "waitlist") tx.update(eventRef(r.eventId), { goingCount: (event.goingCount ?? 0) + 1 });
    return "done" as const;
  });
}

/** Only people who were there can rate an event. */
export async function saveFeedback(eventId: string, userId: string, rating: number, comment: string) {
  const ref = rsvpRef(eventId, userId);
  if (!(await ref.get()).data()?.checkedInAt) return false;
  await ref.update({ rating, comment });
  return true;
}

/** When an account is deleted, their places and feedback go with it. */
export async function removeUserRsvps(userId: string) {
  for (const r of await listUserRsvps(userId)) await cancelRsvp(r.eventId, userId, { force: true });
}
