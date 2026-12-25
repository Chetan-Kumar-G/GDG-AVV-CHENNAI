// The public page a person may choose to share. Off until they switch it on.
import { randomBytes } from "node:crypto";
import { db } from "./firestore.ts";

export type Portfolio = { userId: string; slug: string; on: boolean };
const portfolios = () => db().collection("portfolios");

export const getPortfolio = async (userId: string) => (await portfolios().doc(userId).get()).data() as Portfolio | undefined;

export async function findPortfolio(slug: string) {
  const [found] = (await portfolios().where("slug", "==", slug).limit(1).get()).docs;
  const p = found?.data() as Portfolio | undefined;
  return p?.on ? p : null;
}

/** The address stays the same when switched off and on again. */
export async function setPortfolio(userId: string, on: boolean) {
  const slug = (await getPortfolio(userId))?.slug ?? randomBytes(8).toString("hex");
  await portfolios().doc(userId).set({ userId, slug, on });
}

export const removePortfolio = async (userId: string) => void (await portfolios().doc(userId).delete());
