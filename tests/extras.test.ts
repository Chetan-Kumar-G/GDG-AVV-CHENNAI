import { test } from "node:test";
import assert from "node:assert/strict";
import { stripJpegMeta } from "../src/lib/image.ts";
import { parseCriteria, parseMarks, rank } from "../src/lib/judging.ts";

test("criteria are trimmed, unique and limited", () => {
  assert.deepEqual(parseCriteria(" Idea \n\nDemo\nIdea\n"), ["Idea", "Demo"]);
  assert.equal(parseCriteria("a\nb\nc\nd\ne\nf\ng\nh").length, 6);
});

test("marks must be whole numbers from 0 to 10, one per criterion", () => {
  assert.deepEqual(parseMarks(["0", "10"], 2), [0, 10]);
  for (const bad of [["11", "1"], ["-1", "1"], ["2.5", "1"], ["", "1"], [null, "1"], ["1"]]) assert.equal(parseMarks(bad, 2), null);
});

test("projects rank by average, ties share a place, unscored come last", () => {
  const rows = rank(
    ["a", "b", "c", "d"].map((k) => ({ teamKey: k, teamName: k })),
    [{ teamKey: "b", marks: [9, 9] }, { teamKey: "a", marks: [5, 5] }, { teamKey: "a", marks: [6, 8] }, { teamKey: "c", marks: [6, 6] }]
  );
  assert.deepEqual(rows.map((r) => [r.teamKey, r.average, r.place]), [["b", 18, 1], ["a", 12, 2], ["c", 12, 2], ["d", null, null]]);
});

test("photo notes are dropped and the picture kept", () => {
  const part = (marker: number, body: string) => Buffer.concat([Buffer.from([0xff, marker, 0, body.length + 2]), Buffer.from(body)]);
  const picture = Buffer.concat([Buffer.from([0xff, 0xda, 0, 2]), Buffer.from("pixels"), Buffer.from([0xff, 0xd9])]);
  const start = Buffer.from([0xff, 0xd8]);
  const out = stripJpegMeta(Buffer.concat([start, part(0xe0, "JFIF"), part(0xe1, "Exif GPS"), part(0xfe, "note"), picture]));
  assert.deepEqual(out, Buffer.concat([start, part(0xe0, "JFIF"), picture]));
});
