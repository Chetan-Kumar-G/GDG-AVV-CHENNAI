import { createHash, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { ACCOUNT_COMMANDS, accountReply } from "@/lib/bot-account";
import { limitedAsk } from "@/lib/ai/limited-ask";
import { isDbConfigured } from "@/lib/db/firestore";
import { subscribe, unsubscribe } from "@/lib/db/subscribers";
import { eventEnd, happeningNow, type ClubEvent } from "@/lib/events";
import { listPublicEvents } from "@/lib/events-data";
import { siteUrl } from "@/lib/links";
import { rateLimit } from "@/lib/rate-limit";
import { fullLinks, HELP, parseUpdate, sendMessage, type Incoming } from "@/lib/telegram";
import { formatDateTime } from "@/lib/time";

// The Telegram bot. Telegram calls this for every message; answers come from the same live
// database as the website, so there is nothing to keep in sync.

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return new Response(null, { status: 404 });
  // Only Telegram knows the secret, so nobody else can spend our AI quota through here.
  if (!timingSafeEqual(digest(req.headers.get("x-telegram-bot-api-secret-token") ?? ""), digest(secret))) {
    return new Response(null, { status: 401 });
  }

  const message = parseUpdate(await req.json().catch(() => null));
  // Reply after responding: a slow answer would otherwise make Telegram send the message again.
  if (message) {
    after(async () => {
      try {
        const status = await sendMessage(token, message.chatId, await reply(message));
        if (status !== 200) throw new Error(`Telegram said ${status}`); // never log the URL: it holds the token
      } catch (err) {
        console.error("[telegram]", err);
      }
    });
  }
  return new Response(null, { status: 200 });
}

async function reply({ chatId, command, text }: Incoming) {
  if (command === "start" || command === "help") return HELP;
  if (!isDbConfigured()) return "I'm not set up yet. Please try again later.";

  if (command && ACCOUNT_COMMANDS.includes(command)) return accountReply(chatId, command, text);

  if (command === "events" || command === "now") {
    if (!(await rateLimit("telegram", String(chatId), 30, 10 * 60))) return "Slow down a little, and try again in a few minutes.";
    const { upcoming } = await listPublicEvents();
    if (command === "now") {
      const live = happeningNow(upcoming);
      return live.length ? list("Happening right now:", live, (e) => `until ${formatDateTime(eventEnd(e).toISOString())}`) : "Nothing is happening right now. Try /events.";
    }
    const next = upcoming.filter((e) => e.status === "published").slice(0, 8);
    return next.length ? list("Coming up:", next, (e) => formatDateTime(e.startsAt)) : "Nothing announced yet. Check back soon.";
  }

  if (command === "subscribe" || command === "unsubscribe") {
    if (!(await rateLimit("telegram", String(chatId), 30, 10 * 60))) return "Slow down a little, and try again in a few minutes.";
    await (command === "subscribe" ? subscribe(chatId) : unsubscribe(chatId));
    return command === "subscribe" ? "Done. New events and day-before reminders will arrive here. /unsubscribe to stop." : "Done. No more announcements here.";
  }

  if (command && command !== "ask") return HELP;
  if (text.length < 2 || text.length > 300) return "Send me a question of up to 300 characters, for example: /ask any AI workshops?";
  const { answer, error } = await limitedAsk(text, `telegram:${chatId}`);
  return fullLinks(answer ?? error!, siteUrl);
}

const list = (heading: string, events: ClubEvent[], when: (e: ClubEvent) => string) =>
  [heading, ...events.map((e) => [e.title, `${when(e)}${e.venue ? ` · ${e.venue}` : ""}${e.room ? ` · room ${e.room}` : ""}`, siteUrl && `${siteUrl}/events/${e.slug}`].filter(Boolean).join("\n"))].join("\n\n");
