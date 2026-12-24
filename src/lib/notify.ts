import "server-only";
import { claimNotice, getEvent, listEvents, type EventRecord } from "@/lib/db/events";
import { listSubscribers, unsubscribe } from "@/lib/db/subscribers";
import { eventEnd } from "@/lib/events";
import { siteUrl } from "@/lib/links";
import { noticeText, startsTomorrow } from "@/lib/reminders";
import { sendMessage } from "@/lib/telegram";
import { isEmailConfigured } from "@/lib/email";
import { mailReminders } from "@/lib/ticket-mail";

// Announcements to Telegram subscribers and a Discord channel. Both are optional.

const isConfigured = () => Boolean(process.env.TELEGRAM_BOT_TOKEN || process.env.DISCORD_WEBHOOK_URL || isEmailConfigured());

export async function broadcast(text: string) {
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (webhook) {
    // No mentions: an event title can never ping @everyone.
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (!res?.ok) console.error("[discord]", res?.status ?? "unreachable"); // the address is a secret
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  for (const chatId of await listSubscribers()) {
    const status = await sendMessage(token, chatId, text).catch(() => 0);
    if (status === 403) await unsubscribe(chatId); // they blocked the bot
    await new Promise((r) => setTimeout(r, 50)); // Telegram allows about 30 messages a second
  }
}

const open = (e: EventRecord | null): e is EventRecord =>
  Boolean(e && e.status === "published" && eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) > new Date());

/** Announces an event the first time it is published. */
export async function announceEvent(id: string) {
  if (!isConfigured()) return;
  const e = await getEvent(id);
  if (!open(e) || e.startsAt < new Date() || !(await claimNotice(id, "announcedAt"))) return;
  await broadcast(noticeText("new", e, siteUrl));
}

/** Sends the day-before reminders. Run once a day; repeating it sends nothing twice. */
export async function sendReminders() {
  if (!isConfigured()) return 0;
  let sent = 0;
  for (const e of await listEvents(["published"])) {
    if (!startsTomorrow(e.startsAt) || !(await claimNotice(e.id, "remindedAt"))) continue;
    await broadcast(noticeText("reminder", e, siteUrl));
    await mailReminders(e);
    sent += 1;
  }
  return sent;
}
