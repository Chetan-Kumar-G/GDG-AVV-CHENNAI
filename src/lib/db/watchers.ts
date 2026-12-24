// People who asked to be told when sign-up opens. One document each, deleted once they're told.
import { db, fromDocs } from "./firestore.ts";

export type Watcher = { id: string; eventId: string; userId: string };

const watchers = () => db().collection("signupWatchers");
const ref = (eventId: string, userId: string) => watchers().doc(`${eventId}_${userId}`);

export const isWatching = async (eventId: string, userId: string) => (await ref(eventId, userId).get()).exists;
export const setWatching = async (eventId: string, userId: string, on: boolean) =>
  void (await (on ? ref(eventId, userId).set({ eventId, userId }) : ref(eventId, userId).delete()));
export const listWatchers = async () => fromDocs<Watcher>((await watchers().get()).docs);
export const removeWatcher = async (id: string) => void (await watchers().doc(id).delete());

export async function removeUserWatches(userId: string) {
  for (const d of (await watchers().where("userId", "==", userId).get()).docs) await d.ref.delete();
}
