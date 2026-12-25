// Photos people add during an event. Nothing shows until an organiser approves it.
import { db, fromDocs } from "./firestore.ts";

export const PER_PERSON = 10;
export const PER_EVENT = 200;
export type WallPhoto = { id: string; eventId: string; userId: string; status: "pending" | "approved"; createdAt: Date };

const wall = () => db().collection("eventWall");
export const wallPath = (id: string) => `/api/wall/${id}`;
// Lists leave the pictures themselves behind; they're large.
const LIGHT = ["eventId", "userId", "status", "createdAt"] as const;
const oldestFirst = (rows: WallPhoto[]) => rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

export const listWall = async (eventId: string) => oldestFirst(fromDocs<WallPhoto>((await wall().where("eventId", "==", eventId).select(...LIGHT).get()).docs));
export const listApproved = async () => oldestFirst(fromDocs<WallPhoto>((await wall().where("status", "==", "approved").select(...LIGHT).get()).docs));

export async function getWallPhoto(id: string) {
  return (await wall().doc(id).get()).data() as (WallPhoto & { type: string; data: Buffer }) | undefined;
}

export async function addWallPhoto(eventId: string, userId: string, type: string, data: Buffer) {
  const all = await listWall(eventId);
  if (all.length >= PER_EVENT) return "full" as const;
  if (all.filter((p) => p.userId === userId).length >= PER_PERSON) return "yours-full" as const;
  await wall().add({ eventId, userId, type, data, status: "pending", createdAt: new Date() });
  return "added" as const;
}

export const approveWallPhoto = async (id: string) => void (await wall().doc(id).update({ status: "approved" }));
export const removeWallPhoto = async (id: string) => void (await wall().doc(id).delete());
export const listUserWall = async (userId: string) => fromDocs<WallPhoto>((await wall().where("userId", "==", userId).select(...LIGHT).get()).docs);
export async function removeUserWall(userId: string) {
  await Promise.all((await listUserWall(userId)).map((p) => removeWallPhoto(p.id)));
}
