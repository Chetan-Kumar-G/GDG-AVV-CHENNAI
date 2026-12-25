import { test } from "node:test";
import assert from "node:assert/strict";
import { flagMatches, hashFlag, parseHints, phaseOf, pointsFor, safeFileName, scoreboard, type Challenge, type Team } from "../src/lib/ctf.ts";
import * as data from "../src/lib/db/ctf.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const at = (m: number) => new Date(Date.UTC(2027, 0, 1, 10, m));

test("flags are stored hashed and matched exactly", () => {
  const c = hashFlag("flag{Hello}");
  assert.ok(!c.flagHash.includes("flag"));
  assert.equal(flagMatches(c, "  flag{Hello} "), true);
  assert.equal(flagMatches(c, "flag{hello}"), false);
});

test("phases, decaying points, hints and file names", () => {
  const c = { startsAt: at(0), endsAt: at(60), freezeMinutes: 10 };
  assert.deepEqual([-1, 0, 49, 50, 60].map((m) => phaseOf(c, at(m))), ["upcoming", "running", "running", "frozen", "ended"]);
  const p = { points: 500, minPoints: 100, decay: 4 };
  assert.deepEqual([0, 1, 3, 5, 50].map((n) => pointsFor(p, n)), [500, 500, 300, 100, 100]);
  assert.equal(pointsFor({ ...p, decay: 0 }, 50), 500);
  assert.deepEqual(parseHints("20 | Look closer\n\nJust free"), [{ cost: 20, text: "Look closer" }, { cost: 0, text: "Just free" }]);
  assert.equal(safeFileName('../..\\a"b\r\n.zip'), "_.._a_b_.zip");
});

test("the scoreboard ranks, takes off hints, freezes and drops disqualified teams", () => {
  const team = (id: string, banned = false) => ({ id, name: id, banned }) as Team;
  const challenge = { id: "c1", visible: true, points: 100, minPoints: 100, decay: 0 } as Challenge;
  const two = { ...challenge, id: "c2" };
  const solves = [
    { teamId: "a", challengeId: "c1", userId: "u", at: at(1) },
    { teamId: "b", challengeId: "c1", userId: "u", at: at(2) },
    { teamId: "b", challengeId: "c2", userId: "u", at: at(30) },
    { teamId: "x", challengeId: "c2", userId: "u", at: at(3) },
  ];
  const unlocks = [{ teamId: "a", challengeId: "c1", index: 0, cost: 10, at: at(1) }];
  const run = (until?: Date) => scoreboard([team("a"), team("b"), team("x", true)], [challenge, two], solves, unlocks, until).rows.map((r) => [r.teamId, r.score, r.bloods]);
  assert.deepEqual(run(), [["b", 200, 1], ["a", 90, 1]]);
  assert.deepEqual(run(at(10)), [["b", 100, 0], ["a", 90, 1]]);
});

test("one team each, teams have a size limit, and a solve counts once", { skip }, async () => {
  const ctf = `ctf${Date.now()}`;
  assert.equal(await data.createTeam(ctf, "cap", "Rockets"), undefined);
  assert.equal(await data.createTeam(ctf, "cap", "Other"), "You're already on a team.");
  assert.equal(await data.createTeam(ctf, "eve", "rockets"), "That team name is taken.");
  const team = (await data.teamOf(ctf, "cap"))!;
  assert.equal(await data.joinTeam(ctf, "mate", "wrong", 2), "No team has that code.");
  assert.equal(await data.joinTeam(ctf, "mate", team.code, 2), undefined);
  assert.equal(await data.joinTeam(ctf, "third", team.code, 2), "That team is full.");
  const solve = { teamId: team.id, challengeId: "c", userId: "cap", at: new Date() };
  const results = await Promise.all([data.addSolve(ctf, solve), data.addSolve(ctf, { ...solve, userId: "mate" })]);
  assert.deepEqual(results.sort(), [false, true]);
  await data.removeUserCtf("mate");
  assert.deepEqual((await data.teamOf(ctf, "cap"))!.memberIds, ["cap"]);
  await data.deleteContest(ctf);
  assert.equal((await data.listSolves(ctf)).length + (await data.listTeams(ctf)).length, 0);
});
