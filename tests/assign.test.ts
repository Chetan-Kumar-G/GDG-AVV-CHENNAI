import { test } from "node:test";
import assert from "node:assert/strict";
import { pickRep } from "../src/lib/assign.ts";

test("help goes to the least busy representative, not to the person asking", () => {
  const reps = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  const busy = [{ mentorId: "a", status: "claimed" }, { mentorId: "b", status: "done" }];
  assert.equal(pickRep(reps, busy, "x")!.id, "b");
  assert.equal(pickRep(reps, busy, "b")!.id, "a");
  assert.equal(pickRep([reps[0]], [], "a"), null);
});
