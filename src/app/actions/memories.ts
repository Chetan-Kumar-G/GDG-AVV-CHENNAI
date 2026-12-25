"use server";

import { requireUser } from "@/lib/auth/dal";
import { isId } from "@/lib/db/ids";
import * as memories from "@/lib/db/memories";
import { sniffImage, stripJpegMeta } from "@/lib/image";
import { emptyBody, parseBody } from "@/lib/memory";
import { rateLimit } from "@/lib/rate-limit";

type Result = { id?: string; error?: string };

export async function newMemoryPage(): Promise<Result> {
  const me = await requireUser();
  if (!(await rateLimit("memory-page", me.id, 40, 60 * 60))) return { error: "Too many new pages. Try again later." };
  const id = await memories.createPage(me.id, JSON.stringify(emptyBody()));
  return id ? { id } : { error: "Your book is full. Remove a page to add another." };
}

export async function saveMemoryPage(id: string, body: string): Promise<Result> {
  const me = await requireUser();
  if (typeof body !== "string" || !isId(id) || !parseBody(body)) return { error: "This page is too full to save. Remove some drawing." };
  if (!(await rateLimit("memory-save", me.id, 1200, 60 * 60))) return { error: "Saving too often. Wait a moment." };
  return (await memories.savePage(me.id, id, body)) ? {} : { error: "That page is gone." };
}

export async function deleteMemoryPage(id: string): Promise<Result> {
  const me = await requireUser();
  if (isId(id)) await memories.deletePage(me.id, id);
  return {};
}

export async function addMemoryPhoto(fd: FormData): Promise<Result> {
  const me = await requireUser();
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0 || file.size > 800 * 1024) return { error: "Pick a smaller picture." };
  const data = Buffer.from(await file.arrayBuffer());
  if (sniffImage(data) !== "image/jpeg") return { error: "That picture couldn't be read. Try another." };
  if (!(await rateLimit("memory-photo", me.id, 60, 60 * 60))) return { error: "Too many pictures. Try again later." };
  const id = await memories.addPhoto(me.id, stripJpegMeta(data));
  return id ? { id } : { error: "Your book has as many pictures as it can hold." };
}
