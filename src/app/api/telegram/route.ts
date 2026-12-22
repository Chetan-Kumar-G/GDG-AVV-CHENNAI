import { createHash, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { limitedAsk } from "@/lib/ai/limited-ask";
import { isDbConfigured } from "@/lib/db/firestore";
import { eventEnd, happeningNow, type ClubEvent } from "@/lib/events";
import { listPublicEvents } from "@/lib/events-data";
import { siteUrl } from "@/lib/links";
import { rateLimit } from "@/lib/rate-limit";
import { fullLinks, HELP, parseUpdate, type Incoming } from "@/lib/telegram";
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
        await send(token, message.chatId, await reply(message));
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

  if (command && command !== "ask") return HELP;
  if (text.length < 2 || text.length > 300) return "Send me a question of up to 300 characters, for example: /ask any AI workshops?";
  const { answer, error } = await limitedAsk(text, `telegram:${chatId}`);
  return fullLinks(answer ?? error!, siteUrl);
}

const list = (heading: string, events: ClubEvent[], when: (e: ClubEvent) => string) =>
  [heading, ...events.map((e) => [e.title, `${when(e)}${e.venue ? ` · ${e.venue}` : ""}`, siteUrl && `${siteUrl}/events/${e.slug}`].filter(Boolean).join("\n"))].join("\n\n");

// Plain text on purpose: no formatting to escape, so event titles can't break a message.
async function send(token: string, chatId: number, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Telegram said ${res.status}`); // never log the URL: it holds the token
}
