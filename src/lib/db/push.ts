// Browsers that asked for notifications. No name or account is kept, only the push address.
import { createHash } from "node:crypto";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type Notice = { title: string; body: string; url: string };
export type PushSub = { id: string; endpoint: string; all: boolean; events: string[]; pending?: Notice };

const subs = () => db().collection("pushSubs");
const ref = (endpoint: string) => subs().doc(createHash("sha256").update(endpoint).digest("hex"));

export const getSub = async (endpoint: string) => fromDoc<PushSub>(await ref(endpoint).get());
export const removeSub = async (endpoint: string) => void (await ref(endpoint).delete());

/** Turns one choice on or off: all club news (no event id) or one event. Nothing chosen = nothing kept. */
export async function setChoice(endpoint: string, eventId: string | null, on: boolean) {
  await db().runTransaction(async (tx) => {
    const data = (await tx.get(ref(endpoint))).data();
    const all = eventId ? Boolean(data?.all) : on;
    const kept = ((data?.events ?? []) as string[]).filter((e) => e !== eventId);
    const events = eventId && on ? [...kept, eventId].slice(-50) : kept;
    if (!all && !events.length) tx.delete(ref(endpoint));
    else tx.set(ref(endpoint), { endpoint, all, events }, { merge: true });
  });
}

/** Everyone who wants all news, plus followers of the event. */
export async function listTargets(eventId: string | null, followersOnly = false) {
  const found = await Promise.all([...(followersOnly ? [] : [subs().where("all", "==", true).get()]), ...(eventId ? [subs().where("events", "array-contains", eventId).get()] : [])]);
  return [...new Map(found.flatMap((s) => fromDocs<PushSub>(s.docs)).map((s) => [s.id, s])).values()];
}
export const setPending = async (id: string, pending: Notice) => void (await subs().doc(id).update({ pending }));
