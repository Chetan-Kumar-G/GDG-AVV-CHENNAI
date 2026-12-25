// Signing a terminal in: it shows a short code, the person approves it in their browser, and the
// terminal gets a read-only token. Only hashes of codes and tokens are stored.
import { createHash, randomBytes, randomInt } from "node:crypto";
import { db } from "./firestore.ts";

export const LOGIN_MINUTES = 10;
export const TOKEN_DAYS = 30;
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ23456789"; // nothing that reads two ways, and no words

const logins = () => db().collection("cliLogins");
const tokens = () => db().collection("cliTokens");
const hash = (v: string) => createHash("sha256").update(v).digest("hex");

/** "bcdf 2345" and "BCDF-2345" are the same code. */
export const tidyCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

export async function startLogin(now = Date.now()) {
  const old = await logins().where("expires", "<", now).limit(20).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  const deviceCode = randomBytes(32).toString("hex");
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  await logins().doc(hash(deviceCode)).set({ code: hash(code), expires: now + LOGIN_MINUTES * 60_000, userId: null, sv: 0 });
  return { deviceCode, userCode: `${code.slice(0, 4)}-${code.slice(4)}` };
}

export async function approveLogin(userCode: string, userId: string, sv: number, now = Date.now()) {
  const found = (await logins().where("code", "==", hash(tidyCode(userCode))).limit(1).get()).docs[0];
  if (!found) return false;
  return db().runTransaction(async (tx) => {
    const data = (await tx.get(found.ref)).data();
    if (!data || data.userId || data.expires < now) return false;
    tx.update(found.ref, { userId, sv });
    return true;
  });
}

/** The terminal asks until the code is approved. The token is handed out once. */
export async function claimLogin(deviceCode: string, now = Date.now()): Promise<{ status: "pending" | "expired" } | { status: "ok"; token: string }> {
  const ref = logins().doc(hash(deviceCode));
  return db().runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    if (!data || data.expires < now) return { status: "expired" as const };
    if (!data.userId) return { status: "pending" as const };
    const token = randomBytes(32).toString("base64url");
    tx.delete(ref);
    tx.set(tokens().doc(hash(token)), { userId: data.userId, sv: data.sv, write: true, createdAt: new Date(now), expires: now + TOKEN_DAYS * 86400_000 });
    return { status: "ok" as const, token };
  });
}

export async function readToken(token: string, now = Date.now()) {
  const data = token ? (await tokens().doc(hash(token)).get()).data() : undefined;
  // Terminals connected before they could make changes stay read-only until they sign in again.
  return data && data.expires > now ? { userId: data.userId as string, sv: data.sv as number, write: data.write === true } : null;
}
export const revokeToken = async (token: string) => void (await tokens().doc(hash(token)).delete());

const userTokens = async (userId: string) => (await tokens().where("userId", "==", userId).get()).docs;
export const countTerminals = async (userId: string, now = Date.now()) => (await userTokens(userId)).filter((d) => d.data().expires > now).length;
export async function removeUserCli(userId: string) {
  await Promise.all((await userTokens(userId)).map((d) => d.ref.delete()));
}
