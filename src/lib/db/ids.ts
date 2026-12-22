// Server actions can be called directly with any value, not only through our forms.
// Accept only a Firestore-generated id, so nothing else (like a path with "/") reaches a query.
export function isId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9]{20}$/.test(v);
}
