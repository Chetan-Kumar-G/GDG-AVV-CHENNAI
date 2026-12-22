// Reading Telegram updates and writing replies. No imports of server code, so it can be tested.

export type Incoming = { chatId: number; command: string | null; text: string };

export function parseUpdate(update: unknown): Incoming | null {
  const message = (update as { message?: { text?: unknown; chat?: { id?: unknown; type?: unknown }; from?: { is_bot?: unknown } } } | null)?.message;
  if (!message || typeof message.text !== "string" || typeof message.chat?.id !== "number" || message.from?.is_bot) return null;

  const match = /^\/([a-z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(message.text.trim());
  if (match) return { chatId: message.chat.id, command: match[1].toLowerCase(), text: (match[2] ?? "").trim() };
  // In groups only commands are answered, so the bot never joins ordinary chat.
  return message.chat.type === "private" ? { chatId: message.chat.id, command: null, text: message.text.trim() } : null;
}

/** Turns "/events/x" into a full address Telegram can open. */
export const fullLinks = (text: string, siteUrl: string) =>
  siteUrl ? text.replace(/(^|[\s(])(\/(?:events|team|calendar)\b[\w/-]*)/g, `$1${siteUrl}$2`) : text;

export const HELP =
  "Hi! I can tell you about our events.\n\n/events - what's coming up\n/now - what's happening right now\n/ask your question - ask anything about the club\n\nIn a private chat you can just type your question. Please don't send personal details.";
