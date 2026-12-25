// The club's snack shelf, and how much of it each event has drawn.
import { parseMenu, snackProductId, type Snack } from "../snacks.ts";
import { addToMenu, formatMenu, takeFromMenu } from "../snacks-stock.ts";
import { remaining } from "../swag.ts";
import { db, fromDocs } from "./firestore.ts";

export type Stock = { id: string; name: string; price: number; qty: number };

const shelf = () => db().collection("snackStock");
const events = () => db().collection("events");
// The name is the id, so there can't be two of one snack.
const ref = (name: string) => shelf().doc(encodeURIComponent(name.toLowerCase()));

export const listStock = async () => fromDocs<Stock>((await shelf().get()).docs).sort((a, b) => a.name.localeCompare(b.name));
export const saveStock = async (name: string, price: number, qty: number) => void (await ref(name).set({ name, price, qty }));
export const removeStock = async (name: string) => void (await ref(name).delete());

/** How many of each snack an event has sold or is holding for someone paying. */
export async function soldCounts(eventId: string, menu: Snack[], tx?: FirebaseFirestore.Transaction) {
  const query = db().collection("swagOrders").where("productId", "==", snackProductId(eventId));
  const orders = (await (tx ? tx.get(query) : query.get())).docs.map((d) => ({
    option: d.data().snack as string, qty: d.data().qty as number, status: d.data().status as string, holdUntil: d.data().holdUntil.toDate() as Date,
  }));
  // A limit this high can't run out, so what's missing from it is what was taken.
  const many = 1_000_000;
  return new Map(menu.map((s) => [s.name, many - remaining({ label: s.name, stock: many }, orders)!]));
}

/** `n` above zero draws from the shelf; below zero returns unsold ones to it. */
export async function moveStock(eventId: string, name: string, n: number) {
  return db().runTransaction(async (tx) => {
    const [event, item] = [(await tx.get(events().doc(eventId))).data(), (await tx.get(ref(name))).data() as Stock | undefined];
    if (!event || !item) return "gone" as const;
    const read = parseMenu(event.snackMenu ?? "");
    const menu = read === "bad" ? [] : read;
    const sold = (await soldCounts(eventId, [{ name: item.name, price: item.price, stock: null }], tx)).get(item.name)!;
    if (n > item.qty) return "short" as const;
    const next = n > 0 ? addToMenu(menu, item.name, item.price, n, sold) : takeFromMenu(menu, item.name, -n, sold);
    if (!next) return "sold" as const;
    const text = formatMenu(next);
    if (parseMenu(text) === "bad" || text.length > 500) return "full" as const;
    tx.update(events().doc(eventId), { snackMenu: text });
    tx.update(ref(name), { qty: item.qty - n });
    return "moved" as const;
  });
}

/** For snacks that aren't on the shelf: sets how many there are and what they cost. */
export async function setMenuItem(eventId: string, name: string, price: number, stock: number | null) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(events().doc(eventId))).data();
    const read = parseMenu(event?.snackMenu ?? "");
    if (!event || read === "bad" || !read.some((s) => s.name === name)) return false;
    tx.update(events().doc(eventId), { snackMenu: formatMenu(read.map((s) => (s.name === name ? { name, price, stock } : s))) });
    return true;
  });
}
