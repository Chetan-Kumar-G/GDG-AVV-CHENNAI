import "server-only";
import { returnLeftovers } from "@/lib/db/snack-stock";
import { claimNotice, getEvent, listEvents, type EventRecord } from "@/lib/db/events";
import { listSubscribers, unsubscribe } from "@/lib/db/subscribers";
import { eventEnd } from "@/lib/events";
import { siteUrl } from "@/lib/links";
import { noticeText, startsTomorrow } from "@/lib/reminders";
import { sendMessage } from "@/lib/telegram";
import { isEmailConfigured } from "@/lib/email";
import { mailReminders } from "@/lib/ticket-mail";
import { resultsOut } from "@/lib/countdown";
import { sendNewsletter } from "@/lib/newsletter";
import { isPushConfigured, notifyBrowsers } from "@/lib/push";
import { formatDateTime } from "@/lib/time";

// Announcements to Telegram subscribers and a Discord channel. Both are optional.

const isConfigured = () => Boolean(process.env.TELEGRAM_BOT_TOKEN || process.env.DISCORD_WEBHOOK_URL || isEmailConfigured() || isPushConfigured());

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
  await notifyBrowsers(null, { title: `New event: ${e.title}`, body: when(e), url: `/events/${e.slug}` });
}

const when = (e: EventRecord) => `${formatDateTime(e.startsAt.toISOString())}${e.venue ? ` · ${e.venue}` : ""}`;

/** Tells followers that an event's results are out, once. */
export async function announceResults(id: string) {
  const e = await getEvent(id);
  if (!e || e.status !== "published" || !resultsOut(e.resultsAt) || !(await claimNotice(id, "resultsNotifiedAt"))) return;
  await notifyBrowsers(id, { title: `Results are out: ${e.title}`, body: "Tap to see them.", url: `/events/${e.slug}` });
}

/** Sends the day-before reminders. Run once a day; repeating it sends nothing twice. */
export async function sendReminders() {
  // The daily run also puts finished events' unsold snacks back on the shelf.
  for (const e of await listEvents(["published", "cancelled"])) {
    const ended = Date.now() - eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }).getTime() > 3600_000;
    if (ended && Object.values(e.drawn ?? {}).some((n) => n > 0)) await returnLeftovers(e.id).catch((err) => console.error("[snacks]", err));
  }
  if (!isConfigured()) return 0;
  let sent = 0;
  const published = await listEvents(["published"]);
  // Daily catch-up for results nobody has opened yet, and the rest of a long newsletter.
  const recent = (d?: Date | null) => resultsOut(d) && Date.now() - d!.getTime() < 3 * 86400_000;
  for (const e of published) if (!e.resultsNotifiedAt && recent(e.resultsAt)) await announceResults(e.id).catch((err) => console.error("[results]", err));
  await sendNewsletter().catch((err) => console.error("[newsletter]", err));
  for (const e of published) {
    if (!startsTomorrow(e.startsAt) || !(await claimNotice(e.id, "remindedAt"))) continue;
    await broadcast(noticeText("reminder", e, siteUrl));
    await mailReminders(e);
    await notifyBrowsers(e.id, { title: `Tomorrow: ${e.title}`, body: when(e), url: `/events/${e.slug}` });
    sent += 1;
  }
  return sent;
}
