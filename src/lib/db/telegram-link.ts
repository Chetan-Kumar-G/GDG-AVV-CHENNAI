// Ties a private Telegram chat to a website account, using a short code shown on the profile page.
import { createHash, randomInt } from "node:crypto";
import { db } from "./firestore.ts";

export const LINK_MINUTES = 10;
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ23456789";

const codes = () => db().collection("telegramCodes");
const links = () => db().collection("telegramLinks");
const hash = (v: string) => createHash("sha256").update(v.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");

const userDocs = async (col: ReturnType<typeof codes>, userId: string) => (await col.where("userId", "==", userId).get()).docs;

/** `sv` is the account's session version, so signing out everywhere also cuts the chat off. */
export async function makeLinkCode(userId: string, sv: number, now = Date.now()) {
  await Promise.all((await userDocs(codes(), userId)).map((d) => d.ref.delete())); // one code at a time
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  await codes().doc(hash(code)).set({ userId, sv, expires: now + LINK_MINUTES * 60_000 });
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Works once. */
export async function redeemLinkCode(code: string, chatId: number, now = Date.now()) {
  const ref = codes().doc(hash(code));
  return db().runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    if (!data || data.expires < now) return false;
    tx.delete(ref);
    tx.set(links().doc(String(chatId)), { userId: data.userId, sv: data.sv, since: new Date(now) });
    return true;
  });
}

export async function getLink(chatId: number) {
  const data = (await links().doc(String(chatId)).get()).data();
  return data ? { userId: data.userId as string, sv: data.sv as number } : null;
}
export const listLinks = async (userId: string) => (await userDocs(links(), userId)).map((d) => ({ chatId: Number(d.id), sv: d.data().sv as number }));
export const unlinkChat = async (chatId: number) => void (await links().doc(String(chatId)).delete());
export async function removeUserTelegram(userId: string) {
  await Promise.all([...(await userDocs(links(), userId)), ...(await userDocs(codes(), userId))].map((d) => d.ref.delete()));
}
