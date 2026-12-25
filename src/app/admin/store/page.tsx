import { Suspense } from "react";
import Link from "next/link";
import { collectOrder } from "@/app/actions/swag";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listOrders, listProducts } from "@/lib/db/swag";
import { getUsersByIds } from "@/lib/db/users";
import { site } from "@/lib/site";
import { formatOptions } from "@/lib/swag";
import ProductForm from "./ProductForm";

export const metadata = { title: `Store admin · ${site.chapter}` };

export default function AdminStorePage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading the store…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireAdmin();
  const [products, all] = await Promise.all([listProducts(), listOrders()]);
  const orders = all
    .filter((o) => o.status !== "created")
    // Waiting for pickup first, then newest.
    .sort((a, b) => Number(b.status === "paid") - Number(a.status === "paid") || b.createdAt.getTime() - a.createdAt.getTime());
  const people = await getUsersByIds(orders.map((o) => o.userId));
  const collected = orders.filter((o) => o.status !== "refunded").reduce((n, o) => n + o.amount, 0) / 100;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="store" />
        <h1 className="text-3xl font-semibold tracking-tight">Store</h1>
        <p className="mt-1 text-sm text-ink/60">₹{collected} from swag. Refunds are made in the Razorpay dashboard.</p>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Orders</h2>
            <Link href="/admin/store/scan" className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-surface">
              Scan pickups
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/5 text-sm">
            {orders.length === 0 && <li className="py-4 text-ink/50">No orders yet.</li>}
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-mono font-semibold tracking-widest">{o.pickupCode}</span>
                  <span className="ml-3 font-medium">{people.get(o.userId)?.name ?? (o.cash ? "Cash sale" : "Deleted account")}</span>
                  <span className="block text-ink/60">
                    {o.qty} × {o.productName}
                    {o.option && ` (${o.option})`} · ₹{o.amount / 100}
                  </span>
                </span>
                {o.status === "paid" ? (
                  <ActionButton action={collectOrder.bind(null, o.id)} variant="light" confirmText="Hand this order over?">
                    Mark collected
                  </ActionButton>
                ) : (
                  <span className="text-ink/50">{o.status === "collected" ? "Collected" : "Refunded"}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold">Items</h2>
          {products.map((p) => (
            <details key={p.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
              <summary className="cursor-pointer font-medium">
                {p.name} · ₹{p.price}
                {!p.active && <span className="ml-2 text-xs text-ink/50">Hidden</span>}
              </summary>
              <div className="mt-4">
                <ProductForm
                  product={{
                    id: p.id, name: p.name, description: p.description, imageUrl: p.imageUrl, price: p.price, memberPrice: p.memberPrice, active: p.active,
                    sizes: formatOptions(p.options),
                    stock: p.options.length === 1 && !p.options[0].label ? p.options[0].stock : null,
                  }}
                />
              </div>
            </details>
          ))}
          <div className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <h3 className="mb-4 font-semibold">Add an item</h3>
            <ProductForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
