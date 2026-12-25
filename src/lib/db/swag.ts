// Swag: what's for sale, and who has ordered. Orders are money records, so they are never deleted
// once a Razorpay order exists. Stock is counted from the orders, so there is no counter to drift.
import { randomInt } from "node:crypto";
import { priceFor } from "../pricing.ts";
import { remaining, type Option } from "../swag.ts";
import { parseMenu, snackProductId } from "../snacks.ts";
import { db, fromDoc, fromDocs } from "./firestore.ts";

export type ProductRecord = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number; // rupees
  memberPrice?: number; // rupees, for club members
  options: Option[];
  active: boolean; // shown in the store
  createdAt: Date;
};

export type SwagOrderRecord = {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  option: string;
  qty: number;
  amount: number; // paise
  status: "created" | "paid" | "collected" | "refunded";
  razorpayOrderId: string | null;
  paymentId: string | null;
  pickupCode: string;
  holdUntil: Date;
  createdAt: Date;
  paidAt: Date | null;
  mailed?: boolean;
  snack?: string; // which snack, for counting stock
  cash?: boolean; // sold over the counter, so there is no buyer account
};

export const HOLD_MINUTES = 15;

const products = () => db().collection("products");
const orders = () => db().collection("swagOrders");

// No 0/O or 1/I: these get read out at the pickup table.
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 6 }, () => CHARS[randomInt(CHARS.length)]).join("");

export const listProducts = async () =>
  fromDocs<ProductRecord>((await products().get()).docs).sort((a, b) => a.name.localeCompare(b.name));
export const getProduct = async (id: string) => fromDoc<ProductRecord>(await products().doc(id).get());

export async function saveProduct(id: string | null, data: Omit<ProductRecord, "id" | "createdAt">) {
  if (!id) return (await products().add({ ...data, createdAt: new Date() })).id;
  await products().doc(id).update(data);
  return id;
}

export const getOrder = async (id: string) => fromDoc<SwagOrderRecord>(await orders().doc(id).get());
export const listOrders = async () => fromDocs<SwagOrderRecord>((await orders().get()).docs);
export const listProductOrders = async (productId: string) => fromDocs<SwagOrderRecord>((await orders().where("productId", "==", productId).get()).docs);
export const listUserOrders = async (userId: string) => fromDocs<SwagOrderRecord>((await orders().where("userId", "==", userId).get()).docs);

const findOne = async (field: "razorpayOrderId" | "paymentId", value: string) =>
  fromDocs<SwagOrderRecord>((await orders().where(field, "==", value).limit(1).get()).docs)[0] ?? null;
export const findByRazorpayOrder = (id: string) => findOne("razorpayOrderId", id);

/** Sets stock aside for someone about to pay. The price comes from the database. */
export async function reserve(productId: string, userId: string, option: string, qty: number, buyer = { role: "guest", percentOff: 0 }) {
  return db().runTransaction(async (tx) => {
    const product = (await tx.get(products().doc(productId))).data() as ProductRecord | undefined;
    const chosen = product?.options.find((o) => o.label === option);
    if (!product?.active || !chosen) return "closed" as const;
    const all = await tx.get(orders().where("productId", "==", productId));
    const now = Date.now();
    // Trying again replaces their earlier unpaid attempt. It is kept, in case that one gets paid.
    const earlier = all.docs.filter((d) => d.data().userId === userId && d.data().status === "created");
    const others = all.docs
      .filter((d) => !earlier.includes(d))
      .map((d) => ({ ...(d.data() as SwagOrderRecord), holdUntil: d.data().holdUntil.toDate() as Date }));
    const left = remaining(chosen, others, now);
    if (left !== null && left < qty) return "sold-out" as const;

    const ref = orders().doc();
    const amount = priceFor(product, buyer.role, buyer.percentOff) * qty * 100;
    earlier.forEach((d) => tx.update(d.ref, { holdUntil: new Date(now) }));
    tx.create(ref, {
      productId, productName: product.name, userId, option, qty, amount, status: "created",
      razorpayOrderId: null, paymentId: null, pickupCode: newCode(),
      holdUntil: new Date(now + HOLD_MINUTES * 60_000), createdAt: new Date(now), paidAt: null,
    });
    return { id: ref.id, amount, name: product.name };
  });
}

/** The same kind of order for an event's snacks. Price and on/off come from the event itself. */
export async function reserveSnack(eventId: string, userId: string, item: string, qty: number) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(db().collection("events").doc(eventId))).data();
    const menu = event?.status === "published" && event.snacksOn ? parseMenu(event.snackMenu ?? "") : [];
    const snack = menu === "bad" ? undefined : menu.find((s) => s.name === item);
    if (!snack) return "closed" as const;
    const all = await tx.get(orders().where("productId", "==", snackProductId(eventId)));
    const now = Date.now();
    const earlier = all.docs.filter((d) => d.data().userId === userId && d.data().snack === item && d.data().status === "created");
    const others = all.docs
      .filter((d) => !earlier.includes(d))
      .map((d) => ({ option: d.data().snack as string, qty: d.data().qty as number, status: d.data().status as string, holdUntil: d.data().holdUntil.toDate() as Date }));
    const left = remaining({ label: item, stock: snack.stock }, others, now);
    if (left !== null && left < qty) return "sold-out" as const;
    const ref = orders().doc();
    const amount = snack.price * qty * 100;
    const name = `${snack.name} (${event!.title})`;
    earlier.forEach((d) => tx.update(d.ref, { holdUntil: new Date(now) }));
    tx.create(ref, {
      snack: snack.name,
      productId: snackProductId(eventId), productName: name, userId, option: "", qty, amount, status: "created",
      razorpayOrderId: null, paymentId: null, pickupCode: newCode(),
      holdUntil: new Date(now + HOLD_MINUTES * 60_000), createdAt: new Date(now), paidAt: null,
    });
    return { id: ref.id, amount, name };
  });
}

/** A walk-up sale: paid and handed over in one go. Returns the rupees to collect. */
export async function sellCash(eventId: string, sellerId: string, item: string, qty: number) {
  return db().runTransaction(async (tx) => {
    const event = (await tx.get(db().collection("events").doc(eventId))).data();
    const menu = event?.status === "published" ? parseMenu(event.snackMenu ?? "") : [];
    const snack = menu === "bad" ? undefined : menu.find((s) => s.name === item);
    if (!snack) return "closed" as const;
    const all = await tx.get(orders().where("productId", "==", snackProductId(eventId)));
    const others = all.docs.map((d) => ({ option: d.data().snack as string, qty: d.data().qty as number, status: d.data().status as string, holdUntil: d.data().holdUntil.toDate() as Date }));
    const left = remaining({ label: item, stock: snack.stock }, others);
    if (left !== null && left < qty) return "sold-out" as const;
    const now = new Date();
    tx.create(orders().doc(), {
      productId: snackProductId(eventId), productName: `${snack.name} (${event!.title})`, snack: snack.name, userId: "", soldBy: sellerId,
      option: "", qty, amount: snack.price * qty * 100, status: "collected", cash: true,
      razorpayOrderId: null, paymentId: null, pickupCode: newCode(), holdUntil: now, createdAt: now, paidAt: now,
    });
    return snack.price * qty;
  });
}

/** For a sale entered by mistake: it stops counting, and the snacks go back into stock. */
export async function undoCash(id: string, eventId: string) {
  return db().runTransaction(async (tx) => {
    const ref = orders().doc(id);
    const order = (await tx.get(ref)).data();
    if (!order?.cash || order.productId !== snackProductId(eventId) || order.status !== "collected") return false;
    tx.update(ref, { status: "refunded" });
    return true;
  });
}

export const attachRazorpayOrder = async (id: string, razorpayOrderId: string) => {
  await orders().doc(id).update({ razorpayOrderId });
};
/** Only for a reservation that never reached Razorpay. */
export const dropReservation = async (id: string) => {
  await orders().doc(id).delete();
};

/** Money arrived. Safe to call twice (the checkout reply and the webhook both do). */
export async function markPaid(id: string, paymentId: string) {
  await db().runTransaction(async (tx) => {
    const ref = orders().doc(id);
    if ((await tx.get(ref)).data()?.status === "created") tx.update(ref, { status: "paid", paymentId, paidAt: new Date() });
  });
}

/** After a full refund made in the Razorpay dashboard: the items go back into stock. */
export async function refundOrder(paymentId: string) {
  const order = await findOne("paymentId", paymentId);
  if (order) await orders().doc(order.id).update({ status: "refunded" });
  return Boolean(order);
}

/** Hands the items over, once. */
export async function markCollected(id: string) {
  return db().runTransaction(async (tx) => {
    const ref = orders().doc(id);
    if ((await tx.get(ref)).data()?.status !== "paid") return false;
    tx.update(ref, { status: "collected" });
    return true;
  });
}

/** True the first time only, so the receipt is emailed once. */
export async function claimOrderMail(id: string) {
  return db().runTransaction(async (tx) => {
    const ref = orders().doc(id);
    const order = (await tx.get(ref)).data();
    if (order?.status !== "paid" || order.mailed) return false;
    tx.update(ref, { mailed: true });
    return true;
  });
}
