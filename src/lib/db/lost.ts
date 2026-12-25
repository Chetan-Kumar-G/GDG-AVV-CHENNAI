// Lost and found posts for an event.
import { db, fromDocs } from "./firestore.ts";

export const PER_PERSON_LOST = 5;
export type Lost = { id: string; eventId: string; userId: string; kind: "lost" | "found"; text: string; returned: boolean; hasPhoto: boolean; createdAt: Date };

const col = () => db().collection("lostFound");
// Lists leave the pictures behind; they're large.
const LIGHT = ["eventId", "userId", "kind", "text", "returned", "hasPhoto", "createdAt"] as const;

export const listLost = async (eventId: string) =>
  fromDocs<Lost>((await col().where("eventId", "==", eventId).select(...LIGHT).get()).docs)
    .sort((a, b) => Number(a.returned) - Number(b.returned) || b.createdAt.getTime() - a.createdAt.getTime());
export const getLost = async (id: string) => (await col().doc(id).get()).data() as (Omit<Lost, "id"> & { photo?: Buffer }) | undefined;
export const addLost = async (data: { eventId: string; userId: string; kind: Lost["kind"]; text: string; photo?: Buffer }) =>
  void (await col().add({ ...data, returned: false, hasPhoto: Boolean(data.photo), createdAt: new Date() }));
export const markReturned = async (id: string) => void (await col().doc(id).update({ returned: true }));
export const removeLost = async (id: string) => void (await col().doc(id).delete());
