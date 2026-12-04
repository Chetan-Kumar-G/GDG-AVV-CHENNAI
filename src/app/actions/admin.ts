"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { isValidObjectId } from "mongoose";
import { User } from "@/lib/db/user.model";
import { requireAdmin } from "@/lib/auth/dal";
import { hashPassword, initialPasswordFor } from "@/lib/auth/password";
import { dbErrorState, formObject, fromZod, memberAdminSchema, type FormState } from "@/lib/forms";

// Every action re-checks admin rights against the database. Never trust the page that called it.

async function otherActiveAdmins(excludeId: string) {
  return User.countDocuments({ _id: { $ne: excludeId }, role: "admin", status: "active" });
}

export async function createMember(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = memberAdminSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);

  const password = initialPasswordFor(parsed.data.email);
  try {
    await User.create({
      ...parsed.data,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    });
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
  if (!isValidObjectId(id)) return { error: "Unknown member." };
  const parsed = memberAdminSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const target = await User.findById(id);
    if (!target) return { error: "Member not found." };

    const roleChanged = target.role !== parsed.data.role;
    if (roleChanged && parsed.data.role !== "admin") {
      if (id === me.id) return { error: "You can't remove your own admin role. Ask another admin." };
      if ((await otherActiveAdmins(id)) === 0) return { error: "The club needs at least one admin." };
    }
    // Someone who hasn't signed in yet gets the initial password for their new email.
    const emailChanged = target.email !== parsed.data.email;
    const newInitial =
      emailChanged && target.mustChangePassword ? { passwordHash: await hashPassword(initialPasswordFor(parsed.data.email)) } : {};
    await User.updateOne(
      { _id: id },
      {
        $set: { ...parsed.data, ...newInitial },
        // A new role means their old session should not keep working.
        ...(roleChanged ? { $inc: { sessionVersion: 1 } } : {}),
      }
    );
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Changes saved." };
}

export async function resetMemberPassword(id: string): Promise<FormState> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Unknown member." };
  try {
    const target = await User.findById(id).lean();
    if (!target) return { error: "Member not found." };
    const password = initialPasswordFor(target.email);
    await User.updateOne(
      { _id: id },
      {
        $set: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLoginCount: 0, lockUntil: null },
        $inc: { sessionVersion: 1 },
      }
    );
    refresh();
    return {
      ok: "Password reset to the initial password. They must set a new one after signing in.",
      tempPassword: { email: target.email, password },
    };
  } catch (err) {
    return dbErrorState(err);
  }
}

export async function setMemberStatus(id: string, status: "active" | "removed"): Promise<FormState> {
  const me = await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Unknown member." };
  try {
    if (status === "removed") {
      if (id === me.id) return { error: "You can't remove yourself." };
      const target = await User.findById(id).lean();
      if (!target) return { error: "Member not found." };
      if (target.role === "admin" && (await otherActiveAdmins(id)) === 0) {
        return { error: "The club needs at least one admin." };
      }
      await User.updateOne({ _id: id }, { $set: { status: "removed" }, $inc: { sessionVersion: 1 } });
    } else {
      await User.updateOne({ _id: id }, { $set: { status: "active" } });
    }
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: status === "removed" ? "Member removed from the website and signed out." : "Member restored." };
}

export async function deleteMember(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Unknown member." };
  if (id === me.id) return { error: "You can't delete yourself." };
  try {
    const target = await User.findById(id).lean();
    if (!target) return { error: "Member not found." };
    if (target.status !== "removed") return { error: "Remove the member first, then delete." };
    await User.deleteOne({ _id: id });
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/admin?deleted=1");
}
