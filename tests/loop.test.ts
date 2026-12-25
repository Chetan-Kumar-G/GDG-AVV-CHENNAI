import { test } from "node:test";
import assert from "node:assert/strict";
import { createPublicKey, verify } from "node:crypto";
import { resultsOut, timeLeft } from "../src/lib/countdown.ts";
import { allowedEndpoint, authorizationFor, vapidKeys } from "../src/lib/push-core.ts";
import * as news from "../src/lib/db/newsletter.ts";
import * as push from "../src/lib/db/push.ts";

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : "needs the Firestore emulator";

test("countdowns split into days to seconds and stop at zero", () => {
  assert.deepEqual(timeLeft(90_061_000, 0), { days: 1, hours: 1, minutes: 1, seconds: 1 });
  assert.deepEqual(timeLeft(0, 5000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
  assert.equal(resultsOut(null), false);
  assert.equal(resultsOut(new Date(1000), 999), false);
  assert.equal(resultsOut(new Date(1000), 1000), true);
});

test("push requests are signed, and only real push services are called", () => {
  const keys = vapidKeys("a-secret");
  assert.equal(keys.publicKey, vapidKeys("a-secret").publicKey);
  assert.notEqual(keys.publicKey, vapidKeys("another").publicKey);
  assert.equal(Buffer.from(keys.publicKey, "base64url").length, 65);
  const header = authorizationFor("https://fcm.googleapis.com/fcm/send/abc", keys, "https://example.test", 0);
  const [head, claims, signature] = header.slice("vapid t=".length).split(", ")[0].split(".");
  assert.equal(JSON.parse(Buffer.from(claims, "base64url").toString()).aud, "https://fcm.googleapis.com");
  assert.ok(verify("sha256", Buffer.from(`${head}.${claims}`), { key: createPublicKey(keys.key), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));

  assert.equal(allowedEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(allowedEndpoint("https://web.push.apple.com/abc"), true);
  for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.test/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", 5])
    assert.equal(allowedEndpoint(bad), false, String(bad));
});

test("alert choices: per event or all news, and nothing kept once both are off", { skip }, async () => {
  const endpoint = `https://fcm.googleapis.com/fcm/send/${Date.now()}`;
  const event = `evt${Date.now()}`;
  await push.setChoice(endpoint, event, true);
  assert.equal((await push.listTargets(event)).some((s) => s.endpoint === endpoint), true);
  assert.equal((await push.listTargets(null)).some((s) => s.endpoint === endpoint), false);
  await push.setChoice(endpoint, null, true);
  await push.setChoice(endpoint, event, false);
  assert.equal((await push.listTargets(event)).filter((s) => s.endpoint === endpoint).length, 1);
  await push.setChoice(endpoint, null, false);
  assert.equal(await push.getSub(endpoint), null);
});

test("newsletter: confirmed addresses only, sent once each, resumed after the daily limit", { skip }, async () => {
  for (const r of await news.activeReaders()) await news.removeReader(r.email);
  const tokens = [];
  for (const name of ["a", "b", "c"]) tokens.push((await news.addReader(`${name}@x.test`))!);
  await news.addReader("never-confirmed@x.test");
  for (const t of tokens) assert.equal(await news.confirmReader(t), true);
  assert.equal(await news.addReader("A@x.test"), null);
  assert.equal(await news.confirmReader("nonsense"), false);

  await news.addMailing("Hello", "The first issue.");
  const got: string[] = [];
  const send = async (to: news.Reader) => Boolean(got.push(to.email));
  assert.equal(await news.sendBatch(send, 2), 2);
  assert.equal(await news.sendBatch(send, 2), 1);
  assert.equal(await news.sendBatch(send, 2), 0);
  assert.deepEqual(got.sort(), ["a@x.test", "b@x.test", "c@x.test"]);
  assert.equal(await news.removeReaderByToken(tokens[0]), true);
  assert.equal((await news.activeReaders()).length, 2);
});

test("newsletter: one bad address neither blocks the rest nor the next issue", { skip }, async () => {
  for (const r of await news.activeReaders()) await news.removeReader(r.email);
  for (const name of ["p", "q", "r"]) await news.confirmReader((await news.addReader(`${name}@x.test`))!);
  const bad = (await news.activeReaders())[0].email;
  await news.addMailing("Second", "The second issue.");
  const got: string[] = [];
  const send = async (to: news.Reader) => to.email !== bad && Boolean(got.push(to.email));
  for (let run = 0; run < 5; run++) await news.sendBatch(send);
  assert.equal(got.length, 2);
  assert.equal((await news.listMailings())[0].done, true);
});
