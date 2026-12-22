"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createUser, findByEmail, findByFirebaseUid, getUser, updateUser } from "@/lib/db/users";
import { requireUser } from "@/lib/auth/dal";
import { createSession, deleteSession, readSession } from "@/lib/auth/session";
import { verifyGoogleToken } from "@/lib/auth/google";
import { isId } from "@/lib/db/ids";
import { burnPasswordCheck, hashPassword, isStrongPassword, PASSWORD_RULES, verifyPassword } from "@/lib/auth/password";
import { dbErrorState, emailField, fromZod, type FormState } from "@/lib/forms";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const BAD_LOGIN: FormState = { error: "Wrong email or password." };
const SLOW_DOWN: FormState = { error: "Too many attempts. Please wait 15 minutes and try again." };
const DEACTIVATED: FormState = { error: "This account has been deactivated. Contact a club admin." };
const GOOGLE_FAILED: FormState = { error: "Google sign-in didn't work. Please try again." };
const homeFor = (role: string | null | undefined) => (role === "admin" ? "/admin" : "/dashboard");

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
    // Both limits are tied to the connection, so a stranger can't lock a member out of their account.
    // They count unknown emails too, so the answer never reveals who has an account.
    const ip = await clientIp();
    if (!(await rateLimit("login", ip, 20, 15 * 60)) || !(await rateLimit("login-email", `${ip}:${email}`, 5, 15 * 60))) {
      return SLOW_DOWN;
    }

    const user = await findByEmail(email);

    if (!user?.passwordHash) {
      await burnPasswordCheck(password);
      return BAD_LOGIN;
    }
    if (!(await verifyPassword(password, user.passwordHash))) return BAD_LOGIN;
    if (user.status !== "active") return DEACTIVATED;

    await updateUser(user.id, { lastLoginAt: new Date() });
    const mcp = Boolean(user.mustChangePassword);
    await createSession({ uid: user.id, role: user.role, mcp, sv: user.sessionVersion });
    destination = mcp ? "/change-password" : homeFor(user.role);
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(destination);
}

/** Sign in or sign up with a Google account, using the ID token Firebase gave the browser. */
export async function googleSignIn(idToken: string): Promise<FormState> {
  if (typeof idToken !== "string" || idToken.length > 4096) return GOOGLE_FAILED;

  let destination: string;
  try {
    if (!(await rateLimit("google", await clientIp(), 20, 15 * 60))) return SLOW_DOWN;
    const g = await verifyGoogleToken(idToken);
    if (!g) return GOOGLE_FAILED;

    let user = (await findByFirebaseUid(g.uid)) ?? (await findByEmail(g.email));
    if (user?.firebaseUid && user.firebaseUid !== g.uid) return GOOGLE_FAILED;
    if (user && user.status !== "active") return DEACTIVATED;

    if (!user) {
      user = await createUser({
        name: g.name.length >= 2 ? g.name : g.email.slice(0, 80),
        email: g.email,
        avatarUrl: g.picture,
        firebaseUid: g.uid,
        role: "guest",
        designation: "Signed up",
        showOnTeamPage: false,
        hasPassword: false,
        mustChangePassword: false,
        lastLoginAt: new Date(),
      });
    } else {
      // An existing member proving they own the email. If they never used their first password, retire it.
      await updateUser(user.id, {
        firebaseUid: g.uid,
        lastLoginAt: new Date(),
        ...(user.mustChangePassword ? { mustChangePassword: false, hasPassword: false, passwordHash: null } : {}),
        ...(user.avatarUrl ? {} : { avatarUrl: g.picture }),
      });
    }
    await createSession({ uid: user.id, role: user.role, mcp: false, sv: user.sessionVersion });
    destination = homeFor(user.role);
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(destination);
}

// Ends every session for this account, so a copied cookie stops working too.
export async function logout() {
  const session = await readSession();
  if (session && isId(session.uid)) {
    try {
      await updateUser(session.uid, {}, { bumpSession: true, when: (u) => u.sessionVersion === session.sv });
    } catch (err) {
      console.error("[logout]", err);
    }
  }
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
    const user = await getUser(me.id);
    if (!user?.passwordHash) return { error: "This account signs in with Google and has no password." };
    if (!(await verifyPassword(parsed.data.current, user.passwordHash))) {
      return { error: "Current password is wrong.", fieldErrors: { current: "Wrong password" } };
    }
    const sv = user.sessionVersion + 1; // signs out every other device
    await updateUser(user.id, {
      passwordHash: await hashPassword(parsed.data.next),
      mustChangePassword: false,
      passwordChangedAt: new Date(),
      sessionVersion: sv,
    });
    await createSession({ uid: me.id, role: me.role, mcp: false, sv });
  } catch (err) {
    return dbErrorState(err);
  }
  redirect(`${homeFor(me.role)}?pw=changed`);
}
