// The swag store's rules: sizes, stock and totals. Pure, so they can be tested.

export const MAX_PER_ORDER = 5;

/** A choice such as a size. `stock` null = no limit. A product without sizes has one, unnamed. */
export type Option = { label: string; stock: number | null };
export type OrderLike = { option: string; qty: number; status: string; holdUntil: Date };

/** "S:10, M:5, L" → sizes with their stock. Empty text → null (the product has no sizes). */
export function parseOptions(text: string): Option[] | null | "bad" {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const out: Option[] = [];
  for (const part of parts) {
    const found = part.match(/^([^:]{1,20}?)\s*(?::\s*(\d{1,5}))?$/);
    if (!found || out.some((o) => o.label === found[1])) return "bad";
    out.push({ label: found[1], stock: found[2] === undefined ? null : Number(found[2]) });
  }
  return out.length > 12 ? "bad" : out;
}

export const formatOptions = (options: Option[]) =>
  options.filter((o) => o.label).map((o) => (o.stock === null ? o.label : `${o.label}:${o.stock}`)).join(", ");

/**
 * How many are left. Sold ones count, and so do unpaid orders still inside their hold, so two
 * people can't both buy the last one. Refunded and lapsed orders don't.
 */
export function remaining(option: Option, orders: OrderLike[], now = Date.now()) {
  if (option.stock === null) return null;
  const taken = orders
    .filter((o) => o.option === option.label && (o.status === "paid" || o.status === "collected" || (o.status === "created" && o.holdUntil.getTime() > now)))
    .reduce((n, o) => n + o.qty, 0);
  return Math.max(0, option.stock - taken);
}
