// npm run telegram -- connect https://your-site.example   (tell Telegram where the live site is)
// npm run telegram -- local                               (try the bot against `npm run dev`)
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const [mode, url] = process.argv.slice(2);

if (!token || !secret) {
  console.error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in .env.local first (see .env.example).");
  process.exit(1);
}

async function api(method: string, body: object) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  if (!data.ok) throw new Error(`Telegram: ${data.description}`);
  return data.result;
}

const commands = [
  { command: "events", description: "What's coming up" },
  { command: "now", description: "What's happening right now" },
  { command: "ask", description: "Ask about the club" },
  { command: "subscribe", description: "Get event announcements" },
  { command: "unsubscribe", description: "Stop announcements" },
  { command: "myevents", description: "Your events" },
  { command: "sos", description: "Call for help at an event" },
  { command: "done", description: "Close your help request" },
  { command: "wifi", description: "Wi-Fi for your event" },
  { command: "requests", description: "Open help requests (organisers)" },
  { command: "link", description: "Connect your website account" },
  { command: "unlink", description: "Disconnect your account" },
];

if (mode === "local" || mode === "connect") await api("setMyCommands", { commands }); // the menu in Telegram

if (mode === "connect" && url?.startsWith("https://")) {
  await api("setWebhook", { url: `${url.replace(/\/+$/, "")}/api/telegram`, secret_token: secret, allowed_updates: ["message"] });
  console.log("Connected. Send your bot /events to check.");
} else if (mode === "local") {
  const local = url || "http://localhost:3000";
  await api("deleteWebhook", {}); // run `connect` again afterwards to put the live site back
  console.log(`Passing messages to ${local}. Press Ctrl+C to stop.`);
  let offset = 0;
  for (;;) {
    const updates = (await api("getUpdates", { offset, timeout: 30, allowed_updates: ["message"] })) as { update_id: number }[];
    for (const update of updates) {
      offset = update.update_id + 1;
      const res = await fetch(`${local}/api/telegram`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
        body: JSON.stringify(update),
      });
      console.log("Message passed on:", res.status);
    }
  }
} else {
  console.error("Use: npm run telegram -- connect https://your-site   or   npm run telegram -- local");
  process.exit(1);
}
export {};
