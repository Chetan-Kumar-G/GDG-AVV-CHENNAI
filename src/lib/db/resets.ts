// "Forgot password" links. Only a hash of each token is stored, so reading the database
// doesn't give anyone a working link. A link works once, for one hour.
import { createHash, randomBytes } from "node:crypto";
import { db } from "./firestore.ts";

const resets = () => db().collection("passwordResets");
const ref = (token: string) => resets().doc(createHash("sha256").update(token).digest("hex"));

export const RESET_MINUTES = 60;

export async function createReset(userId: string, sessionVersion: number) {
  const token = randomBytes(32).toString("base64url");
  await ref(token).set({ userId, sv: sessionVersion, expires: new Date(Date.now() + RESET_MINUTES * 60_000) });
  return token;
}

/** Uses a link up. Returns whose it was, or null if it is unknown, used or too old. */
export async function takeReset(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  return db().runTransaction(async (tx) => {
    const doc = ref(token);
    const data = (await tx.get(doc)).data();
    if (!data) return null;
    tx.delete(doc);
    return data.expires.toDate() > new Date() ? { userId: data.userId as string, sv: data.sv as number } : null;
  });
}
