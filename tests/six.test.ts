import { test } from "node:test";
import assert from "node:assert/strict";
import { blockAround, parseSeatList, seatPlan, teamHeld } from "../src/lib/venues.ts";
import { findClashes } from "../src/lib/clash.ts";
import { seal, unseal } from "../src/lib/sealed.ts";
import * as rsvps from "../src/lib/db/rsvps.ts";
import { db } from "../src/lib/db/firestore.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const plan = seatPlan({ venueType: "classroom", seatRows: 3, seatsPerRow: 6 })!;

test("reserved seat lists", () => {
  assert.deepEqual(parseSeatList("a1, B2-B4 c5-6", plan), ["A1", "B2", "B3", "B4", "C5", "C6"]);
  assert.deepEqual(parseSeatList("", plan), []);
  for (const bad of ["D1", "A7", "A3-A1", "A1-B2", "hello"]) assert.equal(parseSeatList(bad, plan), null, bad);
});

test("seats side by side, filling right then left", () => {
  assert.deepEqual(blockAround("A2", 3, plan, new Set()), ["A2", "A3", "A4"]);
  assert.deepEqual(blockAround("A6", 3, plan, new Set()), ["A4", "A5", "A6"]);
  assert.equal(blockAround("A2", 3, plan, new Set(["A1", "A3"])), null);
});

test("team seats open up a day before", () => {
  assert.deepEqual(teamHeld({ A1: "t" }, 2 * 86400_000, 0), { A1: "t" });
  assert.deepEqual(teamHeld({ A1: "t" }, 3600_000, 0), {});
});

test("clashes are the same room at overlapping times", () => {
  const e = { id: "1", title: "a", venue: "Main Auditorium", status: "published", startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T12:00:00Z" };
  const other = (id: string, changes: object) => ({ ...e, id, ...changes });
  const found = findClashes(e, [
    e,
    other("2", { venue: "main  auditorium", startsAt: "2027-01-01T11:00:00Z", endsAt: null }),
    other("3", { startsAt: "2027-01-01T12:00:00Z", endsAt: null }),
    other("4", { venue: "Lab 1" }),
    other("5", { status: "cancelled" }),
  ]);
  assert.deepEqual(found.map((c) => c.id), ["2"]);
});

test("a sealed backup opens only with its password", () => {
  const file = seal("secret line\n", "correct horse battery");
  assert.ok(!file.includes("secret"));
  assert.equal(unseal(file, "correct horse battery"), "secret line\n");
  assert.throws(() => unseal(file, "wrong password here"));
});

const event = (id: string, extra: object) =>
  db().collection("events").doc(id).set({
    status: "published", capacity: 18, goingCount: 0, venueType: "classroom", seatRows: 3, seatsPerRow: 6,
    startsAt: new Date(Date.now() + 7 * 86400_000), ...extra,
  });
const read = async (id: string) => (await db().collection("events").doc(id).get()).data()!;
const team = (name: string) => ({ answers: [], team: { mode: "create" as const, name } });

test("reserved and team seats can't be taken by others", { skip }, async () => {
  const id = "sixteamevent00000000";
  await event(id, { teamSize: 3, reservedSeats: ["A1"] });
  assert.equal(await rsvps.joinEvent(id, "solo", team("Solo"), "A1"), "seat-taken");
  assert.equal(await rsvps.joinEvent(id, "lead", team("Owls"), "B1", true), "going");
  let e = await read(id);
  assert.deepEqual(Object.keys(e.teamSeats).sort(), ["B2", "B3"]);
  assert.equal(await rsvps.joinEvent(id, "other", team("Foxes"), "B2"), "seat-taken");

  const code = (await rsvps.getRsvp(id, "lead"))!.teamId!.split("_")[1];
  const join = { answers: [], team: { mode: "join" as const, code } };
  assert.equal(await rsvps.joinEvent(id, "mate", join), "going");
  e = await read(id);
  assert.equal(Object.keys(e.teamSeats).length, 1);
  assert.equal(e.seatMap[(await rsvps.getRsvp(id, "mate"))!.seat!], "mate");

  await rsvps.cancelRsvp(id, "mate");
  await rsvps.cancelRsvp(id, "lead");
  assert.deepEqual((await read(id)).teamSeats, {});
});

test("an ordinary ticket never ends up in a front row", { skip }, async () => {
  const id = "sixpaidevent00000000";
  await event(id, { price: 100, premiumRows: 1, premiumExtra: 50 });
  const payment = db().collection("payments").doc("sixpay");
  // They made the order for a back seat, then moved the hold to the front before paying it.
  assert.equal(await rsvps.holdSeat(id, "p", { answers: [] }, "B1"), "held");
  await payment.set({ status: "created", signup: { answers: [], seat: "B1", premium: false } });
  assert.equal(await rsvps.holdSeat(id, "p", { answers: [] }, "A1"), "held");
  await rsvps.grantPaidSeat(id, "p", payment, "pay_1");
  assert.equal((await rsvps.getRsvp(id, "p"))!.seat, "");
  assert.deepEqual((await read(id)).seatMap, {});
  assert.equal(await rsvps.chooseSeat(id, "p", "A2"), "seat-tier");
  assert.equal(await rsvps.chooseSeat(id, "p", "B2"), "done");
});

test("nobody gets a place before sign-up opens, and the waitlist keeps order", { skip }, async () => {
  const id = "sixopensevent0000000";
  await event(id, { capacity: 1, venueType: "", seatRows: 0, seatsPerRow: 0, signupOpensAt: new Date(Date.now() + 3600_000) });
  assert.equal(await rsvps.joinEvent(id, "early"), null);
  await db().collection("events").doc(id).update({ signupOpensAt: new Date(Date.now() - 1000) });
  for (const who of ["first", "second", "third"]) {
    await rsvps.joinEvent(id, who);
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.equal(await rsvps.waitlistPlace(id, "second"), 1);
  assert.equal(await rsvps.waitlistPlace(id, "third"), 2);
  assert.equal(await rsvps.waitlistPlace(id, "first"), 0);
});

test("the photo choice is kept, and a data download leaves secrets out", { skip }, async () => {
  const { collectMyData } = await import("../src/lib/db/my-data.ts");
  const id = "sixphotoevent0000000";
  await event(id, { capacity: 5, venueType: "", seatRows: 0, seatsPerRow: 0 });
  await rsvps.joinEvent(id, "shy");
  assert.equal(await rsvps.setNoPhotos(id, "shy", true), true);
  assert.equal(await rsvps.setNoPhotos(id, "nobody", true), false);
  await db().collection("users").doc("shy").set({ name: "Shy", passwordHash: "secret-hash", createdAt: new Date() });
  const data = await collectMyData("shy");
  const text = JSON.stringify(data);
  assert.match(text, /"noPhotos":true/);
  assert.doesNotMatch(text, /secret-hash|passwordHash|"code"/);
});
