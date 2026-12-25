// What an event cost, as the organisers enter it.
import { db, fromDocs } from "./firestore.ts";

export type Expense = { id: string; eventId: string; what: string; amount: number; createdAt: Date };
const col = () => db().collection("eventExpenses");

export const listExpenses = async (eventId: string) =>
  fromDocs<Expense>((await col().where("eventId", "==", eventId).get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
export const addExpense = async (eventId: string, what: string, amount: number) => void (await col().add({ eventId, what, amount, createdAt: new Date() }));
export const removeExpense = async (id: string, eventId: string) => {
  const ref = col().doc(id);
  if ((await ref.get()).data()?.eventId === eventId) await ref.delete();
};
