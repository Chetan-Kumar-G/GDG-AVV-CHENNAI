import { after } from "next/server";
import { confirmPaid, getPayment, markRefunded } from "@/lib/db/payments";
import { mailTicket } from "@/lib/ticket-mail";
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
  } else if (news?.type === "refunded") {
    await markRefunded(news.paymentId);
  }
  return new Response(null, { status: 200 });
}
