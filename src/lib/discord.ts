/** Posts to a Discord channel through its webhook. No mentions, so nothing can ping @everyone. */
export async function postDiscord(webhook: string | undefined, text: string) {
  if (!webhook) return;
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) console.error("[discord]", res?.status ?? "unreachable"); // the address is a secret
}
