// The snack menu an event's creator types in. Pure, so it can be tested.

export type Snack = { name: string; price: number; stock: number | null }; // rupees; null = no limit

/** "Samosa:20:50, Tea:10" (name:price, then how many there are, if limited) → the menu. Empty text → an empty menu. */
export function parseMenu(text: string): Snack[] | "bad" {
  const menu: Snack[] = [];
  for (const part of text.split(/[,\n]/).map((p) => p.trim()).filter(Boolean)) {
    const found = part.match(/^([^:]{1,30}?)\s*:\s*₹?\s*(\d{1,4})(?:\s*:\s*(\d{1,4}))?$/);
    const price = Number(found?.[2]);
    if (!found || price < 1 || menu.some((s) => s.name === found[1])) return "bad";
    menu.push({ name: found[1], price, stock: found[3] === undefined ? null : Number(found[3]) });
  }
  return menu.length > 12 ? "bad" : menu;
}

/** Snack orders sit with the store's orders, so payment, receipts and pickup work the same way. */
export const snackProductId = (eventId: string) => `snack:${eventId}`;
