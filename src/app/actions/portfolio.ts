"use server";

import { reload as refresh } from "@/lib/acting";
import { requireUser } from "@/lib/auth/dal";
import { setPortfolio } from "@/lib/db/portfolio";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

export async function sharePortfolio(on: boolean): Promise<FormState> {
  const me = await requireUser();
  try {
    if (!(await rateLimit("portfolio", me.id, 30, 60 * 60))) return { error: "Too many changes. Try again later." };
    await setPortfolio(me.id, on === true);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: on === true ? "Your page is public now." : "Your page is hidden." };
}
