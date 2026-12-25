"use server";

import { reload as refresh } from "@/lib/acting";
import { requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { getExtras } from "@/lib/db/extras";
import { isId } from "@/lib/db/ids";
import * as wall from "@/lib/db/wall";
import { getEventById } from "@/lib/events-data";
import { dbErrorState, type FormState } from "@/lib/forms";
import { sniffImage, stripJpegMeta } from "@/lib/image";
import { rateLimit } from "@/lib/rate-limit";
import { wallRole } from "@/lib/wall-access";

export async function uploadWallPhoto(eventId: string, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const file = fd.get("photo");
  if (!isId(eventId) || !(file instanceof File) || file.size === 0 || file.size > 800 * 1024) return { error: "Pick a smaller image." };
  const data = Buffer.from(await file.arrayBuffer());
  if (sniffImage(data) !== "image/jpeg") return { error: "That picture couldn't be read. Try another." };
  try {
    if (!(await rateLimit("wall", me.id, 40, 60 * 60))) return { error: "Too many uploads. Try again later." };
    const [event, extras] = await Promise.all([getEventById(eventId), getExtras(eventId)]);
    if (!event || !extras.wall || !(await wallRole(event, me)).canAdd) return { error: "You can't add photos to this wall right now." };
    const result = await wall.addWallPhoto(eventId, me.id, "image/jpeg", stripJpegMeta(data));
    if (result === "full") return { error: "This wall is full." };
    if (result === "yours-full") return { error: `You can add up to ${wall.PER_PERSON} photos. Remove one first.` };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Sent. It appears once an organiser approves it." };
}

async function photoAndRole(id: string) {
  const me = await requireUser();
  const photo = isId(id) ? await wall.getWallPhoto(id) : undefined;
  const event = photo && (await getEventById(photo.eventId));
  return { me, photo, event, organiser: event ? (await wallRole(event, me)).organiser : false };
}

export async function approvePhoto(id: string): Promise<FormState> {
  try {
    const { me, event, organiser } = await photoAndRole(id);
    if (!organiser) return { error: "Only admins and the event lead can approve photos." };
    await wall.approveWallPhoto(id);
    await logAction(me, `Approved a photo for ${event!.title}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}

export async function removePhoto(id: string): Promise<FormState> {
  try {
    const { me, photo, organiser } = await photoAndRole(id);
    if (!photo) return { error: "That photo is already gone." };
    if (!organiser && photo.userId !== me.id) return { error: "That isn't your photo." };
    await wall.removeWallPhoto(id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {};
}
