import { test } from "node:test";
import assert from "node:assert/strict";
import { badges, points } from "../src/lib/points.ts";
import { noticeText, startsTomorrow } from "../src/lib/reminders.ts";

test("points and badges follow activity", () => {
  assert.equal(points({ attended: 3, projects: 1 }), 45);
  assert.deepEqual(badges({ attended: 0, projects: 0 }), []);
  assert.deepEqual(badges({ attended: 3, projects: 1 }).map((b) => b.name), ["First steps", "Regular", "Builder"]);
});

test("reminders go out for the next day in India", () => {
  const now = new Date("2027-02-13T12:30:00Z"); // 18:00 on the 13th in India
  assert.equal(startsTomorrow(new Date("2027-02-13T18:30:00Z"), now), true); // 00:00 on the 14th
  assert.equal(startsTomorrow(new Date("2027-02-14T18:29:00Z"), now), true);
  assert.equal(startsTomorrow(new Date("2027-02-14T18:30:00Z"), now), false);
  assert.equal(startsTomorrow(new Date("2027-02-13T13:00:00Z"), now), false);
  const text = noticeText("reminder", { title: "AI Night", slug: "ai-night", venue: "Hall", startsAt: new Date("2027-02-14T04:30:00Z") }, "");
  assert.match(text, /^Tomorrow: AI Night\n.*Hall$/);
});
