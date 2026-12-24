"use server";

import { refresh, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { clearErrors } from "@/lib/db/errors";
import { saveOff } from "@/lib/db/settings";
import { FEATURE_KEYS } from "@/lib/features";
import { dbErrorState, type FormState } from "@/lib/forms";

export async function saveFeatures(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const off = FEATURE_KEYS.filter((k) => fd.get(k) !== "on");
  try {
    await saveOff(off);
    await logAction(me, off.length ? `Switched off pages: ${off.join(", ")}` : "Switched all pages on");
  } catch (err) {
    return dbErrorState(err);
  }
  updateTag("features");
  refresh();
  return { ok: "Saved." };
}

export async function dismissErrors(): Promise<FormState> {
  await requireAdmin();
  try {
    await clearErrors();
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Cleared." };
}
