"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { User } from "@/lib/db/user.model";
import { requireUser } from "@/lib/auth/dal";
import { createSession, deleteSession } from "@/lib/auth/session";
import { burnPasswordCheck, hashPassword, isStrongPassword, PASSWORD_RULES, verifyPassword } from "@/lib/auth/password";
import { dbErrorState, emailField, fromZod, type FormState } from "@/lib/forms";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const BAD_LOGIN: FormState = { error: "Wrong email or password." };
const SLOW_DOWN: FormState = { error: "Too many attempts. Please wait 15 minutes and try again." };

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password").max(128),
});

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return fromZod(parsed.error);
  const { email, password } = parsed.data;

  let destination: string;
  try {
    // Per-connection limit on top of the per-account lockout below: stops one person guessing
    // passwords for many accounts (initial passwords follow a known pattern).
    if (!(await rateLimit("login", await clientIp(), 20, 15 * 60))) return SLOW_DOWN;

    const user = await User.findOne({ email }).select("+passwordHash +failedLoginCount +lockUntil");

    if (!user) {
      await burnPasswordCheck(password);
      return BAD_LOGIN;
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      return { error: `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      const count = (user.failedLoginCount ?? 0) + 1;
      await User.updateOne(
        { _id: user._id },
        count >= MAX_ATTEMPTS
          ? { $set: { failedLoginCount: 0, lockUntil: new Date(Date.now() + LOCK_MINUTES * 60000) } }
          : { $set: { failedLoginCount: count } }
      );
      return BAD_LOGIN;
    }
    if (user.status !== "active") {
      return { error: "This account has been deactivated. Contact a club admin." };
    }

    await User.updateOne({ _id: user._id }, { $set: { failedLoginCount: 0, lockUntil: null, lastLoginAt: new Date() } });
    await createSession({
      uid: String(user._id),
      role: user.role === "admin" ? "admin" : "member",
      mcp: Boolean(user.mustChangePassword),
      sv: user.sessionVersion ?? 0,
    });
    destination = user.mustChangePassword ? "/change-password" : user.role === "admin" ? "/admin" : "/dashboard";
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(destination);
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

const changeSchema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(128),
    next: z.string().max(128).refine(isStrongPassword, PASSWORD_RULES),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords don't match" })
  .refine((v) => v.next !== v.current, { path: ["next"], message: "Pick a password different from the current one" });

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser({ allowPendingPasswordChange: true });
  const parsed = changeSchema.safeParse({ current: fd.get("current"), next: fd.get("next"), confirm: fd.get("confirm") });
  if (!parsed.success) return fromZod(parsed.error);

  try {
    if (!(await rateLimit("change-password", me.id, 10, 15 * 60))) return SLOW_DOWN;
    const user = await User.findById(me.id).select("+passwordHash");
    if (!user) return { error: "Account not found. Please sign in again." };
    if (!(await verifyPassword(parsed.data.current, user.passwordHash))) {
      return { error: "Current password is wrong.", fieldErrors: { current: "Wrong password" } };
    }
    const sv = (user.sessionVersion ?? 0) + 1; // signs out every other device
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash: await hashPassword(parsed.data.next),
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          sessionVersion: sv,
        },
      }
    );
    await createSession({ uid: me.id, role: me.role, mcp: false, sv });
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(me.role === "admin" ? "/admin?pw=changed" : "/dashboard?pw=changed");
}
