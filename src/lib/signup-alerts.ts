import "server-only";
import { getEvent } from "@/lib/db/events";
import { getUser } from "@/lib/db/users";
import { listWatchers, removeWatcher } from "@/lib/db/watchers";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { eventEnd } from "@/lib/events";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

const PER_RUN = 200; // the free email plan has a daily limit

/** Emails everyone waiting for a sign-up that has now opened. Anything unsent is tried next time. */
export async function sendSignupAlerts() {
  if (!isEmailConfigured()) return 0;
  const events = new Map<string, Awaited<ReturnType<typeof getEvent>>>();
  let sent = 0;
  for (const w of await listWatchers()) {
    if (sent >= PER_RUN) break;
    if (!events.has(w.eventId)) events.set(w.eventId, await getEvent(w.eventId));
    const e = events.get(w.eventId);
    const over = !e || e.status === "cancelled" || eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) < new Date();
    if (over) {
      await removeWatcher(w.id);
      continue;
    }
    if (e.status !== "published" || (e.signupOpensAt && e.signupOpensAt > new Date())) continue;
    const user = await getUser(w.userId);
    if (user?.status === "active") {
      const text = [
        `Hi ${user.name},`,
        "Sign-up is open, as you asked us to tell you.",
        `${e.title}\n${formatDateTime(e.startsAt.toISOString())}${e.venue ? ` · ${e.venue}` : ""}`,
        siteUrl && `${siteUrl}/events/${e.slug}`,
        site.chapter,
      ];
      if (!(await sendEmail({ email: user.email, name: user.name }, `Sign-up is open: ${e.title}`, text.filter(Boolean).join("\n\n"), site.chapter))) continue;
      sent += 1;
    }
    await removeWatcher(w.id);
  }
  return sent;
}
