import { test } from "node:test";
import assert from "node:assert/strict";
import { getGift, giveGift, listEventGifts, markScratched, removeUserGifts, withdrawGift } from "../src/lib/db/gifts.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("gifts: one each per event, and a scratched one can't be taken back", { skip }, async () => {
  const [event, winner, other] = [`gift-event-${Date.now()}`, `winner-${Date.now()}`, `other-${Date.now()}`];
  assert.equal(await giveGift(event, winner, "T-shirt", "admin"), true);
  assert.equal(await giveGift(event, winner, "Mug", "admin"), false);
  assert.equal((await getGift(event, winner))?.prize, "T-shirt");

  await giveGift(event, other, "Stickers", "admin");
  assert.equal(await withdrawGift(event, other), true);
  await markScratched(event, winner);
  assert.equal(await withdrawGift(event, winner), false);
  assert.equal((await listEventGifts(event)).length, 1);

  await removeUserGifts(winner);
  assert.equal(await getGift(event, winner), null);
});
