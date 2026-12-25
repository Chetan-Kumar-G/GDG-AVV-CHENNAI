"use server";

import { reload as refresh } from "@/lib/acting";
import { updateUser } from "@/lib/db/users";
import { saveAvatar } from "@/lib/db/avatars";
import { sniffImage } from "@/lib/image";
import { rateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth/dal";
import { dbErrorState, formObject, fromZod, profileSchema, type FormState } from "@/lib/forms";

// Members can only edit their own profile fields. Role, designation, team and email are admin-only.
export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { github, linkedin, website, ...rest } = parsed.data;

  try {
    await updateUser(me.id, { ...rest, social: { github, linkedin, website } });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Profile saved." };
}

const MAX_PHOTO_BYTES = 300 * 1024;

export async function uploadAvatar(fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_PHOTO_BYTES) return { error: "Pick a smaller image." };
  const data = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(data);
  if (!type) return { error: "Only JPG, PNG or WebP images." };

  try {
    if (!(await rateLimit("avatar", me.id, 20, 60 * 60))) return { error: "Too many uploads. Try again later." };
    await saveAvatar(me.id, type, data);
    await updateUser(me.id, { avatarUrl: `/api/avatar/${me.id}?v=${Date.now()}` });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Photo updated." };
}
