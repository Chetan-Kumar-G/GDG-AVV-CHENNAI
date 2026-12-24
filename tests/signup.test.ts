import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSignup } from "../src/lib/registration.ts";
import { summarise } from "../src/lib/insights.ts";
import * as events from "../src/lib/db/events.ts";
import * as rsvps from "../src/lib/db/rsvps.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const run = Date.now().toString(36);

test("sign-up form: every question is required and team codes are checked", () => {
  const rules = { questions: ["Roll number"], teamSize: 3 };
  assert.ok("error" in parseSignup({ agree: "on", teamMode: "create", teamName: "Ants" }, rules));
  assert.ok("error" in parseSignup({ agree: "on", q0: "7", teamMode: "join", teamCode: "abc" }, rules));
  assert.deepEqual(parseSignup({ agree: "on", q0: " 7 ", teamMode: "join", teamCode: "abcd23" }, rules), {
    signup: { answers: [{ q: "Roll number", a: "7" }], team: { mode: "join", code: "ABCD23" } },
  });
  assert.deepEqual(parseSignup({ agree: "on", q0: "7" }, rules, true), { signup: { answers: [{ q: "Roll number", a: "7" }] } });
  assert.deepEqual(parseSignup({ agree: "on" }, { questions: [], teamSize: 0 }), { signup: { answers: [] } });
});

test("insights: turnout counts, ratings and money are added up", () => {
  const start = new Date("2026-01-01T10:00:00Z");
  const r = { eventId: "e", status: "going", rating: null, checkedInAt: null };
  const { rows, totals } = summarise(
    [{ id: "e", title: "E", slug: "e", startsAt: start, endsAt: null }],
    [{ ...r, userId: "a", checkedInAt: start, rating: 4 }, { ...r, userId: "b" }, { ...r, userId: "c", status: "waitlist" }],
    [{ eventId: "e", amount: 9900, status: "paid" }, { eventId: "e", amount: 9900, status: "created" }]
  );
  assert.deepEqual([rows[0].going, rows[0].attended, rows[0].rating, rows[0].revenue], [2, 1, "4.0", 99]);
  assert.equal(totals.people, 1);
});

test("teams: the size limit holds when people join at once", { skip }, async () => {
  const id = await events.createEvent(
    {
      title: "Hack", kind: "Hackathon", status: "published", summary: "", description: "", venue: "",
      startsAt: new Date(), endsAt: null, posterUrl: "", registrationUrl: "", lead: null, createdBy: null, teamSize: 2,
    },
    `hack-${run}`
  );
  assert.equal(await rsvps.joinEvent(id, "solo"), "no-team");
  assert.equal(await rsvps.joinEvent(id, "a", { answers: [], team: { mode: "create", name: "Ants" } }), "going");
  const code = (await rsvps.getRsvp(id, "a"))!.teamId!.split("_")[1];
  const join = { answers: [{ q: "Roll", a: "1" }], team: { mode: "join" as const, code } };
  const results = await Promise.all(["b", "c"].map((u) => rsvps.joinEvent(id, u, join)));
  assert.deepEqual([...results].sort(), ["going", "team-full"]);
  assert.equal(await rsvps.joinEvent(id, "d", { answers: [], team: { mode: "join", code: "ZZZZZZ" } }), "bad-team");
  assert.equal((await events.getEvent(id))!.goingCount, 2);

  const [r] = await rsvps.listEventRsvps(id);
  assert.equal(await rsvps.claimTicketMail(r.id), "going");
  assert.equal(await rsvps.claimTicketMail(r.id), null); // only once
});

test("nobody signs up without agreeing to the rules", () => {
  assert.ok("error" in parseSignup({}, { questions: [], teamSize: 0 }));
});
