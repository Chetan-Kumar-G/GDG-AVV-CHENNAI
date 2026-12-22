import type { TaskStatus } from "../events.ts";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type TaskRecord = {
  id: string;
  eventId: string;
  title: string;
  notes: string;
  assignee: string | null;
  status: TaskStatus;
  dueAt: Date | null;
  completedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
};

const tasks = () => db().collection("tasks");

export async function getTask(id: string) {
  return fromDoc<TaskRecord>(await tasks().doc(id).get());
}

export async function listEventTasks(eventId: string) {
  return fromDocs<TaskRecord>((await tasks().where("eventId", "==", eventId).get()).docs);
}

export async function listAssignedTasks(userId: string) {
  return fromDocs<TaskRecord>((await tasks().where("assignee", "==", userId).get()).docs);
}

export async function listTasksForEvents(eventIds: string[]) {
  const out: TaskRecord[] = [];
  for (let i = 0; i < eventIds.length; i += 30) {
    // "in" takes at most 30 values
    const snap = await tasks().where("eventId", "in", eventIds.slice(i, i + 30)).get();
    out.push(...fromDocs<TaskRecord>(snap.docs));
  }
  return out;
}

export async function createTask(data: Pick<TaskRecord, "eventId" | "title" | "notes" | "assignee" | "dueAt" | "createdBy">) {
  await tasks().add({ ...data, status: "todo", completedAt: null, createdAt: new Date() });
}

export async function updateTask(id: string, data: Partial<Omit<TaskRecord, "id">>) {
  await tasks().doc(id).update(data);
}

export async function deleteTask(id: string) {
  await tasks().doc(id).delete();
}
