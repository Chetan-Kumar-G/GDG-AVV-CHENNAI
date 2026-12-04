// Server actions can be called directly with any value, not only through our forms.
// Accept only a real 24-character hex id string, so nothing else (like {"$ne": null}) reaches a query.
export function isObjectId(v: unknown): v is string {
  return typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);
}
