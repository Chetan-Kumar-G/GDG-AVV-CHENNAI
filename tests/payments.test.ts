import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readWebhook, validPaymentSignature, validWebhookSignature } from "../src/lib/razorpay.ts";
import * as events from "../src/lib/db/events.ts";
import * as payments from "../src/lib/db/payments.ts";
import * as rsvps from "../src/lib/db/rsvps.ts";

const sign = (message: string, secret: string) => createHmac("sha256", secret).update(message).digest("hex");

test("razorpay: only correctly signed payments and webhooks are accepted", () => {
  assert.ok(validPaymentSignature("order_1", "pay_1", sign("order_1|pay_1", "s"), "s"));
  assert.ok(!validPaymentSignature("order_2", "pay_1", sign("order_1|pay_1", "s"), "s"));
  assert.ok(!validPaymentSignature("order_1", "pay_1", "", "s"));
  assert.ok(validWebhookSignature('{"a":1}', sign('{"a":1}', "w"), "w"));
  assert.ok(!validWebhookSignature('{"a":2}', sign('{"a":1}', "w"), "w"));

  const body = (event: string, extra = {}) => ({ event, payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 5000, ...extra } } } });
  assert.deepEqual(readWebhook(body("payment.captured")), { type: "paid", orderId: "order_1", paymentId: "pay_1", amount: 5000 });
  assert.equal(readWebhook(body("refund.processed", { amount_refunded: 100 })), null); // part refund
  assert.deepEqual(readWebhook(body("refund.processed", { amount_refunded: 5000 })), { type: "refunded", paymentId: "pay_1" });
  assert.equal(readWebhook(body("payment.failed")), null);
});

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const run = Date.now().toString(36);

test("paid seats: held while paying, confirmed once, released on refund", { skip }, async () => {
  const id = await events.createEvent(
    {
      title: "Paid", kind: "Talk", status: "published", summary: "", description: "", venue: "",
      startsAt: new Date(), endsAt: null, posterUrl: "", registrationUrl: "", lead: null, createdBy: null, capacity: 1, price: 50,
    },
    `paid-${run}`
  );
  const seats = async () => (await events.getEvent(id))!.goingCount;

  assert.equal(await rsvps.joinEvent(id, "a"), null); // no free way in
  assert.equal(await rsvps.holdSeat(id, "a"), "held");
  assert.equal(await rsvps.holdSeat(id, "b"), "full");
  const held = (await rsvps.getRsvp(id, "a"))!;
  assert.equal(await rsvps.checkIn(held.id), "unpaid");
  assert.equal(await seats(), 1);

  const order = `order_${run}`;
  await payments.saveOrder(order, { eventId: id, userId: "a", amount: 5000 });
  await Promise.all([payments.confirmPaid(order, `pay_${run}`), payments.confirmPaid(order, `pay_${run}`)]);
  assert.equal((await rsvps.getRsvp(id, "a"))!.status, "going");
  assert.equal(await seats(), 1);
  assert.equal(await rsvps.cancelRsvp(id, "a"), false); // needs a refund
  assert.equal(await payments.hasPayments(id), true);

  assert.equal(await payments.markRefunded(`pay_${run}`), true);
  assert.equal(await rsvps.getRsvp(id, "a"), null);
  assert.equal(await seats(), 0);

  // An unpaid hold that has run out goes to the next person.
  assert.equal(await rsvps.holdSeat(id, "b"), "held");
  const { db } = await import("../src/lib/db/firestore.ts");
  await db().collection("rsvps").doc(`${id}_b`).update({ holdUntil: new Date(Date.now() - 1000) });
  assert.equal(await rsvps.holdSeat(id, "c"), "held");
  assert.equal(await rsvps.getRsvp(id, "b"), null);
  assert.equal(await seats(), 1);
  await events.deleteEvent(id);
});
