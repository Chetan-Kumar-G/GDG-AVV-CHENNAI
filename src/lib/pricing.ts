// What someone actually pays. Pure, so it can be tested. Always run on the server.

/** Rupees. Members get the member price if there is a lower one; a coupon then comes off that. */
export function priceFor(item: { price?: number; memberPrice?: number }, role: string, percentOff = 0) {
  const full = item.price ?? 0;
  if (full <= 0) return 0;
  const member = role === "member" || role === "admin";
  const base = member && item.memberPrice && item.memberPrice < full ? item.memberPrice : full;
  // Razorpay can't charge less than ₹1.
  return Math.max(1, Math.round((base * (100 - Math.min(90, Math.max(0, percentOff)))) / 100));
}

export const cleanCode = (code: unknown) => String(code ?? "").trim().toUpperCase();
