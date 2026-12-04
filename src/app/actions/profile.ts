"use server";

import { refresh } from "next/cache";
import { User } from "@/lib/db/user.model";
import { requireUser } from "@/lib/auth/dal";
import { dbErrorState, formObject, fromZod, profileSchema, type FormState } from "@/lib/forms";

// Members can only edit their own profile fields. Role, designation, team and email are admin-only.
export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { github, linkedin, website, ...rest } = parsed.data;

  try {
    await User.updateOne({ _id: me.id }, { $set: { ...rest, social: { github, linkedin, website } } });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Profile saved." };
}
