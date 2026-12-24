import { test } from "node:test";
import assert from "node:assert/strict";
import * as data from "../src/lib/db/activities.ts";
import { addPhoto, getPhoto, prunePhotos } from "../src/lib/db/photos.ts";
import { questionsOpen } from "../src/lib/events.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("questions are open only around the event", () => {
  const event = { status: "published", startsAt: "2026-10-10T10:00:00Z", endsAt: "2026-10-10T12:00:00Z" };
  const at = (iso: string) => questionsOpen(event, Date.parse(iso));
  assert.equal(at("2026-10-08T10:00:00Z"), false);
  assert.equal(at("2026-10-10T11:00:00Z"), true);
  assert.equal(at("2026-10-12T12:00:00Z"), false);
  assert.equal(questionsOpen({ ...event, status: "draft" }, Date.parse("2026-10-10T11:00:00Z")), false);
});

test("money adds up", () => {
  assert.deepEqual(data.totals([{ kind: "received", amount: 500 }, { kind: "spent", amount: 700 }]), { received: 500, spent: 700, balance: -200 });
});

test("one vote per person, ticks stay in range, deleting an account clears both", { skip }, async () => {
  const event = `evt${Date.now()}`;
  await data.addQuestion(event, "asker", "Will slides be shared?");
  const q = (await data.listQuestions(event))[0];
  await data.setVote(q.id, event, "fan", true);
  await data.setVote(q.id, event, "fan", true);
  assert.deepEqual((await data.listQuestions(event))[0].votes, ["fan"]);
  assert.equal(await data.setVote(q.id, "another-event", "fan", false), false);

  await data.addTrack("Jam", ["one", "two"]);
  const track = (await data.listTracks()).at(-1)!;
  await data.saveProgress(track.id, "fan", [0, 1, 1, 9]);
  assert.deepEqual((await data.listProgress("fan")).get(track.id), [0, 1]);
  assert.deepEqual(await data.trackCounts(track), { started: 1, finished: 1 });

  await data.removeUserActivities("fan");
  assert.deepEqual((await data.listQuestions(event))[0].votes, []);
  assert.equal((await data.listProgress("fan")).size, 0);
});

test("photos dropped from an event are deleted", { skip }, async () => {
  const event = `pic${Date.now()}`;
  const [keep, drop] = [await addPhoto(event, "image/jpeg", Buffer.from("a")), await addPhoto(event, "image/jpeg", Buffer.from("b"))];
  await prunePhotos(event, [keep]);
  assert.ok(await getPhoto(keep.split("/").pop()!));
  assert.equal(await getPhoto(drop.split("/").pop()!), undefined);
});
