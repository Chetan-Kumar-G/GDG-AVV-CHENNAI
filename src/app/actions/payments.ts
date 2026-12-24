"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { confirmPaid, getPayment, saveOrder } from "@/lib/db/payments";
import { isId } from "@/lib/db/ids";
import { cancelRsvp, holdSeat } from "@/lib/db/rsvps";
import { getEventById } from "@/lib/events-data";
import { eventEnd } from "@/lib/events";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { createOrder, razorpayKeys, validPaymentSignature } from "@/lib/razorpay";
import { site } from "@/lib/site";

type Checkout = { key: string; order_id: string; amount: number; currency: "INR"; name: string; description: string; prefill: { name: string; email: string } };

/** Holds a seat and opens an order. The price always comes from the database, never the browser. */
export async function startPayment(eventId: string): Promise<{ error: string } | { checkout: Checkout }> {
  const me = await requireUser();
  const keys = razorpayKeys();
  if (!keys) return { error: "Online payment isn't set up yet." };
  if (!isId(eventId)) return { error: "Unknown event." };
  try {
    if (!(await rateLimit("pay", me.id, 10, 10 * 60))) return { error: "Slow down a little, and try again in a few minutes." };
    const event = await getEventById(eventId);
    if (!event || event.status !== "published" || !event.price || event.registrationUrl || eventEnd(event) < new Date()) {
      return { error: "Sign-up isn't open for this event." };
    }
    const seat = await holdSeat(eventId, me.id);
    if (seat === "full") return { error: "Sorry, it just sold out." };
    if (seat === "have") return { error: "You already have a place." };
    if (seat === "closed") return { error: "Sign-up isn't open for this event." };

    const amount = event.price * 100;
    let orderId: string;
    try {
      orderId = await createOrder(amount, `${Date.now().toString(36)}-${me.id}`, { eventId, userId: me.id });
    } catch (err) {
      console.error("[razorpay]", err);
      await cancelRsvp(eventId, me.id); // give the held seat back
      return { error: "Couldn't reach the payment service. You haven't been charged. Please try again." };
    }
    await saveOrder(orderId, { eventId, userId: me.id, amount });
    return {
      checkout: {
        key: keys.id, order_id: orderId, amount, currency: "INR", name: site.chapter, description: event.title,
        prefill: { name: me.name, email: me.email },
      },
    };
  } catch (err) {
    return { error: dbErrorState(err).error! };
  }
}

export async function confirmPayment(orderId: string, paymentId: string, signature: string): Promise<FormState> {
  const me = await requireUser();
  const keys = razorpayKeys();
  if (!keys || ![orderId, paymentId, signature].every((v) => typeof v === "string" && /^[\w]{8,100}$/.test(v))) {
    return { error: "That payment couldn't be checked." };
  }
  try {
    const payment = await getPayment(orderId);
    if (!payment || payment.userId !== me.id || !validPaymentSignature(payment.id, paymentId, signature, keys.secret)) {
      return { error: "That payment couldn't be checked. If money left your account, contact the organisers." };
    }
    await confirmPaid(payment.id, paymentId);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Payment received. You're in." };
}
