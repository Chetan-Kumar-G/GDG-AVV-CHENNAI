import { test } from "node:test";
import assert from "node:assert/strict";
import { priceFor } from "../src/lib/pricing.ts";
import { createReset, takeReset } from "../src/lib/db/resets.ts";
import { decide, submitApplication } from "../src/lib/db/applications.ts";
import { couponPercent, saveCoupon } from "../src/lib/db/content.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("prices: members get the lower price, coupons come off it, never below ₹1", () => {
  const item = { price: 500, memberPrice: 300 };
  assert.equal(priceFor(item, "guest"), 500);
  assert.equal(priceFor(item, "member"), 300);
  assert.equal(priceFor(item, "admin", 10), 270);
  assert.equal(priceFor({ price: 500, memberPrice: 900 }, "member"), 500);
  assert.equal(priceFor({ price: 1 }, "guest", 90), 1);
  assert.equal(priceFor({ price: 100 }, "guest", 200), 10); // capped at 90%
  assert.equal(priceFor({ price: 0 }, "member", 10), 0);
});

test("reset links work once; applications are decided once; old coupons stop", { skip }, async () => {
  const token = await createReset("user1", 3);
  assert.deepEqual(await takeReset(token), { userId: "user1", sv: 3 });
  assert.equal(await takeReset(token), null);
  assert.equal(await takeReset("nonsense"), null);

  await submitApplication("applicant1", "Web", "I like building websites a lot.");
  assert.equal((await decide("applicant1", "accepted"))?.team, "Web");
  assert.equal(await decide("applicant1", "rejected"), null);

  await saveCoupon("OLD10", 10, new Date(Date.now() - 1000));
  await saveCoupon("NEW10", 10, null);
  assert.equal(await couponPercent("OLD10"), null);
  assert.equal(await couponPercent("NEW10"), 10);
  assert.equal(await couponPercent("../x"), null);
});
