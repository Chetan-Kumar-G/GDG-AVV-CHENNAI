// What an organiser can switch on for one event: project judging and the photo wall.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type Extras = { id: string; criteria: string[]; closesAt: Date | null; judgeIds: string[]; wall: boolean };
export type Submission = { id: string; eventId: string; teamKey: string; teamName: string; title: string; about: string; url: string; repoUrl: string; demoUrl: string; userId: string; updatedAt: Date };
export type Score = { id: string; eventId: string; teamKey: string; userId: string; marks: number[] }; // userId = the judge

const extras = () => db().collection("eventExtras");
const submissions = () => db().collection("submissions");
const scores = () => db().collection("scores");
const NONE = { criteria: [], closesAt: null, judgeIds: [], wall: false };

export async function getExtras(eventId: string): Promise<Extras> {
  const found = fromDoc<Extras>(await extras().doc(eventId).get());
  return { ...NONE, ...found, id: eventId };
}
export const saveExtras = async (eventId: string, data: Partial<Omit<Extras, "id">>) => void (await extras().doc(eventId).set(data, { merge: true }));

export const listSubmissions = async (eventId: string) => fromDocs<Submission>((await submissions().where("eventId", "==", eventId).get()).docs);
export const getSubmission = async (eventId: string, teamKey: string) => fromDoc<Submission>(await submissions().doc(`${eventId}_${teamKey}`).get());
export const listUserSubmissions = async (userId: string) => fromDocs<Submission>((await submissions().where("userId", "==", userId).get()).docs);
export const saveSubmission = async (data: Omit<Submission, "id" | "updatedAt">) =>
  void (await submissions().doc(`${data.eventId}_${data.teamKey}`).set({ ...data, updatedAt: new Date() }));

export const listScores = async (eventId: string) => fromDocs<Score>((await scores().where("eventId", "==", eventId).get()).docs);
export const saveScore = async (data: Omit<Score, "id">) => void (await scores().doc(`${data.eventId}_${data.teamKey}_${data.userId}`).set(data));

/** A person's own entries and the marks they gave. A team's entry stays with the team. */
export async function removeUserJudging(userId: string) {
  const mine = await listUserSubmissions(userId);
  await Promise.all(mine.map((s) => submissions().doc(s.id).update(s.teamKey === userId ? { title: "", about: "", url: "", repoUrl: "", demoUrl: "", teamName: "Deleted account", userId: "" } : { userId: "" })));
  const given = await scores().where("userId", "==", userId).get();
  await Promise.all(given.docs.map((d) => d.ref.delete()));
}
