"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { isId } from "@/lib/db/ids";
import * as swag from "@/lib/db/swag";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { createOrder, razorpayKeys, validPaymentSignature } from "@/lib/razorpay";
import { site } from "@/lib/site";
import { MAX_PER_ORDER, parseOptions } from "@/lib/swag";
import { mailOrder } from "@/lib/swag-mail";
import type { Checkout } from "./payments";

export async function startSwagPayment(productId: string, fields: Record<string, string>): Promise<{ error: string } | { checkout: Checkout }> {
  const me = await requireUser();
  const keys = razorpayKeys();
  if (!keys) return { error: "Online payment isn't set up yet." };
  if (!isId(productId)) return { error: "Unknown item." };
  const option = String(fields?.option ?? "");
  const qty = Number(fields?.qty ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_PER_ORDER) return { error: `Choose between 1 and ${MAX_PER_ORDER}.` };
  try {
    if (!(await rateLimit("pay", me.id, 10, 10 * 60))) return { error: "Slow down a little, and try again in a few minutes." };
    const held = await swag.reserve(productId, me.id, option, qty);
    if (held === "closed") return { error: "That item isn't on sale." };
    if (held === "sold-out") return { error: "Sorry, there aren't that many left." };

    let orderId: string;
    try {
      orderId = await createOrder(held.amount, held.id, { swagOrderId: held.id, userId: me.id });
    } catch (err) {
      console.error("[razorpay]", err);
      await swag.dropReservation(held.id);
      return { error: "Couldn't reach the payment service. You haven't been charged. Please try again." };
    }
    await swag.attachRazorpayOrder(held.id, orderId);
    return {
      checkout: {
        key: keys.id, order_id: orderId, amount: held.amount, currency: "INR", name: site.chapter, description: held.name,
        prefill: { name: me.name, email: me.email },
      },
    };
  } catch (err) {
    return { error: dbErrorState(err).error! };
  }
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
  sizes: z.string().trim().max(300),
  stock: z.string().trim().regex(/^\d{0,5}$/, "Enter a number, or leave empty"),
  active: z.string().optional(),
});

export async function saveProduct(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  if (id && !isId(id)) return { error: "Unknown item." };
  const parsed = productSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { sizes, stock, active, ...rest } = parsed.data;
  const options = parseOptions(sizes);
  if (options === "bad") return { error: "Please fix the highlighted fields.", fieldErrors: { sizes: "Write them like S:10, M:10, L:5" } };
  try {
    await swag.saveProduct(id, { ...rest, active: active === "on", options: options ?? [{ label: "", stock: stock ? Number(stock) : null }] });
  } catch (err) {
    return dbErrorState(err);
  }
  if (!id) redirect("/admin/store?added=1");
  refresh();
  return { ok: "Saved." };
}

export async function collectOrder(id: string): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: "Unknown order." };
  try {
    if (!(await swag.markCollected(id))) return { error: "That order isn't waiting for pickup." };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Marked as collected." };
}
