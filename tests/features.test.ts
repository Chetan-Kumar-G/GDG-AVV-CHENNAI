import { test } from "node:test";
import assert from "node:assert/strict";
import { googleCalendarUrl, toIcs } from "../src/lib/calendar.ts";
import { happeningNow, type ClubEvent } from "../src/lib/events.ts";
import { fullLinks, parseUpdate } from "../src/lib/telegram.ts";

const event: ClubEvent = {
  dayPlan: "", busArrives: "", busLeaves: "", schedule: "", speakers: "", audience: "", takeaways: "", prerequisites: "", snacksOn: false, snackMenu: "", helpOn: false, room: "", floor: "", coordinatorIds: [],
  id: "abc", title: "AI, Night; live", slug: "ai-night", kind: "Talk", status: "published",
  summary: "Line one\nEND:VEVENT", description: "é".repeat(200), venue: "Hall",
  startsAt: "2027-02-14T04:30:00.000Z", endsAt: null, posterUrl: "", registrationUrl: "", lead: null,
  capacity: null, price: 0, memberPrice: 0, going: 0, resultsAt: null, results: "", resultsNotified: false, recap: "", slidesUrl: "", recordingUrl: "", photoUrls: [], teamSize: 0, questions: [], rules: "", videoUrls: [], venueType: "", seatRows: 0, seatsPerRow: 0, takenSeats: [], signupOpensAt: null, reservedSeats: [], held: 0, premiumRows: 0, premiumExtra: 0,
};
const at = (iso: string) => Date.parse(iso);

test("an event is live from its start until its end, or for 3 hours without one", () => {
  const live = (t: string, e: Partial<ClubEvent> = {}) => happeningNow([{ ...event, ...e }], at(t)).length;
  assert.equal(live("2027-02-14T04:29:59Z"), 0);
  assert.equal(live("2027-02-14T04:30:00Z"), 1);
  assert.equal(live("2027-02-14T07:29:59Z"), 1);
  assert.equal(live("2027-02-14T07:30:00Z"), 0);
  assert.equal(live("2027-02-14T09:00:00Z", { endsAt: "2027-02-14T10:00:00Z" }), 1);
  assert.equal(live("2027-02-14T05:00:00Z", { status: "cancelled" }), 0);
});

test("calendar files are escaped and line-folded", () => {
  const ics = toIcs([event], "Club", "https://club.test");
  assert.match(ics, /DTSTART:20270214T043000Z\r\nDTEND:20270214T073000Z/);
  assert.match(ics, /SUMMARY:AI\\, Night\\; live/);
  assert.equal(ics.split("\r\n").filter((l) => l === "END:VEVENT").length, 1); // text can't inject lines
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line);
  const url = new URL(googleCalendarUrl(event));
  assert.equal(url.searchParams.get("dates"), "20270214T043000Z/20270214T073000Z");
});

test("telegram: commands anywhere, plain questions only in private", () => {
  const update = (text: string, type = "private") => ({ message: { text, chat: { id: 5, type } } });
  assert.deepEqual(parseUpdate(update("/ask@club_bot any talks?", "group")), { chatId: 5, command: "ask", text: "any talks?" });
  assert.deepEqual(parseUpdate(update("any talks?")), { chatId: 5, command: null, text: "any talks?" });
  assert.equal(parseUpdate(update("hello all", "group")), null);
  assert.equal(parseUpdate({}), null);
  assert.equal(fullLinks("See /events/ai-night.", "https://club.test"), "See https://club.test/events/ai-night.");
});
