// Certificates for the people who ran an event, and the club's equipment.
import { randomBytes } from "node:crypto";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export const CERT_ROLES = ["Volunteer", "Speaker", "Organiser"] as const;
export type CertRole = (typeof CERT_ROLES)[number];
// Won at judging. Given from the results, never picked by hand.
export const PLACE_ROLES = ["1st place", "2nd place", "3rd place"] as const;
export type PlaceRole = (typeof PLACE_ROLES)[number];
export type RoleCert = { id: string; eventId: string; userId: string; role: CertRole | PlaceRole; createdAt: Date };
export type Loan = { userId: string; name: string; since: string; due: string };
export type Item = { id: string; name: string; note: string; loan: Loan | null; createdAt: Date };

const certs = () => db().collection("roleCerts");
const items = () => db().collection("equipment");

export const getRoleCert = async (id: string) => fromDoc<RoleCert>(await certs().doc(id).get());
export const listUserRoleCerts = async (userId: string) => fromDocs<RoleCert>((await certs().where("userId", "==", userId).get()).docs);
export const listEventRoleCerts = async (eventId: string) => fromDocs<RoleCert>((await certs().where("eventId", "==", eventId).get()).docs);

/** Gives each person one certificate for that role. Returns how many are new. */
export async function giveCerts(eventId: string, userIds: string[], role: CertRole | PlaceRole) {
  const have = new Set((await listEventRoleCerts(eventId)).filter((c) => c.role === role).map((c) => c.userId));
  const fresh = [...new Set(userIds)].filter((u) => !have.has(u));
  await Promise.all(
    // The same shape of address as attendance certificates.
    fresh.map((userId) => certs().doc(randomBytes(16).toString("base64url")).set({ eventId, userId, role, createdAt: new Date() }))
  );
  return fresh.length;
}
export const removeRoleCert = async (id: string, eventId: string) => {
  if ((await certs().doc(id).get()).data()?.eventId === eventId) await certs().doc(id).delete();
};

export const listItems = async () => fromDocs<Item>((await items().get()).docs).sort((a, b) => a.name.localeCompare(b.name));
export const addItem = async (name: string, note: string) => void (await items().add({ name, note, loan: null, createdAt: new Date() }));
export const removeItem = async (id: string) => void (await items().doc(id).delete());
export const returnItem = async (id: string) => void (await items().doc(id).update({ loan: null }));

/** False if it is gone or someone already has it. */
export async function lendItem(id: string, loan: Loan) {
  return db().runTransaction(async (tx) => {
    const ref = items().doc(id);
    const item = fromDoc<Item>(await tx.get(ref));
    if (!item || item.loan) return false;
    tx.update(ref, { loan });
    return true;
  });
}

/** When an account is deleted. A loan stays on record, without the name, so the item isn't forgotten. */
export async function removeUserOps(userId: string) {
  const [mine, held] = await Promise.all([certs().where("userId", "==", userId).get(), items().where("loan.userId", "==", userId).get()]);
  const batch = db().batch();
  mine.docs.forEach((d) => batch.delete(d.ref));
  held.docs.forEach((d) => batch.update(d.ref, { "loan.userId": "", "loan.name": "Deleted account" }));
  await batch.commit();
}
