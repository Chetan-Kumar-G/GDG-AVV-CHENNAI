import "server-only";
import { listTargets, removeSub, setPending, type Notice } from "@/lib/db/push";
import { siteUrl } from "@/lib/links";
import { allowedEndpoint, authorizationFor, vapidKeys } from "@/lib/push-core";
import { site } from "@/lib/site";

let cached: ReturnType<typeof vapidKeys> | undefined;
const keys = () => (cached ??= vapidKeys(process.env.SESSION_SECRET!));

export const isPushConfigured = () => Boolean(process.env.SESSION_SECRET);
export const pushPublicKey = () => (isPushConfigured() ? keys().publicKey : "");

async function ping(endpoint: string) {
  if (!allowedEndpoint(endpoint)) return 0;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: authorizationFor(endpoint, keys(), siteUrl || site.chapterUrl), TTL: "86400", "Content-Length": "0" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return res?.status ?? 0;
}

/** Notifies everyone following an event, or everyone who asked for club news. Returns how many. */
export async function notifyBrowsers(eventId: string | null, notice: Notice, followersOnly = false) {
  if (!isPushConfigured()) return 0;
  const targets = await listTargets(eventId, followersOnly);
  let sent = 0;
  for (let i = 0; i < targets.length; i += 20) {
    await Promise.all(
      targets.slice(i, i + 20).map(async (t) => {
        await setPending(t.id, notice).catch(() => {});
        const status = await ping(t.endpoint);
        if (status === 404 || status === 410) await removeSub(t.endpoint); // unsubscribed in the browser
        else if (status >= 200 && status < 300) sent += 1;
      })
    );
  }
  return sent;
}
