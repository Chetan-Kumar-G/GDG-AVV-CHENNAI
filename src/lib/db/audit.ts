// Who changed what. Written after an admin action succeeds; a failed write never undoes the action.
import { db, fromDocs } from "./firestore.ts";

export type AuditRecord = { id: string; at: Date; actorId: string; actorName: string; action: string };

const audit = () => db().collection("audit");

export async function logAction(actor: { id: string; name: string }, action: string) {
  try {
    await audit().add({ at: new Date(), actorId: actor.id, actorName: actor.name, action: action.slice(0, 300) });
  } catch (err) {
    console.error("[audit]", err);
  }
}
export const listAudit = async (limit = 200) => fromDocs<AuditRecord>((await audit().orderBy("at", "desc").limit(limit).get()).docs);
