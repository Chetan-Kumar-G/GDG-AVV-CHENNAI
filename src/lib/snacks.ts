// The snack menu an event's creator types in. Pure, so it can be tested.

export type Snack = { name: string; price: number }; // rupees

/** "Samosa:20, Tea:10" → the menu. Empty text → an empty menu. */
export function parseMenu(text: string): Snack[] | "bad" {
  const menu: Snack[] = [];
  for (const part of text.split(/[,\n]/).map((p) => p.trim()).filter(Boolean)) {
    const found = part.match(/^([^:]{1,30}?)\s*:\s*₹?\s*(\d{1,4})$/);
    const price = Number(found?.[2]);
    if (!found || price < 1 || menu.some((s) => s.name === found[1])) return "bad";
    menu.push({ name: found[1], price });
  }
  return menu.length > 12 ? "bad" : menu;
}

/** Snack orders sit with the store's orders, so payment, receipts and pickup work the same way. */
export const snackProductId = (eventId: string) => `snack:${eventId}`;
