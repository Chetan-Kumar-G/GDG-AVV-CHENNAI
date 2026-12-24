import { test } from "node:test";
import assert from "node:assert/strict";
import * as ops from "../src/lib/db/ops.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("one certificate per role, one borrower per item, deleting an account tidies both", { skip }, async () => {
  const event = `crt${Date.now()}`;
  assert.equal(await ops.giveCerts(event, ["helper", "helper"], "Volunteer"), 1);
  assert.equal(await ops.giveCerts(event, ["helper"], "Volunteer"), 0);
  assert.equal(await ops.giveCerts(event, ["helper"], "Speaker"), 1);
  assert.match((await ops.listEventRoleCerts(event))[0].id, /^[\w-]{22}$/);

  await ops.addItem("Kit", "");
  const item = (await ops.listItems())[0];
  const loan = { userId: "helper", name: "Helper", since: "2026-01-01", due: "2026-01-08" };
  assert.equal(await ops.lendItem(item.id, loan), true);
  assert.equal(await ops.lendItem(item.id, { ...loan, userId: "other" }), false);

  await ops.removeUserOps("helper");
  assert.deepEqual(await ops.listEventRoleCerts(event), []);
  assert.deepEqual((await ops.listItems())[0].loan, { ...loan, userId: "", name: "Deleted account" });
});
