// One record per Razorpay order. Kept even if the event or account is deleted, as money records.
import { db, fromDoc, fromDocs } from "./firestore.ts";
import { cancelRsvp, grantPaidSeat, type RsvpRecord } from "./rsvps.ts";

export type PaymentRecord = {
  id: string; // the Razorpay order id
  eventId: string;
  userId: string;
  amount: number; // paise
  status: "created" | "paid" | "refunded";
  paymentId: string | null;
  createdAt: Date;
  paidAt: Date | null;
  signup?: Pick<RsvpRecord, "answers" | "teamId" | "teamName">;
};

const payments = () => db().collection("payments");

export const saveOrder = async (orderId: string, data: Pick<PaymentRecord, "eventId" | "userId" | "amount" | "signup">) => {
  await payments().doc(orderId).create({ ...data, status: "created", paymentId: null, createdAt: new Date(), paidAt: null });
};
export const getPayment = async (orderId: string) => fromDoc<PaymentRecord>(await payments().doc(orderId).get());
export const listEventPayments = async (eventId: string) =>
  fromDocs<PaymentRecord>((await payments().where("eventId", "==", eventId).get()).docs);

export const listUserPayments = async (userId: string) => fromDocs<PaymentRecord>((await payments().where("userId", "==", userId).get()).docs);
export const listAllPayments = async () => fromDocs<PaymentRecord>((await payments().get()).docs);

/** True once money has been taken for this event, so it can't just be deleted. */
export const hasPayments = async (eventId: string) => (await listEventPayments(eventId)).some((p) => p.status === "paid");

/** Records the money and confirms the seat. Safe to call twice (checkout reply and webhook both do). */
export async function confirmPaid(orderId: string, paymentId: string) {
  const payment = await getPayment(orderId);
  if (!payment) return false;
  return grantPaidSeat(payment.eventId, payment.userId, payments().doc(orderId), paymentId);
}

/** After a full refund made in the Razorpay dashboard: the seat is given up. */
export async function markRefunded(paymentId: string) {
  const found = (await payments().where("paymentId", "==", paymentId).limit(1).get()).docs[0];
  if (!found) return false;
  const payment = fromDoc<PaymentRecord>(found)!;
  await found.ref.update({ status: "refunded" });
  // Someone who paid twice and got one refunded keeps their seat.
  const stillPaid = (await listEventPayments(payment.eventId)).some((p) => p.userId === payment.userId && p.status === "paid");
  if (!stillPaid) await cancelRsvp(payment.eventId, payment.userId, { force: true });
  return true;
}
