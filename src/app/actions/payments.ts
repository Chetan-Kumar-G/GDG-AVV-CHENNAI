"use server";

import { reportError } from "@/lib/alerts";
import { refresh } from "next/cache";
import { after } from "next/server";
import { requireUser } from "@/lib/auth/dal";
import { confirmPaid, getPayment, saveOrder } from "@/lib/db/payments";
import { isId } from "@/lib/db/ids";
import { cancelRsvp, getRsvp, holdSeat, setNoPhotos } from "@/lib/db/rsvps";
import { parseSignup } from "@/lib/registration";
import { couponPercent } from "@/lib/db/content";
import { cleanCode, priceFor } from "@/lib/pricing";
import { isPremium } from "@/lib/venues";
import { mailTicket } from "@/lib/ticket-mail";
import { getEventById } from "@/lib/events-data";
import { eventEnd } from "@/lib/events";
import { dbErrorState, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { createOrder, razorpayKeys, validPaymentSignature } from "@/lib/razorpay";
import { site } from "@/lib/site";

export type Checkout = { key: string; order_id: string; amount: number; currency: "INR"; name: string; description: string; prefill: { name: string; email: string } };

/** Holds a seat and opens an order. The price always comes from the database, never the browser. */
export async function startPayment(eventId: string, fields: Record<string, string> = {}): Promise<{ error: string } | { checkout: Checkout }> {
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
    const given = Object.fromEntries(Object.entries(Object(fields)).filter((e): e is [string, string] => typeof e[1] === "string"));
    const before = await getRsvp(eventId, me.id);
    const code = cleanCode(given.coupon);
    const off = code ? await couponPercent(code) : 0;
    if (off === null) return { error: "That coupon code isn't valid." };
    const form = parseSignup(given, event, Boolean(before?.teamId) && !given.teamMode);
    if ("error" in form) return { error: form.error };
    const seat = await holdSeat(eventId, me.id, form.signup, given.seat);
    if (seat === "no-seat") return { error: "Pick a seat." };
    if (seat === "seat-taken") return { error: "Someone just took that seat. Pick another." };
    if (seat === "no-team") return { error: "Create a team or enter a team code." };
    if (seat === "bad-team") return { error: "No team has that code for this event." };
    if (seat === "team-full") return { error: "That team is already full." };
    if (seat === "full") return { error: "Sorry, it just sold out." };
    if (seat === "have") return { error: "You already have a place." };
    if (seat === "closed") return { error: "Sign-up isn't open for this event." };

    const noPhotos = given.noPhotos === "on";
    await setNoPhotos(eventId, me.id, noPhotos);

    // The price and the seat saved with the order come from the same read, so they always match.
    const held = await getRsvp(eventId, me.id);
    const front = isPremium(held?.seat ?? "", event.premiumRows);
    const amount = (priceFor(event, me.role, off) + (front ? event.premiumExtra : 0)) * 100;
    let orderId: string;
    try {
      orderId = await createOrder(amount, `${Date.now().toString(36)}-${me.id}`, { eventId, userId: me.id });
    } catch (err) {
      console.error("[razorpay]", err);
      await reportError("payments", err);
      await cancelRsvp(eventId, me.id); // give the held seat back
      return { error: "Couldn't reach the payment service. You haven't been charged. Please try again." };
    }
    const signup = { answers: held?.answers ?? [], noPhotos, ...(held?.seat ? { seat: held.seat, premium: front } : {}), ...(held?.teamId ? { teamId: held.teamId, teamName: held.teamName } : {}) };
    await saveOrder(orderId, { eventId, userId: me.id, amount, signup });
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
    after(() => mailTicket(payment.eventId, me.id));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Payment received. You're in." };
}
