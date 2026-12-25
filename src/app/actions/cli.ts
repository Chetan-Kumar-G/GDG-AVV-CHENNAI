"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { approveLogin, removeUserCli } from "@/lib/db/cli";
import { getUser } from "@/lib/db/users";
import { featureOn } from "@/lib/features-cache";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

export async function approveTerminal(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!(await featureOn("cli"))) return { error: "The terminal app is switched off." };
  try {
    // Few tries, so codes can't be guessed.
    if (!(await rateLimit("cli-approve", me.id, 10, 10 * 60))) return { error: "Too many tries. Wait a few minutes." };
    const user = await getUser(me.id);
    if (!user || !(await approveLogin(String(fd.get("code") ?? "").slice(0, 20), me.id, user.sessionVersion))) {
      return { error: "That code isn't right, or it has expired. Run gdg login again." };
    }
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Connected. Go back to your terminal." };
}

export async function disconnectTerminals(): Promise<FormState> {
  const me = await requireUser();
  try {
    await removeUserCli(me.id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "All terminals are signed out." };
}
