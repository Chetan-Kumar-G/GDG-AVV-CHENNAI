// Email newsletter: people confirm by email before anything is sent to them.
import { createHash, randomBytes } from "node:crypto";
import { db, fromDocs } from "./firestore.ts";

export type Reader = { id: string; email: string; status: "pending" | "active"; token: string };
export type Mailing = { id: string; subject: string; body: string; cursor: string; sent: number; done: boolean; stalls: number; lockedUntil: number; createdAt: Date };

const readers = () => db().collection("newsletter");
const mailings = () => db().collection("mailings");
const ref = (email: string) => readers().doc(createHash("sha256").update(email.toLowerCase()).digest("hex"));
const byToken = async (token: string) => (/^[a-f0-9]{48}$/.test(token) ? (await readers().where("token", "==", token).limit(1).get()).docs[0] : undefined);

/** Returns the link's token, or null if this address is already confirmed. */
export async function addReader(email: string) {
  return db().runTransaction(async (tx) => {
    const data = (await tx.get(ref(email))).data();
    if (data?.status === "active") return null;
    const token = (data?.token as string) ?? randomBytes(24).toString("hex");
    tx.set(ref(email), { email: email.toLowerCase(), status: "pending", token, createdAt: new Date() });
    return token;
  });
}
export async function confirmReader(token: string) {
  const doc = await byToken(token);
  if (!doc) return false;
  await doc.ref.update({ status: "active" });
  return true;
}
export async function removeReaderByToken(token: string) {
  const doc = await byToken(token);
  if (!doc) return false;
  await doc.ref.delete();
  return true;
}
export const removeReader = async (email: string) => void (await ref(email).delete());
export const getReader = async (email: string) => (await ref(email).get()).data() as Omit<Reader, "id"> | undefined;
export const activeReaders = async () => fromDocs<Reader>((await readers().where("status", "==", "active").get()).docs).sort((a, b) => a.id.localeCompare(b.id));

export const addMailing = async (subject: string, body: string) =>
  void (await mailings().add({ subject, body, cursor: "", sent: 0, done: false, stalls: 0, lockedUntil: 0, createdAt: new Date() }));
export const listMailings = async () => fromDocs<Mailing>((await mailings().get()).docs).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

/**
 * Sends the next part of the oldest unfinished mailing, at most `max` emails (the free email plan
 * has a daily limit). Only one run works on it at a time, and it never goes back over anyone.
 */
export async function sendBatch(send: (to: Reader, m: Mailing) => Promise<boolean>, max = 250, now = Date.now()) {
  const open = (await listMailings()).filter((m) => !m.done).at(-1);
  if (!open) return 0;
  const doc = mailings().doc(open.id);
  const mine = await db().runTransaction(async (tx) => {
    const data = (await tx.get(doc)).data()!;
    if (data.done || data.lockedUntil > now) return null;
    tx.update(doc, { lockedUntil: now + 10 * 60_000 });
    return data as Omit<Mailing, "id">;
  });
  if (!mine) return 0;
  const waiting = (await activeReaders()).filter((r) => r.id > mine.cursor);
  let { cursor } = mine;
  let sent = 0;
  let misses = 0; // failures in a row
  for (const reader of waiting.slice(0, max)) {
    if (!(await send(reader, open))) {
      if (++misses === 3) break; // the daily limit or an outage, not one bad address
      continue;
    }
    misses = 0; // whoever failed before this one is passed over
    cursor = reader.id;
    sent += 1;
    await doc.update({ cursor, sent: mine.sent + sent });
  }
  // Addresses still failing at the end are tried on three runs, then given up on.
  const stalls = sent || !misses ? 0 : mine.stalls + 1;
  await doc.update({ lockedUntil: 0, stalls, done: (!misses && waiting.length <= max) || stalls >= 3 });
  return sent;
}
