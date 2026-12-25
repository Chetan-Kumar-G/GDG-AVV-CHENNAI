"use server";

import { reportError } from "@/lib/alerts";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { couponPercent } from "@/lib/db/content";
import { cleanCode } from "@/lib/pricing";
import { getUser } from "@/lib/db/users";
import { isId } from "@/lib/db/ids";
import * as swag from "@/lib/db/swag";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { createOrder, razorpayKeys, validPaymentSignature } from "@/lib/razorpay";
import { site } from "@/lib/site";
import { MAX_PER_ORDER, parseOptions } from "@/lib/swag";
import { mailOrder } from "@/lib/swag-mail";
import type { Checkout } from "./payments";
import { featureOn } from "@/lib/features-cache";
import { eventEnd } from "@/lib/events";
import { getEventById } from "@/lib/events-data";

export async function startSwagPayment(productId: string, fields: Record<string, string>): Promise<{ error: string } | { checkout: Checkout }> {
  const me = await requireUser();
  if (!(await featureOn("store"))) return { error: "The store is closed." };
  const keys = razorpayKeys();
  if (!keys) return { error: "Online payment isn't set up yet." };
  if (!isId(productId)) return { error: "Unknown item." };
  const option = String(fields?.option ?? "");
  const qty = Number(fields?.qty ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_PER_ORDER) return { error: `Choose between 1 and ${MAX_PER_ORDER}.` };
  try {
    if (!(await rateLimit("pay", me.id, 10, 10 * 60))) return { error: "Slow down a little, and try again in a few minutes." };
    const code = cleanCode(fields?.coupon);
    const off = code ? await couponPercent(code) : 0;
    if (off === null) return { error: "That coupon code isn't valid." };
    const held = await swag.reserve(productId, me.id, option, qty, { role: me.role, percentOff: off });
    if (held === "closed") return { error: "That item isn't on sale." };
    if (held === "sold-out") return { error: "Sorry, there aren't that many left." };

    return await openCheckout(held, me, keys.id);
  } catch (err) {
    return { error: dbErrorState(err).error! };
  }
}

export async function startSnackPayment(eventId: string, fields: Record<string, string>): Promise<{ error: string } | { checkout: Checkout }> {
  const me = await requireUser();
  const keys = razorpayKeys();
  if (!keys) return { error: "Online payment isn't set up yet." };
  if (!isId(eventId)) return { error: "Unknown event." };
  const qty = Number(fields?.qty ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_PER_ORDER) return { error: `Choose between 1 and ${MAX_PER_ORDER}.` };
  try {
    if (!(await rateLimit("pay", me.id, 10, 10 * 60))) return { error: "Slow down a little, and try again in a few minutes." };
    const event = await getEventById(eventId);
    if (!event || eventEnd(event) < new Date()) return { error: "Snack sales for this event are over." };
    const held = await swag.reserveSnack(eventId, me.id, String(fields?.item ?? ""), qty);
    if (held === "closed") return { error: "That snack isn't on sale." };
    if (held === "sold-out") return { error: "Sorry, there aren't that many left." };
    return await openCheckout(held, me, keys.id);
  } catch (err) {
    return { error: dbErrorState(err).error! };
  }
}

/** Opens the Razorpay order for something already set aside. */
async function openCheckout(
  held: { id: string; amount: number; name: string },
  me: { id: string; name: string; email: string },
  key: string,
): Promise<{ error: string } | { checkout: Checkout }> {
  let orderId: string;
  try {
    orderId = await createOrder(held.amount, held.id, { swagOrderId: held.id, userId: me.id });
  } catch (err) {
    console.error("[razorpay]", err);
    await reportError("payments", err);
    await swag.dropReservation(held.id);
    return { error: "Couldn't reach the payment service. You haven't been charged. Please try again." };
  }
  await swag.attachRazorpayOrder(held.id, orderId);
  return {
    checkout: {
      key, order_id: orderId, amount: held.amount, currency: "INR", name: site.chapter, description: held.name,
      prefill: { name: me.name, email: me.email },
    },
  };
}

export async function confirmSwagPayment(orderId: string, paymentId: string, signature: string): Promise<FormState> {
  const me = await requireUser();
  const keys = razorpayKeys();
  if (!keys || ![orderId, paymentId, signature].every((v) => typeof v === "string" && /^[\w]{8,100}$/.test(v))) {
    return { error: "That payment couldn't be checked." };
  }
  try {
    const order = await swag.findByRazorpayOrder(orderId);
    if (!order || order.userId !== me.id || !validPaymentSignature(orderId, paymentId, signature, keys.secret)) {
      return { error: "That payment couldn't be checked. If money left your account, contact the organisers." };
    }
    await swag.markPaid(order.id, paymentId);
    after(() => mailOrder(order));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Payment received. Your pickup code is below." };
}

/* ---------- admins ---------- */

const productSchema = z.object({
  name: z.string().trim().min(2, "Too short").max(80),
  description: z.string().trim().max(500),
  imageUrl: optionalUrl,
  price: z.coerce.number("Enter a price").int("Whole rupees").min(1, "At least ₹1").max(50000),
  memberPrice: z.string().trim().regex(/^\d{0,5}$/, "Whole rupees, or leave empty").transform((v) => Number(v || 0)),
  sizes: z.string().trim().max(300),
  stock: z.string().trim().regex(/^\d{0,5}$/, "Enter a number, or leave empty"),
  active: z.string().optional(),
});

export async function saveProduct(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (id && !isId(id)) return { error: "Unknown item." };
  const parsed = productSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { sizes, stock, active, ...rest } = parsed.data;
  const options = parseOptions(sizes);
  if (options === "bad") return { error: "Please fix the highlighted fields.", fieldErrors: { sizes: "Write them like S:10, M:10, L:5" } };
  try {
    await swag.saveProduct(id, { ...rest, active: active === "on", options: options ?? [{ label: "", stock: stock ? Number(stock) : null }] });
    await logAction(me, `${id ? "Edited" : "Added"} store item ${rest.name} (₹${rest.price})`);
  } catch (err) {
    return dbErrorState(err);
  }
  if (!id) redirect("/admin/store?added=1");
  refresh();
  return { ok: "Saved." };
}

export async function collectOrder(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown order." };
  try {
    if (!(await swag.markCollected(id))) return { error: "That order isn't waiting for pickup." };
    await logAction(me, `Marked order ${id} as collected`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Marked as collected." };
}

/** The scanner's version: says what to hand over. */
export async function handOverOrder(id: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown order." };
  try {
    const order = await swag.getOrder(id);
    if (!order) return { error: "No such order." };
    const who = (await getUser(order.userId))?.name ?? "Deleted account";
    const item = `${order.qty} × ${order.productName}${order.option ? ` (${order.option})` : ""}`;
    if (!(await swag.markCollected(id))) return { error: `${who}: ${item} is ${order.status === "collected" ? "already collected" : "not paid for"}.` };
    await logAction(me, `Handed ${item} to ${who}`);
    return { ok: `Give ${who}: ${item}` };
  } catch (err) {
    return dbErrorState(err);
  }
}
