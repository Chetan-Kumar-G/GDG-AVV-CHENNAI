import "server-only";
import { claimOrderMail, type SwagOrderRecord } from "@/lib/db/swag";
import { getUser } from "@/lib/db/users";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";

/** The receipt with the pickup code. A failed email never breaks a payment. */
export async function mailOrder(order: SwagOrderRecord) {
  if (!isEmailConfigured()) return;
  try {
    const user = await getUser(order.userId);
    if (!user || !(await claimOrderMail(order.id))) return;
    const item = `${order.qty} × ${order.productName}${order.option ? ` (${order.option})` : ""}, ₹${order.amount / 100}`;
    const text = [`Hi ${user.name},`, "Thanks for your order.", item, `Pickup code: ${order.pickupCode}. Show it when you collect on campus.`, siteUrl && !order.productId.startsWith("snack:") && `${siteUrl}/store`, site.chapter]
      .filter(Boolean)
      .join("\n\n");
    await sendEmail({ email: user.email, name: user.name }, `Your order: ${order.productName}`, text, site.chapter);
  } catch (err) {
    console.error("[email]", err);
  }
}
