"use server";

import { refresh, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { clearErrors } from "@/lib/db/errors";
import { saveOff } from "@/lib/db/settings";
import { FEATURE_KEYS } from "@/lib/features";
import { dbErrorState, type FormState } from "@/lib/forms";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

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

/** Sends a message to the admin's own address, so a broken email setup shows up straight away. */
export async function sendTestEmail(): Promise<FormState> {
  const me = await requireAdmin();
  if (!isEmailConfigured()) return { error: "Add BREVO_API_KEY and EMAIL_FROM, then redeploy." };
  try {
    if (!(await rateLimit("test-email", me.id, 5, 60 * 60))) return { error: "That's enough tests for now. Try again in an hour." };
  } catch (err) {
    return dbErrorState(err);
  }
  const sent = await sendEmail({ email: me.email, name: me.name }, "Test email", `This is a test from the ${site.chapter} website. Email is working.`, site.chapter);
  return sent ? { ok: `Sent to ${me.email}. Check your inbox and spam folder.` } : { error: "The email service refused it. Check the API key, and that EMAIL_FROM is a verified sender in Brevo." };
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
