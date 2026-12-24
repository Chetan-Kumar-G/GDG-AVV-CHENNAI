"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { hashPassword, isStrongPassword, PASSWORD_RULES } from "@/lib/auth/password";
import { createReset, RESET_MINUTES, takeReset } from "@/lib/db/resets";
import { findByEmail, updateUser } from "@/lib/db/users";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { dbErrorState, emailField, fromZod, type FormState } from "@/lib/forms";
import { siteUrl } from "@/lib/links";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

// The same answer whether or not the address has an account.
const SENT: FormState = { ok: "If that address has a password here, we've emailed a link to reset it." };

export async function requestReset(_prev: FormState, fd: FormData): Promise<FormState> {
  // The link's address comes from settings, never from the request, so it can't be pointed elsewhere.
  if (!isEmailConfigured() || !siteUrl) return { error: "Password emails aren't set up. Ask a club admin to reset it." };
  const parsed = z.object({ email: emailField }).safeParse({ email: fd.get("email") });
  if (!parsed.success) return fromZod(parsed.error);
  const { email } = parsed.data;
  try {
    if (!(await rateLimit("reset", await clientIp(), 10, 60 * 60))) return { error: "Too many requests. Try again in an hour." };
    if (await rateLimit("reset-email", email, 3, 60 * 60)) {
      // Sent after replying, so the time taken says nothing about who has an account.
      after(async () => {
        try {
          const user = await findByEmail(email);
          if (!user?.passwordHash || user.status !== "active") return;
          const link = `${siteUrl}/reset-password?token=${await createReset(user.id, user.sessionVersion)}`;
          const text = `Hi ${user.name},\n\nChoose a new password here. The link works once, for ${RESET_MINUTES} minutes:\n${link}\n\nIf you didn't ask for this, ignore this email.`;
          await sendEmail({ email: user.email, name: user.name }, "Reset your password", text, site.chapter);
        } catch (err) {
          console.error("[reset]", err);
        }
      });
    }
  } catch (err) {
    return dbErrorState(err);
  }
  return SENT;
}

const newPassword = z
  .object({ next: z.string().max(128).refine(isStrongPassword, PASSWORD_RULES), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords don't match" });

export async function resetPassword(token: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = newPassword.safeParse({ next: fd.get("next"), confirm: fd.get("confirm") });
  if (!parsed.success) return fromZod(parsed.error);
  const expired: FormState = { error: "That link has expired or was already used. Ask for a new one." };
  try {
    if (!(await rateLimit("reset-use", await clientIp(), 20, 15 * 60))) return { error: "Too many attempts. Wait 15 minutes." };
    const found = await takeReset(String(token));
    if (!found) return expired;
    const passwordHash = await hashPassword(parsed.data.next);
    // Refused if anything signed them out since the link was sent (new password, role or email).
    const done = await updateUser(
      found.userId,
      { passwordHash, hasPassword: true, mustChangePassword: false, passwordChangedAt: new Date() },
      { bumpSession: true, when: (u) => u.status === "active" && u.sessionVersion === found.sv }
    );
    if (!done) return expired;
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/login?reset=1");
}
