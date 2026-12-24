import { createHash } from "node:crypto";
import { db, fromDocs } from "./firestore.ts";

export type SiteError = { id: string; where: string; message: string; count: number; at: Date };

const col = () => db().collection("errors");
const HOUR = 60 * 60 * 1000;
const DAILY_ALERTS = 20;

/** Counts an error. True when it is worth an alert: once an hour per error, 20 a day in all. */
export async function noteError(where: string, message: string, now = new Date()) {
  const ref = col().doc(createHash("sha256").update(`${where}\n${message}`).digest("hex").slice(0, 32));
  const budget = db().collection("settings").doc("alerts");
  return db().runTransaction(async (tx) => {
    const [seen, spent] = [(await tx.get(ref)).data(), (await tx.get(budget)).data()];
    const day = now.toISOString().slice(0, 10);
    const sent = spent?.day === day ? (spent.sent as number) : 0;
    const quiet = seen?.alertedAt && now.getTime() - seen.alertedAt.toDate().getTime() < HOUR;
    const alert = !quiet && sent < DAILY_ALERTS;
    tx.set(ref, { where, message, count: (seen?.count ?? 0) + 1, at: now, ...(alert ? { alertedAt: now } : {}) }, { merge: true });
    if (alert) tx.set(budget, { day, sent: sent + 1 });
    return alert;
  });
}

export const listErrors = async () => fromDocs<SiteError>((await col().orderBy("at", "desc").limit(20).get()).docs);

export async function clearErrors() {
  const batch = db().batch();
  (await col().limit(400).get()).docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}
