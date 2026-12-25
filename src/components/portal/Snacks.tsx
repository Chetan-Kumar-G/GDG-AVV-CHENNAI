import Link from "next/link";
import QRCode from "qrcode";
import { confirmSwagPayment, startSnackPayment } from "@/app/actions/swag";
import { optionalUser } from "@/lib/auth/dal";
import { listProductOrders, listUserOrders } from "@/lib/db/swag";
import type { ClubEvent } from "@/lib/events";
import { razorpayKeys } from "@/lib/razorpay";
import { parseMenu, snackProductId } from "@/lib/snacks";
import { MAX_PER_ORDER, remaining } from "@/lib/swag";
import PayButton from "./PayButton";

const select = "mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3 py-2 text-[15px]";

const Greyed = ({ why }: { why: string }) => (
  <>
    <button type="button" disabled className="cursor-not-allowed rounded-full bg-ink/15 px-6 py-3 text-sm font-medium text-ink/50">
      Buy snacks
    </button>
    <p className="mt-2 text-sm text-ink/60">{why}</p>
  </>
);

async function PickupQr({ id }: { id: string }) {
  const src = await QRCode.toDataURL(`swag:${id}`, { width: 240, margin: 2 });
  // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimise
  return <img src={src} alt="Pickup QR code" width={100} height={100} className="rounded-xl" />;
}

/** Every event shows this; the button only works once the event's creator switches snacks on. */
export default async function Snacks({ event, over }: { event: ClubEvent; over: boolean }) {
  const user = await optionalUser();
  const mine = user ? (await listUserOrders(user.id)).filter((o) => o.productId === snackProductId(event.id) && o.status !== "created") : [];
  if (over && mine.length === 0) return null;
  const read = event.snacksOn ? parseMenu(event.snackMenu) : [];
  const sold = event.snacksOn && !over ? await listProductOrders(snackProductId(event.id)) : [];
  const counted = sold.map((o) => ({ ...o, option: o.snack ?? "" }));
  const menu = (read === "bad" ? [] : read).map((s) => ({ ...s, left: remaining({ label: s.name, stock: s.stock }, counted) }));

  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
      <h2 className="mb-3 text-2xl font-semibold">Snacks</h2>
      {mine.length > 0 && (
        <ul className="mb-4 divide-y divide-ink/5 text-sm">
          {mine.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                {o.qty} × {o.productName} · ₹{o.amount / 100}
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
      )}
      {over ? null : menu.length === 0 ? (
        <Greyed why="Snacks aren't available for this event." />
      ) : (
        <>
          <ul className="mb-4 flex flex-wrap gap-2 text-sm">
            {menu.map((s) => (
              <li key={s.name} className="rounded-full px-3 py-1 ring-1 ring-ink/10">
                {s.name} · ₹{s.price}
                {s.left !== null && <span className="text-ink/50"> · {s.left === 0 ? "sold out" : `${s.left} left`}</span>}
              </li>
            ))}
          </ul>
          {menu.every((s) => s.left === 0) ? (
            <Greyed why="Everything is sold out." />
          ) : !user ? (
            <Link href="/login" className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
              Sign in to buy
            </Link>
          ) : !razorpayKeys() ? (
            <Greyed why="Online payment isn't open yet." />
          ) : (
            <PayButton start={startSnackPayment.bind(null, event.id)} confirm={confirmSwagPayment} label="Buy snacks" cancelled="Payment cancelled. You haven't been charged.">
              <div className="flex gap-3">
                <label className="flex-1 text-sm font-medium text-ink/80">
                  Snack
                  <select name="item" className={select}>
                    {menu.map((s) => (
                      <option key={s.name} value={s.name} disabled={s.left === 0}>
                        {s.name} (₹{s.price})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="w-24 text-sm font-medium text-ink/80">
                  How many
                  <select name="qty" className={select}>
                    {Array.from({ length: MAX_PER_ORDER }, (_, i) => (
                      <option key={i + 1}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              </div>
            </PayButton>
          )}
        </>
      )}
    </section>
  );
}
