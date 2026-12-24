import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleGroups } from "../src/lib/features.ts";
import { scrub } from "../src/lib/scrub.ts";
import { checklist } from "../src/lib/setup.ts";
import { backupLines, restoreLines } from "../src/lib/db/backup.ts";
import { db } from "../src/lib/db/firestore.ts";
import { noteError } from "../src/lib/db/errors.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("switched-off pages leave the menu, and an empty group goes too", () => {
  const groups = visibleGroups(["learn", "resources", "ask", "polls"]);
  assert.deepEqual(groups.map((g) => g.title), ["Get involved", "Club life"]);
  assert.ok(!groups[0].items.some((i) => i.key === "polls"));
});

test("stored errors carry no addresses, ids or numbers", () => {
  const text = scrub(new Error("no user a.b@x.edu id Ab3dEf6hIj9kLm2nOp5q at https://x.test/?key=1 phone +91 98765 43210\n  denied"));
  assert.equal(text, "Error: no user [email] id [id] at [link] phone [number] denied");
});

test("the checklist says what is missing", () => {
  const items = checklist({ CRON_SECRET: "x" }, { contactEmail: "gdg@yourcollege.edu", teamSize: 1, upcoming: 0, lastBackup: undefined, alerts: false, autoBackup: false });
  const done = items.filter((i) => i.done).map((i) => i.title);
  assert.deepEqual(done, ["Daily reminders", "Team page"]);
});

test("a backup restores what it held, without password hashes", { skip }, async () => {
  const ref = db().collection("users").doc(`backup${Date.now()}`);
  await ref.set({ name: "Back Up", passwordHash: "secret-hash", at: new Date("2026-01-02T03:04:05Z"), photo: Buffer.from("hi") });
  const lines: string[] = [];
  for await (const line of backupLines()) lines.push(line);
  const mine = lines.filter((l) => l.includes(ref.id));
  assert.equal(mine.length, 1);
  assert.ok(!mine[0].includes("secret-hash"));
  await ref.delete();
  assert.equal(await restoreLines(mine), 1);
  const back = (await ref.get()).data()!;
  assert.equal(back.at.toDate().toISOString(), "2026-01-02T03:04:05.000Z");
  assert.equal(back.photo.toString(), "hi");
  await ref.delete();
});

test("one alert an hour for the same error", { skip }, async () => {
  const message = `boom ${Date.now()}`;
  const now = new Date();
  assert.equal(await noteError("test", message, now), true);
  assert.equal(await noteError("test", message, now), false);
  assert.equal(await noteError("test", message, new Date(now.getTime() + 2 * 3600_000)), true);
});
