// What happens during an event: organisers' announcements and teams asking for a mentor.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type News = { id: string; eventId: string; userId: string; text: string; createdAt: Date };
export type Help = {
  id: string; eventId: string; userId: string; name: string; topic: string; place: string;
  status: "waiting" | "claimed" | "done"; mentorId: string; mentorName: string; createdAt: Date;
};

const news = () => db().collection("eventNews");
const help = () => db().collection("eventHelp");
/** One open request per team, or per person when they have no team. */
export const helpId = (eventId: string, teamKey: string) => `${eventId}_${teamKey}`;

export const listNews = async (eventId: string) =>
  fromDocs<News>((await news().where("eventId", "==", eventId).get()).docs).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
export const addNews = async (eventId: string, userId: string, text: string) => void (await news().add({ eventId, userId, text, createdAt: new Date() }));
export const removeNews = async (id: string, eventId: string) => {
  const ref = news().doc(id);
  if ((await ref.get()).data()?.eventId === eventId) await ref.delete();
};

export const listHelp = async (eventId: string) =>
  fromDocs<Help>((await help().where("eventId", "==", eventId).get()).docs)
    .filter((h) => h.status !== "done")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
export const getHelp = async (id: string) => fromDoc<Help>(await help().doc(id).get());

/** Asking again while still in line changes the details but keeps the place. */
export async function askHelp(eventId: string, teamKey: string, data: { userId: string; name: string; topic: string; place: string }) {
  const ref = help().doc(helpId(eventId, teamKey));
  await db().runTransaction(async (tx) => {
    const old = (await tx.get(ref)).data();
    if (old && old.status !== "done") tx.update(ref, data);
    else tx.set(ref, { ...data, eventId, status: "waiting", mentorId: "", mentorName: "", createdAt: new Date() });
  });
}

/** Two mentors can't take the same request. */
export async function claimHelp(id: string, eventId: string, mentorId: string, mentorName: string) {
  return db().runTransaction(async (tx) => {
    const ref = help().doc(id);
    const h = (await tx.get(ref)).data();
    if (h?.eventId !== eventId || h.status !== "waiting") return false;
    tx.update(ref, { status: "claimed", mentorId, mentorName });
    return true;
  });
}
export const closeHelp = async (id: string) => void (await help().doc(id).update({ status: "done" }));

export async function removeUserLive(userId: string) {
  const [asked, mentored, posted, coordinating] = await Promise.all([
    help().where("userId", "==", userId).get(),
    help().where("mentorId", "==", userId).get(),
    news().where("userId", "==", userId).get(),
    db().collection("events").where("coordinatorIds", "array-contains", userId).get(),
  ]);
  await Promise.all(asked.docs.map((d) => d.ref.delete()));
  await Promise.all(mentored.docs.filter((d) => d.data().userId !== userId).map((d) => d.ref.update({ mentorId: "", mentorName: "" })));
  await Promise.all(posted.docs.map((d) => d.ref.update({ userId: "" })));
  await Promise.all(coordinating.docs.map((d) => d.ref.update({ coordinatorIds: (d.data().coordinatorIds as string[]).filter((c) => c !== userId) })));
}
