// Things members have built. Guests' posts wait for an admin before anyone else sees them.
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type ProjectRecord = {
  id: string;
  title: string;
  summary: string;
  url: string;
  repoUrl: string;
  imageUrl: string;
  ownerId: string;
  status: "pending" | "approved";
  createdAt: Date;
};

const projects = () => db().collection("projects");

export const listProjects = async () => fromDocs<ProjectRecord>((await projects().get()).docs);
export const getProject = async (id: string) => fromDoc<ProjectRecord>(await projects().doc(id).get());
export const createProject = async (data: Omit<ProjectRecord, "id" | "createdAt">) => {
  await projects().add({ ...data, createdAt: new Date() });
};
export const approveProject = async (id: string) => {
  await projects().doc(id).update({ status: "approved" });
};
export const deleteProject = async (id: string) => {
  await projects().doc(id).delete();
};

export async function removeUserProjects(userId: string) {
  const found = await projects().where("ownerId", "==", userId).get();
  await Promise.all(found.docs.map((d) => d.ref.delete()));
}
