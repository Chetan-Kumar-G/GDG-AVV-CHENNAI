// Telegram chats that asked for event announcements. Only the chat number is kept.
import { db } from "./firestore.ts";

const subs = () => db().collection("telegramSubscribers");

export const subscribe = async (chatId: number) => {
  await subs().doc(String(chatId)).set({ since: new Date() });
};
export const unsubscribe = async (chatId: number) => {
  await subs().doc(String(chatId)).delete();
};
export const listSubscribers = async () => (await subs().get()).docs.map((d) => Number(d.id));
