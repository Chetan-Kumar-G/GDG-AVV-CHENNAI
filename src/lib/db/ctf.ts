// Contests, challenges, teams and solves. Queries use one field each, so no extra indexes are needed.
import { randomBytes } from "node:crypto";
import type { Challenge, Contest, Solve, Team, Unlock } from "../ctf.ts";
import { db, fromDoc, fromDocs } from "./firestore.ts";

type Name = "ctfContests" | "ctfChallenges" | "ctfTeams" | "ctfMembers" | "ctfSolves" | "ctfUnlocks" | "ctfFiles" | "ctfLog";
const col = (name: Name) => db().collection(name);
const where = async <T>(name: Name, ctfId: string) => fromDocs<T>((await col(name).where("ctfId", "==", ctfId).get()).docs);

export type Entry = { id: string; ctfId: string; teamId: string; userId: string; challengeId: string; guess: string; correct: boolean; at: Date };

export const listContests = async () => fromDocs<Contest>((await col("ctfContests").get()).docs).sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
export const getContest = async (id: string) => fromDoc<Contest>(await col("ctfContests").doc(id).get());
export async function saveContest(id: string | null, data: Omit<Contest, "id">) {
  const ref = id ? col("ctfContests").doc(id) : col("ctfContests").doc();
  await ref.set(data);
  return ref.id;
}

export const listChallenges = async (ctfId: string) =>
  (await where<Challenge>("ctfChallenges", ctfId)).sort((a, b) => a.category.localeCompare(b.category) || a.points - b.points || a.title.localeCompare(b.title));
export const getChallenge = async (id: string) => fromDoc<Challenge>(await col("ctfChallenges").doc(id).get());

/** A new file replaces the old one; `null` removes it; leaving it out keeps it. */
export async function saveChallenge(id: string | null, data: Partial<Omit<Challenge, "id">> & { ctfId: string }, file?: { name: string; data: Buffer } | null) {
  const ref = id ? col("ctfChallenges").doc(id) : col("ctfChallenges").doc();
  const files = col("ctfFiles").doc(ref.id);
  const batch = db().batch();
  batch.set(ref, { ...data, ...(file === undefined ? {} : { fileName: file?.name ?? "" }) }, { merge: true });
  if (file) batch.set(files, { ctfId: data.ctfId, name: file.name, data: file.data });
  if (file === null) batch.delete(files);
  await batch.commit();
  return ref.id;
}
export async function deleteChallenge(id: string) {
  await Promise.all([col("ctfChallenges").doc(id).delete(), col("ctfFiles").doc(id).delete()]);
}
export const getFile = async (challengeId: string) => (await col("ctfFiles").doc(challengeId).get()).data() as { name: string; data: Buffer } | undefined;

export const listTeams = (ctfId: string) => where<Team>("ctfTeams", ctfId);
export const listSolves = (ctfId: string) => where<Solve>("ctfSolves", ctfId);
export const listUnlocks = (ctfId: string) => where<Unlock>("ctfUnlocks", ctfId);
export const listLog = async (ctfId: string) => (await where<Entry>("ctfLog", ctfId)).sort((a, b) => b.at.getTime() - a.at.getTime());

const memberRef = (ctfId: string, userId: string) => col("ctfMembers").doc(`${ctfId}_${userId}`);
export async function teamOf(ctfId: string, userId: string) {
  const teamId = (await memberRef(ctfId, userId).get()).data()?.teamId as string | undefined;
  return teamId ? fromDoc<Team>(await col("ctfTeams").doc(teamId).get()) : null;
}

/** Both return a reason when refused. A person is on at most one team per contest. */
export async function createTeam(ctfId: string, userId: string, name: string) {
  return db().runTransaction(async (tx) => {
    if ((await tx.get(memberRef(ctfId, userId))).exists) return "You're already on a team.";
    const taken = await tx.get(col("ctfTeams").where("ctfId", "==", ctfId));
    if (taken.docs.some((d) => (d.data().name as string).toLowerCase() === name.toLowerCase())) return "That team name is taken.";
    const ref = col("ctfTeams").doc();
    tx.set(ref, { ctfId, name, code: randomBytes(5).toString("hex"), memberIds: [userId], banned: false });
    tx.set(memberRef(ctfId, userId), { ctfId, userId, teamId: ref.id });
  });
}
export async function joinTeam(ctfId: string, userId: string, code: string, teamSize: number) {
  return db().runTransaction(async (tx) => {
    if ((await tx.get(memberRef(ctfId, userId))).exists) return "You're already on a team.";
    const found = (await tx.get(col("ctfTeams").where("code", "==", code))).docs.find((d) => d.data().ctfId === ctfId);
    if (!found) return "No team has that code.";
    const members = found.data().memberIds as string[];
    if (members.length >= teamSize) return "That team is full.";
    tx.update(found.ref, { memberIds: [...members, userId] });
    tx.set(memberRef(ctfId, userId), { ctfId, userId, teamId: found.id });
  });
}
/** A team left empty is removed. */
export async function leaveTeam(ctfId: string, userId: string) {
  await db().runTransaction(async (tx) => {
    const teamId = (await tx.get(memberRef(ctfId, userId))).data()?.teamId as string | undefined;
    if (!teamId) return;
    const ref = col("ctfTeams").doc(teamId);
    const members = (((await tx.get(ref)).data()?.memberIds ?? []) as string[]).filter((m) => m !== userId);
    if (members.length) tx.update(ref, { memberIds: members });
    else tx.delete(ref);
    tx.delete(memberRef(ctfId, userId));
  });
}
export const setBanned = async (teamId: string, banned: boolean) => void (await col("ctfTeams").doc(teamId).update({ banned }));

export const logGuess = async (entry: Omit<Entry, "id">) => void (await col("ctfLog").add(entry));
/** One solve per team per challenge, however many of them submit at once. False if already solved. */
export async function addSolve(ctfId: string, solve: Solve) {
  return db().runTransaction(async (tx) => {
    const ref = col("ctfSolves").doc(`${ctfId}_${solve.teamId}_${solve.challengeId}`);
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, { ctfId, ...solve });
    return true;
  });
}
/** Opening a hint twice costs once. */
export async function addUnlock(ctfId: string, unlock: Unlock) {
  return db().runTransaction(async (tx) => {
    const ref = col("ctfUnlocks").doc(`${ctfId}_${unlock.teamId}_${unlock.challengeId}_${unlock.index}`);
    if (!(await tx.get(ref)).exists) tx.set(ref, { ctfId, ...unlock });
  });
}

export async function deleteContest(ctfId: string) {
  const names: Name[] = ["ctfChallenges", "ctfTeams", "ctfMembers", "ctfSolves", "ctfUnlocks", "ctfFiles", "ctfLog"];
  for (const name of names) {
    const docs = (await col(name).where("ctfId", "==", ctfId).get()).docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db().batch();
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await col("ctfContests").doc(ctfId).delete();
}

/** When an account is deleted: off their teams, and their guesses are removed. Team scores stay. */
export async function removeUserCtf(userId: string) {
  for (const d of (await col("ctfMembers").where("userId", "==", userId).get()).docs) await leaveTeam(d.data().ctfId as string, userId);
  for (const d of (await col("ctfLog").where("userId", "==", userId).get()).docs) await d.ref.delete();
}
