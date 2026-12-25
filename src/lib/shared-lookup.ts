/**
 * Shares one lookup between everyone who asks within `ttl` milliseconds, per server instance.
 * For data many people poll, so the database is read once rather than once per person.
 */
export function sharedLookup<T>(load: (key: string) => Promise<T>, ttl: number, max = 500) {
  const held = new Map<string, { at: number; value: Promise<T> }>();
  const get = (key: string, now = Date.now()) => {
    const hit = held.get(key);
    if (hit && now - hit.at < ttl) return hit.value;
    if (held.size >= max) held.clear(); // made-up ids must not grow this forever
    const value = load(key);
    held.set(key, { at: now, value });
    value.catch(() => held.delete(key)); // a failure is not worth sharing
    return value;
  };
  /** After a change, so this server reads it afresh. */
  return Object.assign(get, { forget: (key: string) => void held.delete(key) });
}
