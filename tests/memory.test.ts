import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyBody, parseBody, sprayPath, strokePath, touches, wrap, MAX_BODY } from "../src/lib/memory.ts";

test("only well-formed pages are saved", () => {
  assert.ok(parseBody(JSON.stringify(emptyBody())));
  const bad = { title: "", items: [], strokes: [{ pen: "pen", color: "url(#x)", size: 3, p: [1, 1] }] };
  assert.equal(parseBody(JSON.stringify(bad)), null);
  assert.equal(parseBody("nope"), null);
  assert.equal(parseBody(" ".repeat(MAX_BODY + 1)), null);
});

test("drawing helpers", () => {
  assert.equal(strokePath([5, 5]), "M5 5l0.1 0");
  assert.equal(sprayPath([10, 10], 8), sprayPath([10, 10], 8));
  assert.equal(touches({ pen: "pen", color: "#1f2533", size: 3, p: [10, 10] }, 14, 10, 4), true);
  assert.equal(touches({ pen: "pen", color: "#1f2533", size: 3, p: [10, 10] }, 40, 10, 4), false);
  assert.equal(touches({ pen: "pen", color: "#1f2533", size: 3, p: [0, 0, 200, 0] }, 100, 5, 4), true);
  assert.deepEqual(wrap("one two three\nfour", 7), ["one two", "three", "four"]);
});
