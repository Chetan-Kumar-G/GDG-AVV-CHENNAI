"use server";

import { reload as refresh } from "@/lib/acting";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { isId } from "@/lib/db/ids";
import * as projects from "@/lib/db/projects";
import { updateUser } from "@/lib/db/users";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

const projectSchema = z.object({
  title: z.string().trim().min(3, "Too short").max(80),
  summary: z.string().trim().min(10, "Tell us a bit more").max(400),
  url: optionalUrl,
  repoUrl: optionalUrl,
  imageUrl: optionalUrl,
});

export async function addProject(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = projectSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const status = me.role === "guest" ? ("pending" as const) : ("approved" as const);
  try {
    if (!(await rateLimit("project", me.id, 5, 60 * 60))) return { error: "That's a lot of projects. Try again later." };
    await projects.createProject({ ...parsed.data, ownerId: me.id, status });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: status === "approved" ? "Published." : "Sent. It will appear once an admin approves it." };
}

export async function approveProject(id: string): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: "Unknown project." };
  try {
    await projects.approveProject(id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function removeProject(id: string): Promise<FormState> {
  const me = await requireUser();
  if (!isId(id)) return { error: "Unknown project." };
  try {
    const project = await projects.getProject(id);
    if (!project) return { error: "Project not found." };
    if (me.role !== "admin" && project.ownerId !== me.id) return { error: "You can only remove your own projects." };
    await projects.deleteProject(id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function setLeaderboardVisibility(show: boolean): Promise<FormState> {
  const me = await requireUser();
  try {
    await updateUser(me.id, { showOnLeaderboard: show === true });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}
