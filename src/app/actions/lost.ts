"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { isId } from "@/lib/db/ids";
import * as lost from "@/lib/db/lost";
import { getEventById } from "@/lib/events-data";
import { dbErrorState, fromZod, type FormState } from "@/lib/forms";
import { sniffImage, stripJpegMeta } from "@/lib/image";
import { lostRole } from "@/lib/lost-access";
import { rateLimit } from "@/lib/rate-limit";

export async function postLost(eventId: string, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = z.object({ kind: z.enum(["lost", "found"]), text: z.string().trim().min(3, "Say what it is").max(200) }).safeParse({ kind: fd.get("kind"), text: fd.get("text") });
  if (!parsed.success) return fromZod(parsed.error);
  const file = fd.get("photo");
  let photo: Buffer | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > 800 * 1024) return { error: "Pick a smaller image." };
    const data = Buffer.from(await file.arrayBuffer());
    if (sniffImage(data) !== "image/jpeg") return { error: "That picture couldn't be read. Try another." };
    photo = stripJpegMeta(data);
  }
  try {
    if (!(await rateLimit("lost", me.id, 10, 60 * 60))) return { error: "Too many posts. Try again later." };
    const event = isId(eventId) ? await getEventById(eventId) : null;
    if (!event || !(await lostRole(event, me)).canPost) return { error: "You can't post here." };
    const mine = (await lost.listLost(eventId)).filter((p) => p.userId === me.id && !p.returned);
    if (mine.length >= lost.PER_PERSON_LOST) return { error: `You have ${mine.length} open posts. Close one first.` };
    await lost.addLost({ eventId, userId: me.id, ...parsed.data, ...(photo ? { photo } : {}) });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Posted." };
}

/** `remove` deletes the post; otherwise it's marked as back with its owner. */
export async function closeLost(id: string, remove: boolean): Promise<FormState> {
  const me = await requireUser();
  try {
    const post = isId(id) ? await lost.getLost(id) : undefined;
    const event = post && (await getEventById(post.eventId));
    if (!post || !event) return { error: "That post is gone." };
    const role = await lostRole(event, me);
    const mine = post.userId === me.id;
    if (!mine && !(remove ? role.organiser : role.helper)) return { error: "You can't change that post." };
    await (remove ? lost.removeLost(id) : lost.markReturned(id));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}
