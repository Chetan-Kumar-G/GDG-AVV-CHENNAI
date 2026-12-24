import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import QRCode from "qrcode";
import { confirmSwagPayment, startSwagPayment } from "@/app/actions/swag";
import PayButton from "@/components/portal/PayButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { listOrders, listProducts, listUserOrders } from "@/lib/db/swag";
import { razorpayKeys } from "@/lib/razorpay";
import { priceFor } from "@/lib/pricing";
import { site } from "@/lib/site";
import { MAX_PER_ORDER, remaining } from "@/lib/swag";

export const metadata = { title: `Store · ${site.chapter}` };

const select = "mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3 py-2 text-[15px]";

export default function StorePage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Store</h1>
        <p className="mt-2 text-sm text-ink/60">
          Club swag. Pay online and collect on campus. See the{" "}
          <Link href="/refunds" className="underline">
            refund policy
          </Link>
          .
        </p>
        <Suspense fallback={<p className="mt-10 text-sm text-ink/50">Loading the store…</p>}>
          <Content />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Content() {
  await connection();
  if (!isDbConfigured()) return <p className="mt-10 text-sm text-ink/50">The store isn&apos;t open yet.</p>;
  const user = await optionalUser();
  const [all, orders, mine] = await Promise.all([listProducts(), listOrders(), user ? listUserOrders(user.id) : []]);
  const products = all.filter((p) => p.active);
  const bought = mine.filter((o) => o.status !== "created").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <>
      {bought.length > 0 && (
        <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="text-lg font-semibold">Your orders</h2>
          <ul className="mt-3 divide-y divide-ink/5 text-sm">
            {bought.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  {o.qty} × {o.productName}
                  {o.option && ` (${o.option})`} · ₹{o.amount / 100}
                  <Link href={`/receipt/order/${o.id}`} className="ml-3 text-g-blue hover:underline">
                    Receipt
                  </Link>
                </span>
                {o.status === "paid" ? (
                  <span className="flex items-center gap-3">
                    <span>
                      Pickup code <span className="font-mono text-base font-semibold tracking-widest">{o.pickupCode}</span>
                    </span>
                    <PickupQr id={o.id} />
                  </span>
                ) : (
                  <span className="text-ink/50">{o.status === "collected" ? "Collected" : "Refunded"}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {products.length === 0 && <p className="mt-10 text-sm text-ink/50">Nothing on sale right now. Check back soon.</p>}
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const theirs = orders.filter((o) => o.productId === p.id);
          const options = p.options.map((o) => ({ ...o, left: remaining(o, theirs) }));
          const soldOut = options.every((o) => o.left === 0);
          const sized = options.some((o) => o.label);
          return (
            <li key={p.id} className="flex flex-col gap-3 rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
              {p.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL
                <img src={p.imageUrl} alt={p.name} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full rounded-2xl object-cover" />
              )}
              <div>
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <p className="text-xl font-semibold">₹{priceFor(p, user?.role ?? "guest")}</p>
                {p.memberPrice ? <p className="text-xs text-ink/60">{user && user.role !== "guest" ? `Member price. Others pay ₹${p.price}.` : `Members pay ₹${p.memberPrice}.`}</p> : null}
                {p.description && <p className="mt-1 whitespace-pre-line text-sm text-ink/70">{p.description}</p>}
              </div>
              <div className="mt-auto">
                {soldOut ? (
                  <p className="font-medium">Sold out.</p>
                ) : !user ? (
                  <Link href="/login" className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
                    Sign in to buy
                  </Link>
                ) : !razorpayKeys() ? (
                  <p className="text-sm text-ink/60">Online payment isn&apos;t open yet.</p>
                ) : (
                  <PayButton
                    start={startSwagPayment.bind(null, p.id)}
                    confirm={confirmSwagPayment}
                    label="Buy now"
                    cancelled="Payment cancelled. You haven't been charged."
                  >
                    <div className="flex gap-3">
                      {sized ? (
                        <label className="flex-1 text-sm font-medium text-ink/80">
                          Size
                          <select name="option" className={select}>
                            {options.map((o) => (
                              <option key={o.label} value={o.label} disabled={o.left === 0}>
                                {o.label}
                                {o.left === 0 ? " (sold out)" : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <input type="hidden" name="option" value="" />
                      )}
                      <label className="w-24 text-sm font-medium text-ink/80">
                        How many
                        <select name="qty" className={select}>
                          {Array.from({ length: MAX_PER_ORDER }, (_, i) => (
                            <option key={i + 1}>{i + 1}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <input name="coupon" placeholder="Coupon code (optional)" aria-label="Coupon code" maxLength={20} className={`${select} uppercase`} />
                  </PayButton>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

async function PickupQr({ id }: { id: string }) {
  const src = await QRCode.toDataURL(`swag:${id}`, { width: 240, margin: 2 });
  // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimise
  return <img src={src} alt="Pickup QR code" width={120} height={120} className="rounded-xl" />;
}
