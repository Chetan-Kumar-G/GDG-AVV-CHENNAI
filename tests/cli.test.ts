import { test } from "node:test";
import assert from "node:assert/strict";
import * as cli from "../src/lib/db/cli.ts";
import { clean, dashboard, page, siteAddress, until } from "../cli/gdg.mjs";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("text from the website can't control the terminal", () => {
  assert.equal(clean("Team\x1b[2J\x1b]0;x\x07 \u202eRed"), "Team[2J]0;x Red");
  assert.deepEqual(clean({ teams: [{ name: "a\rb\nc" }] }), { teams: [{ name: "ab c" }] });
});

test("the token only travels over https or to this computer", () => {
  assert.equal(siteAddress("https://example.test/path"), "https://example.test");
  assert.equal(siteAddress("http://localhost:3000"), "http://localhost:3000");
  assert.throws(() => siteAddress("http://example.test"));
});

test("the dashboard shows events, team and time left", () => {
  assert.equal(until("2027-01-02T03:00:00Z", Date.parse("2027-01-01T00:00:00Z")), "1d 3h");
  const event = { title: "Hack Day", slug: "hack-day", kind: "Hackathon", venue: "Lab", startsAt: "2027-01-02T00:00:00Z", ends: "2027-01-02T06:00:00Z", status: "going", team: "Rockets", seat: "A1", going: 4, capacity: 10, teams: [], resultsAt: null, results: "" };
  const text = dashboard({ name: "Asha", events: [event], contests: [] }, Date.parse("2027-01-01T00:00:00Z")).replace(/\x1b\[[\d;]*m/g, "");
  for (const part of ["Hi Asha", "Hack Day", "starts in 1d 0h", "team Rockets", "seat A1", "4/10 seats"]) assert.ok(text.includes(part), part);
});

test("a terminal gets a token only after approval, and only once", { skip }, async () => {
  const { deviceCode, userCode } = await cli.startLogin();
  assert.equal((await cli.claimLogin(deviceCode)).status, "pending");
  assert.equal(await cli.approveLogin("ZZZZ-ZZZZ", "user1", 0), false);
  assert.equal(await cli.approveLogin(userCode.toLowerCase().replace("-", " "), "user1", 3), true);
  assert.equal(await cli.approveLogin(userCode, "user2", 0), false);
  const answer = await cli.claimLogin(deviceCode);
  assert.ok(answer.status === "ok");
  assert.equal((await cli.claimLogin(deviceCode)).status, "expired");
  assert.deepEqual(await cli.readToken(answer.token), { userId: "user1", sv: 3, write: true });
  assert.equal(await cli.readToken(answer.token, Date.now() + 31 * 86400_000), null);
  await cli.removeUserCli("user1");
  assert.equal(await cli.readToken(answer.token), null);
});

test("codes expire", { skip }, async () => {
  const { deviceCode, userCode } = await cli.startLogin();
  const later = Date.now() + 11 * 60_000;
  assert.equal(await cli.approveLogin(userCode, "user1", 0, later), false);
  assert.equal((await cli.claimLogin(deviceCode, later)).status, "expired");
});

test("a page numbers its buttons and marks bold text", () => {
  const text = page({ title: "Events", lines: ["**Hi**", { text: "soon", tone: "warn" }], options: [{ label: "Hack Day", go: ["event", "hack-day"] }, { label: "Site", url: "https://x.test" }] }).replace(/\x1b\[[\d;]*m/g, "");
  for (const part of ["Events", "Hi", "soon", " 1  Hack Day", " 2  Site ↗"]) assert.ok(text.includes(part), part);
});
