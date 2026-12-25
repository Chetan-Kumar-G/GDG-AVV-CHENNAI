// Who is coming to what. One document per person per event, so nobody can sign up twice.
// The seat counter (goingCount) lives on the event and only changes inside a transaction,
// so two people clicking at once can't both take the last seat.
import { randomBytes, randomInt } from "node:crypto";
import type { DocumentReference, Transaction } from "firebase-admin/firestore";
import type { Answer, Signup, TeamChoice } from "../registration.ts";
import type { Commute } from "../dayplan.ts";
import { blockAround, isPremium, isSeat, seatPlan, teamHeld } from "../venues.ts";
import { db, fromDoc, fromDocs } from "./firestore.ts";
import { removeUserWatches } from "./watchers.ts";
import { removeUserGifts } from "./gifts.ts";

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
  answers?: Answer[];
  commute?: Commute; // travel details, asked when the event affects getting home
  teamId?: string;
  teamName?: string;
  seat?: string;
  premium?: boolean; // paid the extra for a front row
  agreedAt?: Date; // when they accepted the event rules
  noPhotos?: boolean; // asked not to have photos of them posted
  mailed?: "going" | "waitlist"; // which ticket email they have had
};

type SeatMap = Record<string, string>; // seat -> user id
type EventSeats = {
  status?: string; capacity?: number | null; goingCount?: number; price?: number; teamSize?: number;
  venueType?: string; seatRows?: number; seatsPerRow?: number; seatMap?: SeatMap;
  reservedSeats?: string[]; teamSeats?: SeatMap; premiumRows?: number; startsAt?: { toMillis(): number }; signupOpensAt?: { toMillis(): number } | null;
};

const notYet = (e: EventSeats) => (e.signupOpensAt?.toMillis() ?? 0) > Date.now();

// Team seats are only kept at free events, so nobody can hold paid seats without paying.
const heldNow = (e: EventSeats): SeatMap => (e.price ? {} : teamHeld(e.teamSeats, e.startsAt?.toMillis() ?? 0));

const without = (map: SeatMap, users: string[]) => Object.fromEntries(Object.entries(map).filter(([, id]) => !users.includes(id)));

/** Puts someone in a seat, giving up any they had. Says why not, if they can't. */
function sit(event: EventSeats, map: SeatMap, userId: string, seat: string, teamId = "") {
  if (!isSeat(seat, seatPlan(event))) return "no-seat" as const;
  if (map[seat] && map[seat] !== userId) return "seat-taken" as const;
  const keptFor = heldNow(event)[seat];
  if (event.reservedSeats?.includes(seat) || (keptFor && keptFor !== teamId)) return "seat-taken" as const;
  return { ...without(map, [userId]), [seat]: userId };
}

export const HOLD_MINUTES = 15;

const rsvps = () => db().collection("rsvps");
const rsvpRef = (eventId: string, userId: string) => rsvps().doc(`${eventId}_${userId}`);
const eventRef = (id: string) => db().collection("events").doc(id);
const secret = () => randomBytes(16).toString("base64url");
const hasRoom = (e: EventSeats, going: number) => !e.capacity || going + Object.keys(heldNow(e)).length < e.capacity;

/** Team seats after one of a team takes `seat`: theirs is used up, or one fewer is needed. */
function useTeamSeat(held: SeatMap, teamId: string | undefined, seat: string) {
  const theirs = Object.keys(held).filter((s) => held[s] === teamId);
  const used = theirs.includes(seat) ? seat : theirs.at(-1);
  return Object.fromEntries(Object.entries(held).filter(([s]) => s !== used && s !== seat));
}
const newTicket = (eventId: string, userId: string) => ({
  eventId, userId, code: secret(), certificateId: secret(),
  createdAt: new Date(), checkedInAt: null, rating: null, comment: "",
  agreedAt: new Date(), // every way in asks for the tick first
});

export const setCommute = async (eventId: string, userId: string, commute: Commute) => void (await rsvpRef(eventId, userId).update({ commute }));

export async function getRsvp(eventId: string, userId: string) {
  return fromDoc<RsvpRecord>(await rsvpRef(eventId, userId).get());
}

/** 1 for the person who gets the next free place. 0 if they aren't waiting. */
export async function waitlistPlace(eventId: string, userId: string) {
  const found = await rsvps().where("eventId", "==", eventId).where("status", "==", "waitlist").get();
  const queue = found.docs.sort((a, b) => a.data().createdAt.toMillis() - b.data().createdAt.toMillis());
  return queue.findIndex((d) => d.data().userId === userId) + 1;
}

/** False if they have no place at this event. */
export async function setNoPhotos(eventId: string, userId: string, noPhotos: boolean) {
  const ref = rsvpRef(eventId, userId);
  if (!(await ref.get()).exists) return false;
  await ref.update({ noPhotos });
  return true;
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

const teams = () => db().collection("teams");
// No 0/O or 1/I: people read these codes out to each other.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const teamCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/**
 * Works out the team for a sign-up. Reads only, so it can run before a transaction's writes;
 * `save` does the writing.
 */
async function placeInTeam(tx: Transaction, eventId: string, userId: string, size: number, choice?: TeamChoice) {
  if (size < 2) return { fields: {}, save: () => {} };
  if (!choice) return "no-team" as const;
  if (choice.mode === "create") {
    const code = teamCode();
    const teamId = `${eventId}_${code}`;
    return {
      fields: { teamId, teamName: choice.name },
      save: () => void tx.create(teams().doc(teamId), { eventId, code, name: choice.name, createdBy: userId, createdAt: new Date() }),
    };
  }
  const teamId = `${eventId}_${choice.code}`;
  const team = (await tx.get(teams().doc(teamId))).data();
  if (!team) return "bad-team" as const;
  const members = await tx.get(rsvps().where("teamId", "==", teamId));
  const taken = members.docs.filter((d) => {
    const m = d.data();
    return m.userId !== userId && !(m.status === "held" && m.holdUntil.toMillis() < Date.now());
  }).length;
  if (taken >= size) return "team-full" as const;
  return { fields: { teamId, teamName: team.name as string }, save: () => {} };
}

/** Takes a seat, or a waitlist place if full. Null if the event isn't open. Safe to repeat. */
export async function joinEvent(eventId: string, userId: string, signup: Signup = { answers: [] }, seat = "", together = false) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const existing = (await tx.get(rsvpRef(eventId, userId))).data() as RsvpRecord | undefined;
    if (!event || event.status !== "published" || event.price) return null; // paid events go through payment
    if (existing) return existing.status;
    if (notYet(event)) return null;

    const team = await placeInTeam(tx, eventId, userId, event.teamSize ?? 0, signup.team);
    if (typeof team === "string") return team;
    const teamId = "teamId" in team.fields ? team.fields.teamId : undefined;
    const held = heldNow(event);
    const forTeam = teamId ? Object.keys(held).filter((s) => held[s] === teamId) : [];
    const going = event.goingCount ?? 0;
    const status = forTeam.length || hasRoom(event, going) ? ("going" as const) : ("waitlist" as const);
    // Someone joining the waitlist picks a seat once they have a place.
    const plan = seatPlan(event);
    const choosing = status === "going" && plan !== null;
    // A teammate who picks nothing gets one of the seats their team kept.
    const chosen = choosing ? seat || forTeam[0] || "" : "";
    const seatMap = choosing ? sit(event, event.seatMap ?? {}, userId, chosen, teamId) : null;
    if (typeof seatMap === "string") return seatMap;

    let teamSeats = choosing && forTeam.length ? useTeamSeat(held, teamId, chosen) : null;
    if (together && choosing && !event.price && signup.team?.mode === "create") {
      const size = event.teamSize ?? 0;
      const unavailable = new Set([...Object.keys(event.seatMap ?? {}), ...(event.reservedSeats ?? []), ...Object.keys(held)]);
      const block = blockAround(chosen, size, plan, unavailable);
      const fits = !event.capacity || going + Object.keys(held).length + size <= event.capacity;
      if (!block || !fits) return "no-block";
      teamSeats = { ...held, ...Object.fromEntries(block.filter((s) => s !== chosen).map((s) => [s, teamId!])) };
    }

    team.save();
    tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), ...team.fields, answers: signup.answers, commute: signup.commute, status, ...(seatMap ? { seat: chosen } : {}) });
    if (status === "going") {
      tx.update(eventRef(eventId), { goingCount: going + 1, ...(seatMap ? { seatMap } : {}), ...(teamSeats ? { teamSeats } : {}) });
    }
    return status;
  });
}

/**
 * Keeps a seat for someone about to pay. Unpaid holds that ran out are released here, when the
 * next person asks, so no timer is needed.
 */
export async function holdSeat(eventId: string, userId: string, signup: Signup = { answers: [] }, seat = "") {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const mine = (await tx.get(rsvpRef(eventId, userId))).data();
    if (!event || event.status !== "published" || !event.price) return "closed" as const;
    if (mine && mine.status !== "held") return "have" as const;
    if (notYet(event)) return "closed" as const;
    const held = await tx.get(rsvps().where("eventId", "==", eventId).where("status", "==", "held"));
    const expired = held.docs.filter((d) => d.data().userId !== userId && d.data().holdUntil.toMillis() < Date.now());
    let going = Math.max(0, (event.goingCount ?? 0) - expired.length);
    const holdUntil = new Date(Date.now() + HOLD_MINUTES * 60_000);
    let result: "held" | "full" = "held";
    const room = Boolean(mine) || hasRoom(event, going);
    // Someone retrying keeps the team they already have unless they pick another.
    const keep = Boolean(mine?.teamId) && !signup.team;
    const team = room && !keep ? await placeInTeam(tx, eventId, userId, event.teamSize ?? 0, signup.team) : { fields: {}, save: () => {} };
    if (typeof team === "string") return team;
    let seatMap = without(event.seatMap ?? {}, expired.map((d) => d.data().userId));
    const choosing = room && seatPlan(event) !== null;
    if (choosing) {
      const next = sit(event, seatMap, userId, seat);
      if (typeof next === "string") return next;
      seatMap = next;
    }
    const chosen = choosing ? { seat, premium: isPremium(seat, event.premiumRows) } : {};

    expired.forEach((d) => tx.delete(d.ref));
    team.save();
    if (mine) tx.update(rsvpRef(eventId, userId), { ...team.fields, ...chosen, answers: signup.answers, commute: signup.commute, holdUntil });
    else if (room) {
      tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), ...team.fields, ...chosen, answers: signup.answers, commute: signup.commute, status: "held", holdUntil });
      going += 1;
    } else result = "full";
    tx.update(eventRef(eventId), { goingCount: going, seatMap });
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
      // An order made for an ordinary seat must not end up in a front row picked afterwards.
      const premium = Boolean(payment.signup?.premium);
      const unpaidFront = !premium && isPremium(mine.seat ?? "", event.premiumRows);
      tx.update(rsvpRef(eventId, userId), { status: "going", paid: true, holdUntil: null, premium, ...(unpaidFront ? { seat: "" } : {}) });
      const changes = {
        ...(mine.status === "waitlist" ? { goingCount: (event.goingCount ?? 0) + 1 } : {}),
        ...(unpaidFront ? { seatMap: without(event.seatMap ?? {}, [userId]) } : {}),
      };
      if (Object.keys(changes).length) tx.update(eventRef(eventId), changes);
    } else {
      // The hold was released, so restore the answers and team saved with the order.
      const { seat, ...signup } = payment.signup ?? {};
      // Their old seat, if nobody has taken it since; otherwise they choose another.
      const seatMap = seat ? sit(event, event.seatMap ?? {}, userId, seat) : null;
      const kept = seatMap && typeof seatMap !== "string";
      tx.create(rsvpRef(eventId, userId), { ...newTicket(eventId, userId), ...signup, ...(kept ? { seat } : {}), status: "going", paid: true });
      tx.update(eventRef(eventId), { goingCount: (event.goingCount ?? 0) + 1, ...(kept ? { seatMap } : {}) });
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
    // A team with nobody left gives its kept seats back.
    let teamSeats: SeatMap | null = null;
    if (mine.teamId && event?.teamSeats) {
      const others = (await tx.get(rsvps().where("teamId", "==", mine.teamId))).docs.some((d) => d.data().userId !== userId);
      if (!others) teamSeats = Object.fromEntries(Object.entries(event.teamSeats).filter(([, id]) => id !== mine.teamId));
    }

    tx.delete(rsvpRef(eventId, userId));
    if (counted && event) {
      let going = Math.max(0, (event.goingCount ?? 0) - 1);
      // Nobody is promoted into an event that has already happened for this person.
      const next = !mine.checkedInAt && hasRoom({ ...event, ...(teamSeats ? { teamSeats } : {}) }, going) ? queue[0] : undefined;
      if (next) {
        tx.update(next.ref, { status: "going" });
        going += 1;
      }
      tx.update(eventRef(eventId), { goingCount: going, seatMap: without(event.seatMap ?? {}, [userId]), ...(teamSeats ? { teamSeats } : {}) });
    }
    return true;
  });
}

/** Picks or changes the seat of someone who already has a place. */
export async function chooseSeat(eventId: string, userId: string, seat: string) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    const mine = (await tx.get(rsvpRef(eventId, userId))).data();
    if (!event || event.status !== "published" || !mine || mine.status !== "going" || mine.checkedInAt) return "closed" as const;
    const seatMap = sit(event, event.seatMap ?? {}, userId, seat, mine.teamId);
    if (typeof seatMap === "string") return seatMap;
    // Paid places stay in their price band: no free upgrade, and no silent loss of the extra.
    const front = isPremium(seat, event.premiumRows);
    if (mine.paid && ((front && !mine.premium) || (!front && isPremium(mine.seat ?? "", event.premiumRows)))) return "seat-tier" as const;
    const held = heldNow(event);
    tx.update(rsvpRef(eventId, userId), { seat });
    tx.update(eventRef(eventId), { seatMap, ...(held[seat] ? { teamSeats: useTeamSeat(held, mine.teamId, seat) } : {}) });
    return "done" as const;
  });
}

/** After the seat limit goes up, moves people off the waitlist. */
export async function fillFromWaitlist(eventId: string) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(eventRef(eventId))).data() as EventSeats | undefined;
    if (!event || event.price) return 0; // nobody gets a paid seat for free
    const queue = await waiting(tx, eventId);
    const going = event.goingCount ?? 0;
    const free = event.capacity ? Math.max(0, event.capacity - going - Object.keys(heldNow(event)).length) : queue.length;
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

/** Notes that a ticket email is going out. False if that one already did. */
export async function claimTicketMail(id: string) {
  return db().runTransaction(async (tx) => {
    const ref = rsvps().doc(id);
    const r = (await tx.get(ref)).data();
    if (!r || r.status === "held" || r.mailed === r.status) return null;
    tx.update(ref, { mailed: r.status });
    return r.status as "going" | "waitlist";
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
  await removeUserWatches(userId);
  await removeUserGifts(userId);
  for (const r of await listUserRsvps(userId)) await cancelRsvp(r.eventId, userId, { force: true });
}
