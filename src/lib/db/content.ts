// Small lists the admins keep: sponsors, learning resources and discount coupons.
import { db, fromDocs } from "./firestore.ts";

export type Sponsor = { id: string; name: string; url: string; logoUrl: string; createdAt: Date };
export type Resource = { id: string; title: string; url: string; topic: string; createdAt: Date };
export type Coupon = { id: string; percent: number; expires: Date | null; createdAt: Date }; // id = the code

export type Kind = "sponsors" | "resources" | "coupons";
const col = (kind: Kind) => db().collection(kind);
const list = async <T>(kind: Kind) => fromDocs<T & { createdAt: Date }>((await col(kind).get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

export const listSponsors = () => list<Sponsor>("sponsors");
export const listResources = () => list<Resource>("resources");
export const listCoupons = () => list<Coupon>("coupons");

export const addSponsor = async (data: Pick<Sponsor, "name" | "url" | "logoUrl">) => void (await col("sponsors").add({ ...data, createdAt: new Date() }));
export const addResource = async (data: Pick<Resource, "title" | "url" | "topic">) => void (await col("resources").add({ ...data, createdAt: new Date() }));
export const saveCoupon = async (code: string, percent: number, expires: Date | null) => void (await col("coupons").doc(code).set({ percent, expires, createdAt: new Date() }));
export const removeItem = async (kind: Kind, id: string) => void (await col(kind).doc(id).delete());

/** The percentage off for a code, or null if there is no such code or it has run out. */
export async function couponPercent(code: string) {
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return null;
  const data = (await col("coupons").doc(code).get()).data();
  if (!data || (data.expires && data.expires.toDate() < new Date())) return null;
  return data.percent as number;
}
