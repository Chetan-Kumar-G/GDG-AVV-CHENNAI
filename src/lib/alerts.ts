import { isDbConfigured } from "@/lib/db/firestore";
import { noteError } from "@/lib/db/errors";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { scrub } from "@/lib/scrub";

export const alertChannel = () =>
  process.env.ALERT_WEBHOOK_URL ? "webhook" : process.env.ALERT_EMAIL && isEmailConfigured() ? "email" : null;

/** Records a failure for the Setup page, and tells someone if a channel is set. Never throws. */
export async function reportError(where: string, err: unknown) {
  try {
    if (!isDbConfigured()) return;
    const message = scrub(err);
    if (!(await noteError(where, message))) return;
    const text = `Website error in ${where}\n${message}\nDetails are in the hosting logs.`;
    if (process.env.ALERT_WEBHOOK_URL) {
      await fetch(process.env.ALERT_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, text, allowed_mentions: { parse: [] } }), // Discord and Slack
        signal: AbortSignal.timeout(5_000),
      });
    } else if (alertChannel() === "email") {
      await sendEmail({ email: process.env.ALERT_EMAIL!, name: "Admin" }, `Website error: ${where}`, text);
    }
  } catch (e) {
    console.warn("[alerts]", scrub(e));
  }
}
