import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { handOverSnack, sellForCash, undoCashSale } from "@/app/actions/live";
import SimpleForm from "@/components/portal/SimpleForm";
import { parseMenu } from "@/lib/snacks";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import TicketScanner from "@/components/portal/TicketScanner";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listProductOrders } from "@/lib/db/swag";
import { getUsersByIds } from "@/lib/db/users";
import { getEventBySlug } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { site } from "@/lib/site";
import { snackProductId } from "@/lib/snacks";

export const metadata = { title: `Snack counter · ${site.chapter}` };

export default function PickupPage(props: PageProps<"/events/[slug]/pickup">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading orders…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/pickup">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!(await isHelper(me, event))) redirect("/dashboard");
  const orders = await listProductOrders(snackProductId(event.id));
  const cash = orders.filter((o) => o.cash && o.status === "collected").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const read = parseMenu(event.snackMenu);
  const menu = read === "bad" ? [] : read;
  const paid = orders.filter((o) => o.status === "paid").sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const people = await getUsersByIds(paid.map((o) => o.userId));

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-md px-4 py-10">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mb-5 mt-3 text-2xl font-semibold tracking-tight">Snack counter</h1>
        <TicketScanner check={handOverSnack.bind(null, event.id)} kind="pickup" />
        <h2 className="mt-8 text-lg font-semibold">{paid.length} waiting</h2>
        <ul className="mt-2 divide-y divide-ink/5 text-sm">
          {paid.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="font-mono font-semibold tracking-widest">{o.pickupCode}</span>
                <span className="block text-ink/60">
                  {people.get(o.userId)?.name ?? "Deleted account"}: {o.qty} × {o.snack}
                </span>
              </span>
              <ActionButton action={handOverSnack.bind(null, event.id, o.id)} variant="light" confirmText="Hand this order over?">
                Hand over
              </ActionButton>
            </li>
          ))}
        </ul>

        {menu.length > 0 && (
          <section className="mt-8 rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
            <h2 className="mb-3 text-lg font-semibold">Cash sale</h2>
            <SimpleForm action={sellForCash.bind(null, event.id)} label="Record sale">
              <div className="grid grid-cols-[1fr_6rem] gap-3">
                <select name="item" aria-label="Snack" className="rounded-xl border border-ink/10 bg-surface px-3 py-2">
                  {menu.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} (₹{s.price})
                    </option>
                  ))}
                </select>
                <input name="qty" type="number" min={1} max={50} required defaultValue={1} aria-label="How many" className="rounded-xl border border-ink/10 bg-surface px-3 py-2" />
              </div>
            </SimpleForm>
            <ul className="mt-3 divide-y divide-ink/5 text-sm">
              {cash.slice(0, 10).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {o.qty} × {o.snack} · ₹{o.amount / 100}
                  </span>
                  <ActionButton action={undoCashSale.bind(null, event.id, o.id)} variant="light" confirmText="Undo this sale?">
                    Undo
                  </ActionButton>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
