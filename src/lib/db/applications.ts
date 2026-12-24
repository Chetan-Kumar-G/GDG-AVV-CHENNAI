// Requests to join a team. One per person: applying again replaces the old one.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type Application = { id: string; team: string; about: string; status: "pending" | "accepted" | "rejected"; createdAt: Date }; // id = user id

const applications = () => db().collection("applications");

export const getApplication = async (userId: string) => fromDoc<Application>(await applications().doc(userId).get());
export const listApplications = async () => fromDocs<Application>((await applications().get()).docs);
export const submitApplication = async (userId: string, team: string, about: string) =>
  void (await applications().doc(userId).set({ team, about, status: "pending", createdAt: new Date() }));

/** Decides a pending application, once. Returns it, or null if it was already decided. */
export async function decide(userId: string, status: "accepted" | "rejected") {
  return db().runTransaction(async (tx) => {
    const ref = applications().doc(userId);
    const found = fromDoc<Application>(await tx.get(ref));
    if (found?.status !== "pending") return null;
    tx.update(ref, { status });
    return found;
  });
}
