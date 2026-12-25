"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { LINK_MINUTES, makeLinkCode, removeUserTelegram } from "@/lib/db/telegram-link";
import { getUser } from "@/lib/db/users";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

export async function telegramCode(): Promise<FormState> {
  const me = await requireUser();
  try {
    if (!(await rateLimit("tgcode", me.id, 10, 60 * 60))) return { error: "Too many codes. Try again later." };
    const user = await getUser(me.id);
    if (!user) return { error: "Sign in again." };
    return { ok: `Send this to our Telegram bot within ${LINK_MINUTES} minutes: /link ${await makeLinkCode(me.id, user.sessionVersion)}` };
  } catch (err) {
    return dbErrorState(err);
  }
}

export async function telegramDisconnect(): Promise<FormState> {
  const me = await requireUser();
  try {
    await removeUserTelegram(me.id);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Disconnected." };
}
