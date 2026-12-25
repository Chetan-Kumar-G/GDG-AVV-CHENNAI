// Moving snacks between the club's shelf and one event's menu. Pure, so it can be tested.
import { parseMenu, type Snack } from "./snacks.ts";

export const formatMenu = (menu: Snack[]) => menu.map((s) => `${s.name}:${s.price}${s.stock === null ? "" : `:${s.stock}`}`).join(", ");

/** A name the menu text can hold. */
export const validSnackName = (name: string) => {
  const read = parseMenu(`${name}:1`);
  return read !== "bad" && read.length === 1 && read[0].name === name;
};

/** Puts `n` more on an event's menu. `sold` covers an item that had no limit before. */
export function addToMenu(menu: Snack[], name: string, price: number, n: number, sold: number): Snack[] {
  const have = menu.find((s) => s.name === name);
  if (!have) return [...menu, { name, price, stock: n }];
  return menu.map((s) => (s === have ? { name, price, stock: (s.stock ?? sold) + n } : s));
}

/** Takes unsold ones off the menu. Null when there aren't that many spare. */
export function takeFromMenu(menu: Snack[], name: string, n: number, sold: number): Snack[] | null {
  const have = menu.find((s) => s.name === name);
  if (!have || have.stock === null || have.stock - n < sold) return null;
  return menu.map((s) => (s === have ? { ...s, stock: s.stock! - n } : s));
}
