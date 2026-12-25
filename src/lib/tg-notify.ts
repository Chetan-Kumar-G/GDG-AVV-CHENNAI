import "server-only";
import { listLinks, unlinkChat } from "@/lib/db/telegram-link";
import { getUsersByIds } from "@/lib/db/users";
import { sendMessage } from "@/lib/telegram";

/** Messages people on Telegram, if they linked their account. Never throws. */
export async function telegramUsers(userIds: string[], text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  try {
    for (const user of (await getUsersByIds(userIds)).values()) {
      if (user.status !== "active") continue;
      for (const { chatId, sv } of await listLinks(user.id)) {
        if (sv !== user.sessionVersion) continue; // signed out everywhere since linking
        if ((await sendMessage(token, chatId, text).catch(() => 0)) === 403) await unlinkChat(chatId);
      }
    }
  } catch (err) {
    console.error("[telegram]", err);
  }
}
