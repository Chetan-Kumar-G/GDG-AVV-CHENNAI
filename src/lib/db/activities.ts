// Looking-for-team posts, live questions at talks, study tracks and club expenses.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type TeamPost = { id: string; looking: string; skills: string; contact: string; staying?: string; createdAt: Date };
export type Question = { id: string; eventId: string; userId: string; text: string; votes: string[]; answered: boolean; createdAt: Date };
export type Track = { id: string; title: string; steps: string[]; createdAt: Date };
export type Entry = { id: string; kind: "spent" | "received"; amount: number; what: string; eventId: string; date: string; by: string; createdAt: Date };

const col = (name: "teamPosts" | "questions" | "tracks" | "trackProgress" | "money") => db().collection(name);

/* One post per person, stored under their own id. Posting again replaces it. */
export const listTeamPosts = async () => fromDocs<TeamPost>((await col("teamPosts").get()).docs).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
export const saveTeamPost = async (userId: string, post: Pick<TeamPost, "looking" | "skills" | "contact" | "staying">) =>
  void (await col("teamPosts").doc(userId).set({ ...post, createdAt: new Date() }));
export const removeTeamPost = async (userId: string) => void (await col("teamPosts").doc(userId).delete());

/** Unanswered first, then by votes. */
export const listQuestions = async (eventId: string) =>
  fromDocs<Question>((await col("questions").where("eventId", "==", eventId).get()).docs).sort(
    (a, b) => Number(a.answered) - Number(b.answered) || b.votes.length - a.votes.length || a.createdAt.getTime() - b.createdAt.getTime()
  );
export const addQuestion = async (eventId: string, userId: string, text: string) =>
  void (await col("questions").add({ eventId, userId, text, votes: [], answered: false, createdAt: new Date() }));

export async function setVote(id: string, eventId: string, userId: string, up: boolean) {
  return db().runTransaction(async (tx) => {
    const ref = col("questions").doc(id);
    const q = fromDoc<Question>(await tx.get(ref));
    if (q?.eventId !== eventId) return false;
    const others = q.votes.filter((u) => u !== userId);
    tx.update(ref, { votes: up ? [...others, userId] : others });
    return true;
  });
}
export async function markQuestion(id: string, eventId: string, action: "answered" | "remove") {
  const ref = col("questions").doc(id);
  if ((await ref.get()).data()?.eventId !== eventId) return;
  if (action === "remove") await ref.delete();
  else await ref.update({ answered: true });
}

export const listTracks = async () => fromDocs<Track>((await col("tracks").get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
export const addTrack = async (title: string, steps: string[]) => void (await col("tracks").add({ title, steps, createdAt: new Date() }));

export async function removeTrack(id: string) {
  const progress = await col("trackProgress").where("trackId", "==", id).get();
  await Promise.all(progress.docs.map((d) => d.ref.delete()));
  await col("tracks").doc(id).delete();
}
/** Saves the steps someone has ticked. Numbers outside the track are dropped. */
export async function saveProgress(trackId: string, userId: string, done: number[]) {
  const track = fromDoc<Track>(await col("tracks").doc(trackId).get());
  if (!track) return false;
  const clean = [...new Set(done)].filter((n) => Number.isInteger(n) && n >= 0 && n < track.steps.length);
  await col("trackProgress").doc(`${trackId}_${userId}`).set({ trackId, userId, done: clean });
  return true;
}
export const listProgress = async (userId: string) =>
  new Map((await col("trackProgress").where("userId", "==", userId).get()).docs.map((d) => [d.data().trackId as string, d.data().done as number[]]));
/** How many people started and finished a track. */
export async function trackCounts(track: Track) {
  const all = (await col("trackProgress").where("trackId", "==", track.id).get()).docs.map((d) => (d.data().done as number[]).length);
  return { started: all.filter((n) => n > 0).length, finished: all.filter((n) => n === track.steps.length).length };
}

export const listEntries = async () => fromDocs<Entry>((await col("money").get()).docs).sort((a, b) => b.date.localeCompare(a.date));
export const addEntry = async (entry: Omit<Entry, "id" | "createdAt">) => void (await col("money").add({ ...entry, createdAt: new Date() }));
export const removeEntry = async (id: string) => void (await col("money").doc(id).delete());

export function totals(entries: Pick<Entry, "kind" | "amount">[]) {
  const sum = (kind: Entry["kind"]) => entries.filter((e) => e.kind === kind).reduce((n, e) => n + e.amount, 0);
  return { received: sum("received"), spent: sum("spent"), balance: sum("received") - sum("spent") };
}

/** When an account is deleted. */
export async function removeUserActivities(userId: string) {
  const [asked, voted, progress] = await Promise.all([
    col("questions").where("userId", "==", userId).get(),
    col("questions").where("votes", "array-contains", userId).get(),
    col("trackProgress").where("userId", "==", userId).get(),
  ]);
  const batch = db().batch();
  const gone = new Set(asked.docs.map((d) => d.id));
  [...asked.docs, ...progress.docs].forEach((d) => batch.delete(d.ref));
  voted.docs.filter((d) => !gone.has(d.id)).forEach((d) => batch.update(d.ref, { votes: (d.data().votes as string[]).filter((u) => u !== userId) }));
  batch.delete(col("teamPosts").doc(userId));
  await batch.commit();
}
