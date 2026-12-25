"use server";

import { removeUserJudging } from "@/lib/db/extras";
import { removeUserLive } from "@/lib/db/live";
import { removePortfolio } from "@/lib/db/portfolio";
import { removeUserWall } from "@/lib/db/wall";
import { removeUserCli } from "@/lib/db/cli";
import { removeUserCtf } from "@/lib/db/ctf";
import { removeReader } from "@/lib/db/newsletter";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { requireUser } from "@/lib/auth/dal";
import { verifyPassword } from "@/lib/auth/password";
import { deleteSession } from "@/lib/auth/session";
import { logAction } from "@/lib/db/audit";
import { hasBorrowedEquipment } from "@/lib/db/my-data";
import { listUserRsvps } from "@/lib/db/rsvps";
import { deleteUser, getUser } from "@/lib/db/users";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { mailPromoted } from "@/lib/ticket-mail";

/** Deletes the signed-in person's own account. Payment and store records are kept. */
export async function deleteMyAccount(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  // Keeps the club from being left with nobody in charge.
  if (me.role === "admin") return { error: "Ask another admin to change your role first." };
  const typed = String(fd.get("confirm") ?? "");
  try {
    if (!(await rateLimit("delete-account", me.id, 5, 60 * 60))) return { error: "Too many tries. Try again in an hour." };
    const record = await getUser(me.id); // the stored account, with its password hash
    if (!record) return { error: "Account not found." };
    // A session left open on a shared computer mustn't be enough.
    if (record.hasPassword && record.passwordHash) {
      if (typed.length > 128 || !(await verifyPassword(typed, record.passwordHash))) return { error: "That password isn't right." };
    } else if (typed.trim().toLowerCase() !== me.email.toLowerCase()) {
      return { error: "Type your email address exactly." };
    }
    if (await hasBorrowedEquipment(me.id)) return { error: "Return the club equipment you've borrowed first." };

    const events = (await listUserRsvps(me.id)).map((r) => r.eventId);
    await removeUserCtf(me.id);
    await removeUserCli(me.id);
    await removeReader(me.email);
    await removeUserWall(me.id);
    await removeUserJudging(me.id);
    await removeUserLive(me.id);
    await removePortfolio(me.id);
    await deleteUser(me.id);
    await logAction(me, `${me.name} deleted their own account`);
    // Google sign-in keeps its own record. Failing to remove it doesn't undo the deletion.
    if (record.firebaseUid) await getAuth().deleteUser(record.firebaseUid).catch((err) => console.error("[delete account]", err?.code ?? "auth"));
    after(async () => {
      for (const id of events) await mailPromoted(id);
    });
    await deleteSession();
  } catch (err) {
    return dbErrorState(err);
  }
  redirect("/?account=deleted");
}
