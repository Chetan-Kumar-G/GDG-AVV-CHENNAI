// Runs the data layer against the local Firestore emulator. Skipped without it.
//   firebase emulators:exec --only firestore --project demo-local "npm test"
import { test } from "node:test";
import assert from "node:assert/strict";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../src/lib/db/firestore.ts";
import * as users from "../src/lib/db/users.ts";
import * as events from "../src/lib/db/events.ts";
import * as tasks from "../src/lib/db/tasks.ts";
import { getAvatar, saveAvatar } from "../src/lib/db/avatars.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";
const run = Date.now().toString(36); // keeps repeat runs apart
const mail = (n: string) => `${n}.${run}@x.test`;

test("users: emails and Google ids stay unique, and locks follow changes", { skip }, async () => {
  const a = await users.createUser({ name: "Ann", email: mail("a/b"), firebaseUid: `g-${run}` });
  await assert.rejects(users.createUser({ name: "Dup", email: mail("a/b") }), users.EmailTakenError);
  await assert.rejects(users.createUser({ name: "Dup", email: mail("z"), firebaseUid: `g-${run}` }), users.EmailTakenError);
  assert.equal((await users.findByEmail(mail("a/b")))?.id, a.id);
  assert.ok((await users.getUser(a.id))?.createdAt instanceof Date);

  await users.updateUser(a.id, { email: mail("new"), firebaseUid: null }, { bumpSession: true });
  assert.equal(await users.findByEmail(mail("a/b")), null);
  assert.equal(await users.findByFirebaseUid(`g-${run}`), null);
  assert.equal((await users.findByEmail(mail("new")))?.sessionVersion, 1);
  assert.equal(await users.updateUser(a.id, { name: "No" }, { when: () => false }), false);

  await saveAvatar(a.id, "image/jpeg", Buffer.from([1, 2, 3]));
  assert.deepEqual([...(await getAvatar(a.id))!.data], [1, 2, 3]);
  await users.deleteUser(a.id);
  assert.equal(await users.findByEmail(mail("new")), null);
  assert.equal(await getAvatar(a.id), undefined);
});

test("users: two admins demoting each other at once leaves one", { skip }, async () => {
  // Start from a club with exactly these two admins.
  for (const u of await users.listByRole("admin")) await users.deleteUser(u.id);
  const [a, b] = await Promise.all(["p", "q"].map((n) => users.createUser({ name: n, email: mail(n), role: "admin" })));
  const results = await Promise.allSettled([a, b].map((u) => users.updateUser(u.id, { role: "member" }, { keepAdmin: true })));
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
  assert.equal((await users.listByRole("admin")).length, 1);
});

test("events and tasks: unique slugs, and deleting cleans up", { skip }, async () => {
  const data = {
    title: "T", kind: "Talk" as const, status: "published" as const, summary: "", description: "", venue: "",
    startsAt: new Date(), endsAt: null, posterUrl: "", registrationUrl: "", lead: null, createdBy: null,
  };
  const one = await events.createEvent(data, `talk-${run}`);
  const two = await events.createEvent(data, `talk-${run}`);
  const slugs = [(await events.getEvent(one))!.slug, (await events.getEvent(two))!.slug];
  assert.equal(new Set(slugs).size, 2);
  assert.equal((await events.findEventBySlug(slugs[1]))?.id, two);
  assert.ok((await events.listEvents(["published"])).some((e) => e.id === one));

  await events.eventVector(one).set({ embedding: FieldValue.vector([1, 0, 0]), hash: "h" });
  const near = await db().collection("eventVectors").findNearest({ vectorField: "embedding", queryVector: [1, 0, 0], limit: 1, distanceMeasure: "COSINE" }).get();
  assert.equal(near.size, 1);
  await events.updateEvent(one, { status: "draft" });
  assert.equal((await events.eventVector(one).get()).exists, false);

  await tasks.createTask({ eventId: one, title: "x", notes: "", assignee: "someone", dueAt: null, createdBy: "me" });
  const ids = [one, two, ...Array.from({ length: 40 }, (_, i) => `none${i}`)];
  assert.equal((await tasks.listTasksForEvents(ids)).length, 1);
  await events.deleteEvent(one);
  await events.deleteEvent(two);
  assert.equal((await tasks.listEventTasks(one)).length, 0);
  assert.equal(await events.findEventBySlug(slugs[0]), null);
});
