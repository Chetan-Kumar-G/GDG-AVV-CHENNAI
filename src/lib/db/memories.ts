// Each person's private memory book. Only its owner ever reads it, and backups leave it out.
import { db, fromDoc, fromDocs } from "./firestore.ts";
import { MAX_PAGES, MAX_PHOTOS } from "../memory.ts";

export type PageRecord = { id: string; userId: string; body: string; createdAt: Date };

const pages = () => db().collection("memoryPages");
const photos = () => db().collection("memoryPhotos");

export const listPages = async (userId: string) =>
  fromDocs<PageRecord>((await pages().where("userId", "==", userId).get()).docs).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

/** Returns the new page's id, or null when the book is full. */
export async function createPage(userId: string, body: string) {
  if ((await pages().where("userId", "==", userId).count().get()).data().count >= MAX_PAGES) return null;
  return (await pages().add({ userId, body, createdAt: new Date() })).id;
}

async function owned(userId: string, id: string) {
  const page = fromDoc<PageRecord>(await pages().doc(id).get());
  return page?.userId === userId ? page : null;
}

export async function savePage(userId: string, id: string, body: string) {
  if (!(await owned(userId, id))) return false;
  await pages().doc(id).update({ body });
  return true;
}

export async function deletePage(userId: string, id: string) {
  if (await owned(userId, id)) await pages().doc(id).delete();
  await sweepPhotos(userId);
}

/** Removes pictures that are on no page any more. Recent ones are kept: they may not be saved yet. */
export async function sweepPhotos(userId: string, now = Date.now()) {
  const used = (await listPages(userId)).map((p) => p.body).join("");
  const all = (await photos().where("userId", "==", userId).select("createdAt").get()).docs;
  await Promise.all(all.filter((d) => !used.includes(d.id) && now - d.data().createdAt.toDate().getTime() > 10 * 60_000).map((d) => d.ref.delete()));
}

export async function addPhoto(userId: string, data: Buffer) {
  const count = async () => (await photos().where("userId", "==", userId).count().get()).data().count;
  if ((await count()) >= MAX_PHOTOS) {
    await sweepPhotos(userId); // pictures taken off a page make room
    if ((await count()) >= MAX_PHOTOS) return null;
  }
  return (await photos().add({ userId, data, createdAt: new Date() })).id;
}
export async function getPhoto(userId: string, id: string) {
  const d = (await photos().doc(id).get()).data();
  return d?.userId === userId ? (d.data as Buffer) : null;
}

export async function removeUserMemories(userId: string) {
  const docs = [...(await pages().where("userId", "==", userId).get()).docs, ...(await photos().where("userId", "==", userId).select().get()).docs];
  await Promise.all(docs.map((d) => d.ref.delete()));
}
