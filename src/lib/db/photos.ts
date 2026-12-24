import { db } from "./firestore.ts";

// Photos uploaded for events, one document each (a document holds up to 1 MB).
const photos = () => db().collection("eventPhotos");
export const photoPath = (id: string) => `/api/photo/${id}`;

export async function getPhoto(id: string) {
  return (await photos().doc(id).get()).data() as { type: string; data: Buffer } | undefined;
}

export async function addPhoto(eventId: string, type: string, data: Buffer) {
  const ref = await photos().add({ eventId, type, data, createdAt: new Date() });
  return photoPath(ref.id);
}

/** Deletes an event's stored photos that are no longer listed on it. */
export async function prunePhotos(eventId: string, keep: string[]) {
  const found = await photos().where("eventId", "==", eventId).get();
  await Promise.all(found.docs.filter((d) => !keep.includes(photoPath(d.id))).map((d) => d.ref.delete()));
}
