// Which address to rate limit on. Visitors can send any x-forwarded-for they like, so only trust
// what our own hosting wrote: Vercel overwrites x-real-ip; other proxies append to the END of the list.
export function pickClientIp(get: (name: string) => string | null, onVercel: boolean) {
  if (onVercel) return get("x-real-ip")?.trim() || "unknown";
  const hops = get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  return hops.at(-1) || get("x-real-ip")?.trim() || "unknown";
}
