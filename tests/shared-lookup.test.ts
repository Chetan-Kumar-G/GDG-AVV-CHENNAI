import { test } from "node:test";
import assert from "node:assert/strict";
import { sharedLookup } from "../src/lib/shared-lookup.ts";

test("callers within the window share one load", async () => {
  let loads = 0;
  const get = sharedLookup(async (key) => `${key}${++loads}`, 5000);
  assert.deepEqual(await Promise.all([get("a", 0), get("a", 1), get("a", 4999)]), ["a1", "a1", "a1"]);
  assert.equal(await get("b", 10), "b2");
  assert.equal(await get("a", 5000), "a3");
});

test("a failed load is tried again", async () => {
  let loads = 0;
  const get = sharedLookup(async () => {
    if (++loads === 1) throw new Error("down");
    return "ok";
  }, 5000);
  await assert.rejects(get("a", 0));
  assert.equal(await get("a", 1), "ok");
});
