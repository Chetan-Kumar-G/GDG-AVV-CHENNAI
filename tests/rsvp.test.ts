// Seats, waitlist and check-in, against the local Firestore emulator. Skipped without it.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as events from "../src/lib/db/events.ts";
import * as rsvps from "../src/lib/db/rsvps.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const run = Date.now().toString(36);

test("rsvp: the last seat goes once, the waitlist moves up, check-in is recorded once", { skip }, async () => {
  const id = await events.createEvent(
    {
      title: "Seats", kind: "Talk", status: "published", summary: "", description: "", venue: "",
      startsAt: new Date(), endsAt: null, posterUrl: "", registrationUrl: "", lead: null, createdBy: null, capacity: 1,
    },
    `seats-${run}`
  );
  const seats = async () => (await events.getEvent(id))!.goingCount;

  const statuses = await Promise.all(["a", "b", "c"].map((u) => rsvps.joinEvent(id, u)));
  assert.deepEqual([...statuses].sort(), ["going", "waitlist", "waitlist"]);
  assert.equal(await seats(), 1);
  const winner = "abc"[statuses.indexOf("going")];
  assert.equal(await rsvps.joinEvent(id, winner), "going"); // repeating changes nothing
  assert.equal(await seats(), 1);

  assert.equal(await rsvps.cancelRsvp(id, winner), true);
  assert.equal((await rsvps.listEventRsvps(id)).filter((r) => r.status === "going").length, 1);
  assert.equal(await seats(), 1);

  await events.updateEvent(id, { capacity: 5 });
  assert.equal(await rsvps.fillFromWaitlist(id), 1);
  assert.equal(await seats(), 2);

  const [r] = await rsvps.listEventRsvps(id);
  assert.equal((await rsvps.findByCode(r.code))?.id, r.id);
  assert.equal(await rsvps.saveFeedback(id, r.userId, 5, "x"), false); // not there yet
  assert.equal(await rsvps.checkIn(r.id), "done");
  assert.equal(await rsvps.checkIn(r.id), "already");
  assert.equal(await rsvps.cancelRsvp(id, r.userId), false); // attendance is kept
  assert.equal(await rsvps.saveFeedback(id, r.userId, 5, "x"), true);

  assert.equal(await events.claimNotice(id, "announcedAt"), true);
  assert.equal(await events.claimNotice(id, "announcedAt"), false);
  await events.deleteEvent(id);
  assert.equal((await rsvps.listEventRsvps(id)).length, 0);
});
