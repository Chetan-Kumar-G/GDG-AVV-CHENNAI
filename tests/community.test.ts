import { test } from "node:test";
import assert from "node:assert/strict";
import * as club from "../src/lib/db/community.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("one vote each, shifts never overfill, deleting an account clears both", { skip }, async () => {
  await club.addPoll("Which workshop next?", ["Web", "AI"]);
  const poll = (await club.listPolls())[0];
  assert.equal(await club.vote(poll.id, "voter1", 0), true);
  assert.equal(await club.vote(poll.id, "voter1", 1), true);
  assert.equal(await club.vote(poll.id, "voter1", 5), false);
  assert.deepEqual(await club.pollResults(poll, "voter1"), { counts: [0, 1], total: 1, mine: 1 });
  await club.closePoll(poll.id);
  assert.equal(await club.vote(poll.id, "voter2", 0), false);

  const event = `evt${Date.now()}`;
  await club.addShift(event, "Desk", "", 1);
  const shift = (await club.listShifts(event))[0];
  const tries = await Promise.all(["voter1", "voter2"].map((u) => club.setShift(shift.id, u, true)));
  assert.deepEqual(tries.sort(), ["full", "ok"]);
  for (const u of ["voter1", "voter2"]) await club.removeUserCommunity(u);
  assert.deepEqual((await club.listShifts(event))[0].userIds, []);
  assert.equal((await club.pollResults(poll, "voter1")).total, 0);
});
