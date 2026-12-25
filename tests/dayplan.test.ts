import { test } from "node:test";
import assert from "node:assert/strict";
import { outsideBus, parseCommute, parseSchedule } from "../src/lib/dayplan.ts";

test("travel details: hostellers need nothing more, rooms only where offered", () => {
  assert.deepEqual(parseCommute({ commute: "hostel", leaveAt: "junk" }, "late"), { commute: { kind: "hostel", route: "", leaveAt: "", room: false } });
  assert.deepEqual(parseCommute({ commute: "Day", busRoute: "12", leaveAt: "16:30", needsRoom: "on" }, "late"), { commute: { kind: "day", route: "12", leaveAt: "16:30", room: false } });
  assert.equal((parseCommute({ commute: "day", needsRoom: "on" }, "hostel") as { commute: { room: boolean } }).commute.room, true);
  assert.ok("error" in parseCommute({}, "late"));
  assert.ok("error" in parseCommute({ commute: "day", leaveAt: "4pm" }, "late"));
});

test("on-campus items outside bus hours are flagged, remote ones aren't", () => {
  const items = parseSchedule("Day 1 07:30 | Breakfast | campus\nDay 1 10:00 | Kickoff\nDay 1 22:00 | Mentor hour | anywhere\nDay 2 18:00 | Demos | campus\nbad line");
  assert.equal(items.length, 4);
  assert.deepEqual(outsideBus(items, "08:30", "16:45").map((i) => i.what), ["Breakfast", "Demos"]);
  assert.deepEqual(outsideBus(items, "", ""), []);
});
