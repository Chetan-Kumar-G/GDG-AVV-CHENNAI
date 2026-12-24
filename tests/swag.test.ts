import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOptions, remaining } from "../src/lib/swag.ts";
import * as swag from "../src/lib/db/swag.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("sizes: stock is read per size, and lapsed or refunded orders free it", () => {
  assert.deepEqual(parseOptions("S:2, M"), [{ label: "S", stock: 2 }, { label: "M", stock: null }]);
  assert.equal(parseOptions(""), null);
  assert.equal(parseOptions("S:x"), "bad");
  assert.equal(parseOptions("S, S"), "bad");
  const later = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);
  const order = (status: string, holdUntil = past) => ({ option: "S", qty: 1, status, holdUntil });
  assert.equal(remaining({ label: "S", stock: 5 }, [order("paid"), order("collected"), order("created", later), order("created"), order("refunded")]), 2);
});

test("store: the last item sells once, payment is recorded once, refunds restock", { skip }, async () => {
  const id = await swag.saveProduct(null, { name: "Tee", description: "", imageUrl: "", price: 300, active: true, options: [{ label: "M", stock: 1 }] });
  const tries = await Promise.all(["a", "b"].map((u) => swag.reserve(id, u, "M", 1)));
  assert.equal(tries.filter((t) => t === "sold-out").length, 1);
  const winner = "ab"[tries.findIndex((t) => typeof t === "object")];
  const again = await swag.reserve(id, winner, "M", 1); // their own hold doesn't block a retry
  assert.ok(typeof again === "object");
  assert.equal(again.amount, 30000);

  await swag.attachRazorpayOrder(again.id, `order_${id}`);
  const order = (await swag.findByRazorpayOrder(`order_${id}`))!;
  await swag.markPaid(order.id, `pay_${id}`);
  await swag.markPaid(order.id, "pay_other");
  assert.equal(await swag.claimOrderMail(order.id), true);
  assert.equal(await swag.claimOrderMail(order.id), false);
  assert.equal((await swag.findByRazorpayOrder(`order_${id}`))!.paymentId, `pay_${id}`);
  assert.equal(await swag.reserve(id, "c", "M", 1), "sold-out");

  assert.equal(await swag.markCollected(order.id), true);
  assert.equal(await swag.markCollected(order.id), false);
  assert.equal(await swag.refundOrder(`pay_${id}`), true);
  assert.ok(typeof (await swag.reserve(id, "c", "M", 1)) === "object");
});
