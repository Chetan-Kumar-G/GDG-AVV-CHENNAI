"use server";

import { removeUserCli } from "@/lib/db/cli";
import { removeUserCtf } from "@/lib/db/ctf";
import { removeUserJudging } from "@/lib/db/extras";
import { removeUserLive } from "@/lib/db/live";
import { removePortfolio } from "@/lib/db/portfolio";
import { removeUserWall } from "@/lib/db/wall";
import { removeReader } from "@/lib/db/newsletter";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { isId } from "@/lib/db/ids";
import { logAction } from "@/lib/db/audit";
import { createUser, deleteUser, getUser, updateUser } from "@/lib/db/users";
import { requireAdmin } from "@/lib/auth/dal";
import { generateTempPassword, hashPassword } from "@/lib/auth/password";
import { dbErrorState, formObject, fromZod, memberAdminSchema, type FormState } from "@/lib/forms";

// Every action re-checks admin rights against the database. Never trust the page that called it.

export async function createMember(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = memberAdminSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);

  const password = generateTempPassword();
  try {
    await createUser({
      ...parsed.data,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    });
    await logAction(me, `Added ${parsed.data.name} as ${parsed.data.role}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return {
    ok: `${parsed.data.name} added.`,
    tempPassword: { email: parsed.data.email, password },
  };
}

export async function updateMember(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown member." };
  const parsed = memberAdminSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const target = await getUser(id);
    if (!target) return { error: "Member not found." };
    if (target.role === "guest") return { error: "Make them a member first." };

    const roleChanged = target.role !== parsed.data.role;
    if (roleChanged && parsed.data.role !== "admin" && id === me.id) {
      return { error: "You can't remove your own admin role. Ask another admin." };
    }
    // A new email means the old Google account must no longer open this one.
    const emailChanged = target.email !== parsed.data.email;
    await updateUser(
      id,
      { ...parsed.data, ...(emailChanged ? { firebaseUid: null } : {}) },
      // A new role or email means their old session should not keep working.
      { bumpSession: roleChanged || emailChanged, keepAdmin: true }
    );
    await logAction(me, roleChanged ? `Changed ${target.name} from ${target.role} to ${parsed.data.role}` : `Edited ${target.name}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Changes saved." };
}

/** Turns a Google sign-up into a club member. */
export async function promoteToMember(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown account." };
  try {
    const done = await updateUser(
      id,
      { role: "member", designation: "Member" },
      { bumpSession: true, when: (u) => u.role === "guest" && u.status === "active" }
    );
    if (!done) return { error: "Only an active sign-up can be made a member." };
    await logAction(me, `Made ${(await getUser(id))?.name} a member`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "They are now a member. They need to sign in again." };
}

export async function resetMemberPassword(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown member." };
  try {
    const target = await getUser(id);
    if (!target) return { error: "Member not found." };
    const password = generateTempPassword();
    await updateUser(
      id,
      { passwordHash: await hashPassword(password), mustChangePassword: true, hasPassword: true },
      { bumpSession: true }
    );
    await logAction(me, `Reset ${target.name}'s password`);
    refresh();
    return {
      ok: "Password reset. They must set a new one after signing in.",
      tempPassword: { email: target.email, password },
    };
  } catch (err) {
    return dbErrorState(err);
  }
}

export async function setMemberStatus(id: string, status: "active" | "removed"): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown member." };
  try {
    if (status === "removed") {
      if (id === me.id) return { error: "You can't remove yourself." };
      if (!(await updateUser(id, { status: "removed" }, { bumpSession: true, keepAdmin: true }))) {
        return { error: "Member not found." };
      }
    } else {
      await updateUser(id, { status: "active" });
    }
  } catch (err) {
    return dbErrorState(err);
  }
  await logAction(me, `${status === "removed" ? "Removed" : "Restored"} ${(await getUser(id))?.name}`);
  refresh();
  return { ok: status === "removed" ? "Member removed from the website and signed out." : "Member restored." };
}

export async function deleteMember(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown member." };
  if (id === me.id) return { error: "You can't delete yourself." };
  try {
    const target = await getUser(id);
    if (!target) return { error: "Member not found." };
    if (target.status !== "removed") return { error: "Remove the member first, then delete." };
    await removeUserCtf(id);
    await removeUserCli(id);
    await removeUserWall(id);
    await removeUserJudging(id);
    await removeUserLive(id);
    await removePortfolio(id);
    await removeReader(target.email);
    await deleteUser(id);
    await logAction(me, `Permanently deleted ${target.name}`);
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/admin?deleted=1");
}
