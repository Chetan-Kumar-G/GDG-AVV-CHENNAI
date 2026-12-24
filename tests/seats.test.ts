import { test } from "node:test";
import assert from "node:assert/strict";
import { isSeat, seatPlan } from "../src/lib/venues.ts";
import { seasonFor } from "../src/lib/season.ts";
import * as rsvps from "../src/lib/db/rsvps.ts";
import { db } from "../src/lib/db/firestore.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("only real seats count, and open places offer none", () => {
  const plan = seatPlan({ venueType: "classroom", seatRows: 2, seatsPerRow: 3 });
  assert.ok(isSeat("B3", plan));
  for (const bad of ["C1", "A4", "A0", "a1", "", "A1x"]) assert.ok(!isSeat(bad, plan), bad);
  assert.equal(seatPlan({ venueType: "ground", seatRows: 2, seatsPerRow: 3 }), null);
  assert.equal(seatPlan({ venueType: "classroom" }), null);
});

test("festivals by date", () => {
  assert.equal(seasonFor(new Date(2026, 11, 24)), "christmas");
  assert.equal(seasonFor(new Date(2027, 0, 14)), "pongal");
  assert.equal(seasonFor(new Date(2027, 8, 12)), "onam");
  assert.equal(seasonFor(new Date(2027, 5, 1)), null);
});

test("one seat each: no doubles, moving frees the old one, leaving frees it", { skip }, async () => {
  const id = `seat${Date.now()}`;
  const event = db().collection("events").doc(id);
  await event.set({ status: "published", venueType: "classroom", seatRows: 1, seatsPerRow: 3, capacity: 3, goingCount: 0 });
  const seats = async () => (await event.get()).data()!.seatMap ?? {};

  assert.equal(await rsvps.joinEvent(id, "ann", { answers: [] }, ""), "no-seat");
  const both = await Promise.all([rsvps.joinEvent(id, "ann", { answers: [] }, "A1"), rsvps.joinEvent(id, "bob", { answers: [] }, "A1")]);
  assert.deepEqual([...both].sort(), ["going", "seat-taken"]);
  const [winner, loser] = both[0] === "going" ? ["ann", "bob"] : ["bob", "ann"];
  assert.equal(await rsvps.joinEvent(id, loser, { answers: [] }, "A2"), "going");

  assert.equal(await rsvps.chooseSeat(id, loser, "A1"), "seat-taken");
  assert.equal(await rsvps.chooseSeat(id, loser, "A3"), "done");
  assert.deepEqual(await seats(), { A1: winner, A3: loser });

  await rsvps.cancelRsvp(id, winner);
  assert.deepEqual(await seats(), { A3: loser });
  await rsvps.cancelRsvp(id, loser);
  await event.delete();
});

test("an unpaid hold that ran out gives its seat back", { skip }, async () => {
  const id = `hold${Date.now()}`;
  const event = db().collection("events").doc(id);
  await event.set({ status: "published", price: 100, venueType: "classroom", seatRows: 1, seatsPerRow: 2, capacity: 2, goingCount: 0 });
  assert.equal(await rsvps.holdSeat(id, "ann", { answers: [] }, "A1"), "held");
  assert.equal(await rsvps.holdSeat(id, "bob", { answers: [] }, "A1"), "seat-taken");
  await db().collection("rsvps").doc(`${id}_ann`).update({ holdUntil: new Date(Date.now() - 1000) });
  assert.equal(await rsvps.holdSeat(id, "bob", { answers: [] }, "A1"), "held");
  assert.deepEqual((await event.get()).data()!.seatMap, { A1: "bob" });
  await db().collection("rsvps").doc(`${id}_bob`).delete();
  await event.delete();
});
