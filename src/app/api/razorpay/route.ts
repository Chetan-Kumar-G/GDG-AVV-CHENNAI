import { after } from "next/server";
import { confirmPaid, getPayment, markRefunded } from "@/lib/db/payments";
import { mailTicket } from "@/lib/ticket-mail";
import { findByRazorpayOrder, markPaid, refundOrder } from "@/lib/db/swag";
import { mailOrder } from "@/lib/swag-mail";
import { readWebhook, validWebhookSignature } from "@/lib/razorpay";

// Razorpay calls this when money moves, even if the person closed the page. Repeats are harmless.
// A database error returns 500, so Razorpay tries again.
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 404 });
  const raw = await req.text();
  if (!validWebhookSignature(raw, req.headers.get("x-razorpay-signature") ?? "", secret)) return new Response(null, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const news = readWebhook(body);
  if (news?.type === "paid") {
    const payment = await getPayment(news.orderId);
    if (payment && payment.amount === news.amount) {
      await confirmPaid(news.orderId, news.paymentId);
      after(() => mailTicket(payment.eventId, payment.userId));
    }
    const order = payment ? null : await findByRazorpayOrder(news.orderId);
    if (order && order.amount === news.amount) {
      await markPaid(order.id, news.paymentId);
      after(() => mailOrder(order));
    }
  } else if (news?.type === "refunded") {
    if (!(await markRefunded(news.paymentId))) await refundOrder(news.paymentId);
  }
  return new Response(null, { status: 200 });
}
