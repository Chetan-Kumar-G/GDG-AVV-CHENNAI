import { db } from "./firestore.ts";

// Uploaded profile photos, one document per user, kept apart so user lists stay small.
const avatar = (userId: string) => db().collection("avatars").doc(userId);

export async function getAvatar(userId: string) {
  return (await avatar(userId).get()).data() as { type: string; data: Buffer } | undefined;
}

export async function saveAvatar(userId: string, type: string, data: Buffer) {
  await avatar(userId).set({ type, data, updatedAt: new Date() });
}
