// Gifts organisers hand out, shown to the winner as a scratch card. One per person per event.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type Gift = {
  id: string;
  eventId: string;
  userId: string;
  prize: string;
  by: string;
  createdAt: Date;
  scratchedAt: Date | null;
  handedAt: Date | null;
};

const gifts = () => db().collection("gifts");
const ref = (eventId: string, userId: string) => gifts().doc(`${eventId}_${userId}`);

export async function getGift(eventId: string, userId: string) {
  return fromDoc<Gift>(await ref(eventId, userId).get());
}

export async function listEventGifts(eventId: string) {
  return fromDocs<Gift>((await gifts().where("eventId", "==", eventId).get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

/** False if they already have one for this event. */
export async function giveGift(eventId: string, userId: string, prize: string, by: string) {
  try {
    await ref(eventId, userId).create({ eventId, userId, prize, by, createdAt: new Date(), scratchedAt: null, handedAt: null });
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === 6) return false; // already exists
    throw err;
  }
}

export async function markScratched(eventId: string, userId: string) {
  const gift = await getGift(eventId, userId);
  if (gift && !gift.scratchedAt) await ref(eventId, userId).update({ scratchedAt: new Date() });
}

export async function markHanded(eventId: string, userId: string) {
  if (await getGift(eventId, userId)) await ref(eventId, userId).update({ handedAt: new Date() });
}

/** Takes a gift back, but not one the person has already seen. */
export async function withdrawGift(eventId: string, userId: string) {
  const gift = await getGift(eventId, userId);
  if (!gift || gift.scratchedAt) return false;
  await ref(eventId, userId).delete();
  return true;
}

export async function removeUserGifts(userId: string) {
  await Promise.all((await gifts().where("userId", "==", userId).get()).docs.map((d) => d.ref.delete()));
}
