import { Suspense } from "react";
import Link from "next/link";
import { deleteSnackStock, saveSnackStock } from "@/app/actions/manage";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listStock, soldCounts } from "@/lib/db/snack-stock";
import { eventEnd } from "@/lib/events";
import { listAllEvents } from "@/lib/events-data";
import { site } from "@/lib/site";
import { parseMenu } from "@/lib/snacks";

export const metadata = { title: `Snack stock · ${site.chapter}` };

const input = "mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3 py-2 text-[15px]";

export default function SnackStockPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading stock…</p>}>
      <Content />
    </Suspense>
  );
}

const Fields = ({ name, price, qty }: { name?: string; price?: number; qty?: number }) => (
  <div className="grid gap-3 sm:grid-cols-3">
    <label className="text-sm text-ink/70">
      Snack
      <input name="name" required maxLength={30} defaultValue={name} readOnly={Boolean(name)} className={input} />
    </label>
    <label className="text-sm text-ink/70">
      Price (₹)
      <input name="price" type="number" min={1} required defaultValue={price} className={input} />
    </label>
    <label className="text-sm text-ink/70">
      On the shelf
      <input name="qty" type="number" min={0} required defaultValue={qty} className={input} />
    </label>
  </div>
);

async function Content() {
  const me = await requireAdmin();
  const [shelf, all] = await Promise.all([listStock(), listAllEvents()]);
  // What each coming event still holds, unsold.
  const coming = all.filter((e) => e.snackMenu && e.status !== "cancelled" && eventEnd(e) >= new Date());
  const holding = await Promise.all(
    coming.map(async (event) => {
      const read = parseMenu(event.snackMenu);
      const menu = read === "bad" ? [] : read;
      const sold = await soldCounts(event.id, menu);
      return { event, items: menu.map((s) => ({ ...s, sold: sold.get(s.name)! })) };
    })
  );

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="snacks" />
        <h1 className="text-3xl font-semibold tracking-tight">Snack stock</h1>
        <p className="mt-1 text-sm text-ink/60">What the club has on the shelf. Events draw from it, and unsold ones come back the day after an event ends.</p>
        {shelf.some((s) => s.qty < 10) && (
          <p role="alert" className="mt-4 rounded-xl bg-g-yellow/15 px-4 py-3 text-sm">
            Running low: {shelf.filter((s) => s.qty < 10).map((s) => `${s.name} (${s.qty})`).join(", ")}
          </p>
        )}

        <section className="mt-6 space-y-3">
          {shelf.map((s) => (
            <details key={s.name} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
              <summary className="cursor-pointer font-medium">
                {s.name} · {s.qty} on the shelf · ₹{s.price}
              </summary>
              <div className="mt-4">
                <SimpleForm action={saveSnackStock} label="Save">
                  <Fields name={s.name} price={s.price} qty={s.qty} />
                </SimpleForm>
                <div className="mt-3">
                  <ActionButton action={deleteSnackStock.bind(null, s.name)} variant="light" confirmText={`Remove ${s.name} from stock?`}>
                    Remove
                  </ActionButton>
                </div>
              </div>
            </details>
          ))}
          <div className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <h2 className="mb-3 font-semibold">Add a snack</h2>
            <SimpleForm action={saveSnackStock} label="Add">
              <Fields />
            </SimpleForm>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold">With coming events</h2>
          {holding.length === 0 && <p className="mt-2 text-sm text-ink/50">No coming event has snacks.</p>}
          <ul className="mt-2 divide-y divide-ink/5 text-sm">
            {holding.map(({ event, items }) => (
              <li key={event.id} className="py-3">
                <Link href={`/events/${event.slug}/manage`} className="font-medium text-g-blue hover:underline">
                  {event.title}
                </Link>
                <span className="block text-ink/60">
                  {items.map((s) => `${s.name}: ${s.stock === null ? `${s.sold} sold, no limit` : `${s.stock - s.sold} unsold of ${s.stock}`}`).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
