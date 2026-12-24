import "server-only";
import { isDbConfigured } from "@/lib/db/firestore";
import { reportError } from "@/lib/alerts";
import { rateLimit } from "@/lib/rate-limit";
import { ask } from "./assistant";
import { readOff } from "@/lib/db/settings";
import { isAiConfigured } from "./gemini";

// The one way in to the assistant, for the website and the Telegram bot alike.
export async function limitedAsk(question: string, who: string): Promise<{ answer?: string; error?: string }> {
  if (!isAiConfigured() || !isDbConfigured()) return { error: "The assistant isn't set up yet." };
  try {
    // Read directly: the Telegram bot calls this from outside a page.
    if ((await readOff()).includes("ask")) return { error: "The assistant is switched off. See the Events page." };
    // Every question costs money, so limit each visitor and the whole club.
    if (!(await rateLimit("ask", who, 10, 10 * 60))) return { error: "That's a lot of questions. Try again in a few minutes." };
    if (!(await rateLimit("ask-all", "site", 500, 24 * 60 * 60))) return { error: "The assistant has reached today's limit. See the Events page." };
    const answer = await ask(question);
    return answer ? { answer } : { error: "I couldn't work that one out. Try asking another way." };
  } catch (err) {
    console.error("[ask]", err);
    await reportError("assistant", err);
    return { error: "The assistant is unavailable right now. See the Events page." };
  }
}
