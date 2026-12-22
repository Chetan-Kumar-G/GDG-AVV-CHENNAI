import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { generateTempPassword, isStrongPassword } from "../src/lib/auth/password.ts";
import { verifyGoogleIdToken } from "../src/lib/auth/firebase-token.ts";
import { pickClientIp } from "../src/lib/client-ip.ts";
import { toCsv } from "../src/lib/csv.ts";
import { sniffImage } from "../src/lib/image.ts";

test("first passwords are random and strong", () => {
  const made = Array.from({ length: 200 }, () => generateTempPassword());
  assert.equal(new Set(made).size, 200);
  assert.ok(made.every(isStrongPassword));
});

test("a visitor can't choose the rate-limit address", () => {
  const h = (m: Record<string, string>) => (n: string) => m[n] ?? null;
  assert.equal(pickClientIp(h({ "x-forwarded-for": "6.6.6.6, 10.0.0.9" }), false), "10.0.0.9");
  assert.equal(pickClientIp(h({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "10.0.0.9" }), true), "10.0.0.9");
});

test("CSV cells can't become spreadsheet formulas", () => {
  assert.equal(toCsv([["=1+1", 'a"b', "plain"]]), `"'=1+1","a""b","plain"`);
  assert.equal(toCsv([["+91 90000 00000", "+1+1"]]), `"+91 90000 00000","'+1+1"`);
});

test("uploads are recognised by content", () => {
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0])), "image/jpeg");
  assert.equal(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>")), null);
});

test("Google tokens: only fresh, verified, correctly signed ones", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const now = Math.floor(Date.now() / 1000);
  const make = (claims: Record<string, unknown> = {}, key = privateKey, aud = "demo") =>
    new SignJWT({ email: "A@x.edu", email_verified: true, auth_time: now, firebase: { sign_in_provider: "google.com" }, ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "k" })
      .setIssuer(`https://securetoken.google.com/${aud}`)
      .setAudience(aud)
      .setSubject("uid1")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(key);
  const check = async (t: Promise<string>) => verifyGoogleIdToken(await t, "demo", async () => publicKey);

  assert.equal((await check(make()))?.email, "a@x.edu");
  assert.equal(await check(make({ email_verified: false })), null);
  assert.equal(await check(make({ firebase: { sign_in_provider: "password" } })), null);
  assert.equal(await check(make({ auth_time: now - 3600 })), null);
  assert.equal(await check(make({}, other.privateKey)), null);
  assert.equal(await check(make({}, privateKey, "someone-else")), null);
});
