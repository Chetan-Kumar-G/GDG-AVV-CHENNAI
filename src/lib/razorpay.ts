// Razorpay over its REST API, no SDK. No Next-only imports, so it can be tested.
import { createHmac, timingSafeEqual } from "node:crypto";

export const razorpayKeys = () => {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? { id, secret } : null;
};

/** Creates an order. `amount` is in paise. The secret key never leaves the server. */
export async function createOrder(amount: number, receipt: string, notes: Record<string, string>) {
  const keys = razorpayKeys();
  if (!keys) throw new Error("Razorpay is not set up");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keys.id}:${keys.secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount, currency: "INR", receipt: receipt.slice(0, 40), notes }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401) throw new Error("Razorpay refused the API keys: check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET");
  if (!res.ok) throw new Error(`Razorpay said ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { id: string }).id;
}

function matches(message: string, signature: string, secret: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(message).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Proves the checkout's "paid" reply really came from Razorpay. Pass the order id we stored. */
export const validPaymentSignature = (orderId: string, paymentId: string, signature: string, secret: string) =>
  matches(`${orderId}|${paymentId}`, signature, secret);

/** Webhooks are signed over the exact bytes received. */
export const validWebhookSignature = (rawBody: string, signature: string, secret: string) => matches(rawBody, signature, secret);

export type WebhookNews =
  | { type: "paid"; orderId: string; paymentId: string; amount: number }
  | { type: "refunded"; paymentId: string }
  | null;

/** The two things we care about: money arrived, or all of it went back. */
export function readWebhook(body: unknown): WebhookNews {
  const b = body as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; amount_refunded?: number } } };
  } | null;
  const p = b?.payload?.payment?.entity;
  if (!p?.id || typeof p.amount !== "number") return null;
  if ((b!.event === "payment.captured" || b!.event === "order.paid") && p.order_id) {
    return { type: "paid", orderId: p.order_id, paymentId: p.id, amount: p.amount };
  }
  // A part refund leaves them with their seat.
  if (b!.event === "refund.processed" && (p.amount_refunded ?? 0) >= p.amount) return { type: "refunded", paymentId: p.id };
  return null;
}
