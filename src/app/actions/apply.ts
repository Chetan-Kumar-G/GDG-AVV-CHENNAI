"use server";

import { reload as refresh } from "@/lib/acting";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { decide, submitApplication } from "@/lib/db/applications";
import { logAction } from "@/lib/db/audit";
import { isId } from "@/lib/db/ids";
import { getUser, updateUser } from "@/lib/db/users";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { TEAMS } from "@/lib/members";
import { rateLimit } from "@/lib/rate-limit";
import { featureOn } from "@/lib/features-cache";

const schema = z.object({
  team: z.enum(TEAMS as [string, ...string[]], "Pick a team"),
  about: z.string().trim().min(30, "Tell us a bit more (at least 30 characters)").max(1500),
});

export async function apply(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (me.role !== "guest") return { error: "You're already a member." };
  if (!(await featureOn("apply"))) return { error: "Applications are closed." };
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await rateLimit("apply", me.id, 5, 60 * 60))) return { error: "Too many tries. Come back in an hour." };
    await submitApplication(me.id, parsed.data.team, parsed.data.about);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Application sent." };
}

export async function decideApplication(userId: string, accept: boolean): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(userId)) return { error: "Unknown application." };
  try {
    const user = await getUser(userId);
    if (!user) return { error: "That account no longer exists." };
    if (accept && !(user.role === "guest" && user.status === "active")) return { error: "Only an active sign-up can be accepted." };
    const found = await decide(userId, accept ? "accepted" : "rejected");
    if (!found) return { error: "Already decided." };
    if (accept) {
      await updateUser(
        userId,
        { role: "member", designation: "Member", team: found.team },
        { bumpSession: true, when: (u) => u.role === "guest" && u.status === "active" }
      );
    }
    await logAction(me, `${accept ? "Accepted" : "Rejected"} ${user.name}'s application for ${found.team}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: accept ? "Accepted. They need to sign in again." : "Rejected." };
}
