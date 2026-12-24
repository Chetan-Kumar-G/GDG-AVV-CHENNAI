// Announcements, polls, talk proposals and volunteer shifts.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type Announcement = { id: string; title: string; body: string; createdAt: Date };
export type Poll = { id: string; question: string; options: string[]; open: boolean; createdAt: Date };
export type Proposal = { id: string; userId: string; title: string; about: string; status: "pending" | "accepted" | "rejected"; createdAt: Date };
export type Shift = { id: string; eventId: string; title: string; time: string; slots: number; userIds: string[]; createdAt: Date };

const col = (name: "announcements" | "polls" | "pollVotes" | "proposals" | "shifts") => db().collection(name);
const newestFirst = <T extends { createdAt: Date }>(items: T[]) => items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

export const listAnnouncements = async () => newestFirst(fromDocs<Announcement>((await col("announcements").get()).docs));
/** The newest one, for a week after it is posted. */
export async function latestAnnouncement() {
  const latest = (await listAnnouncements())[0];
  return latest && Date.now() - latest.createdAt.getTime() < 7 * 24 * 3600_000 ? latest : null;
}
export const addAnnouncement = async (title: string, body: string) => void (await col("announcements").add({ title, body, createdAt: new Date() }));
export const removeAnnouncement = async (id: string) => void (await col("announcements").doc(id).delete());

export const listPolls = async () => newestFirst(fromDocs<Poll>((await col("polls").get()).docs));
export const addPoll = async (question: string, options: string[]) => void (await col("polls").add({ question, options, open: true, createdAt: new Date() }));
export const closePoll = async (id: string) => void (await col("polls").doc(id).update({ open: false }));

/** One vote each; voting again while the poll is open changes it. */
export async function vote(pollId: string, userId: string, choice: number) {
  return db().runTransaction(async (tx) => {
    const poll = fromDoc<Poll>(await tx.get(col("polls").doc(pollId)));
    if (!poll?.open || !Number.isInteger(choice) || choice < 0 || choice >= poll.options.length) return false;
    tx.set(col("pollVotes").doc(`${pollId}_${userId}`), { pollId, userId, choice });
    return true;
  });
}
export async function pollResults(poll: Poll, userId: string) {
  const votes = (await col("pollVotes").where("pollId", "==", poll.id).get()).docs.map((d) => d.data() as { userId: string; choice: number });
  return { counts: poll.options.map((_, i) => votes.filter((v) => v.choice === i).length), total: votes.length, mine: votes.find((v) => v.userId === userId)?.choice };
}

export const listProposals = async () => newestFirst(fromDocs<Proposal>((await col("proposals").get()).docs));
export const listUserProposals = async (userId: string) => newestFirst(fromDocs<Proposal>((await col("proposals").where("userId", "==", userId).get()).docs));
export const addProposal = async (userId: string, title: string, about: string) =>
  void (await col("proposals").add({ userId, title, about, status: "pending", createdAt: new Date() }));
export async function decideProposal(id: string, status: "accepted" | "rejected") {
  return db().runTransaction(async (tx) => {
    const ref = col("proposals").doc(id);
    const found = fromDoc<Proposal>(await tx.get(ref));
    if (found?.status !== "pending") return null;
    tx.update(ref, { status });
    return found;
  });
}

export const listShifts = async (eventId: string) =>
  fromDocs<Shift>((await col("shifts").where("eventId", "==", eventId).get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
export const addShift = async (eventId: string, title: string, time: string, slots: number) =>
  void (await col("shifts").add({ eventId, title, time, slots, userIds: [], createdAt: new Date() }));
export const removeShift = async (id: string, eventId: string) => {
  const ref = col("shifts").doc(id);
  if ((await ref.get()).data()?.eventId === eventId) await ref.delete();
};

/** Takes or gives up a place. The count is checked in a transaction, so a shift can't overfill. */
export async function setShift(id: string, userId: string, join: boolean) {
  return db().runTransaction(async (tx) => {
    const ref = col("shifts").doc(id);
    const shift = fromDoc<Shift>(await tx.get(ref));
    if (!shift) return "gone" as const;
    const others = shift.userIds.filter((u) => u !== userId);
    if (join && others.length >= shift.slots) return "full" as const;
    tx.update(ref, { userIds: join ? [...others, userId] : others });
    return "ok" as const;
  });
}

/** When an account is deleted. */
export async function removeUserCommunity(userId: string) {
  const [votes, proposals, shifts] = await Promise.all([
    col("pollVotes").where("userId", "==", userId).get(),
    col("proposals").where("userId", "==", userId).get(),
    col("shifts").where("userIds", "array-contains", userId).get(),
  ]);
  const batch = db().batch();
  [...votes.docs, ...proposals.docs].forEach((d) => batch.delete(d.ref));
  shifts.docs.forEach((d) => batch.update(d.ref, { userIds: (d.data().userIds as string[]).filter((u) => u !== userId) }));
  await batch.commit();
}
