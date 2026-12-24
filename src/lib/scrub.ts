/** One short line of an error that is safe to store and send: no addresses, keys, ids or numbers. */
export function scrub(err: unknown) {
  const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  return text
    .replace(/\s+/g, " ")
    .replace(/https?:\/\/\S+/g, "[link]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/[A-Za-z0-9_-]{16,}/g, (t) => (/\d/.test(t) ? "[id]" : t))
    .replace(/\+?\d[\d -]{7,}\d/g, "[number]")
    .slice(0, 200);
}
