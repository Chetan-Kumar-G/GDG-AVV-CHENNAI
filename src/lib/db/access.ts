// The Wi-Fi details for an event. Kept apart from the event, which is public.
import { db } from "./firestore.ts";

export type Wifi = { name: string; password: string };
const ref = (eventId: string) => db().collection("eventAccess").doc(eventId);

export const getWifi = async (eventId: string) => ((await ref(eventId).get()).data() as Wifi | undefined) ?? { name: "", password: "" };
export const saveWifi = async (eventId: string, name: string, password: string) =>
  void (await (name || password ? ref(eventId).set({ name, password }) : ref(eventId).delete()));
