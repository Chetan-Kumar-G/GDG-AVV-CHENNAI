import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { addEventExpense, removeEventExpense } from "@/app/actions/manage";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import SiteFooter from "@/components/SiteFooter";
import { requireMember } from "@/lib/auth/dal";
import { listExpenses } from "@/lib/db/expenses";
import { listEventPayments } from "@/lib/db/payments";
import { listProductOrders } from "@/lib/db/swag";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { site } from "@/lib/site";
import { snackProductId } from "@/lib/snacks";

export const metadata = { title: `Event accounts · ${site.chapter}` };

const input = "w-full rounded-xl border border-ink/10 bg-surface px-3 py-2 text-[15px]";

export default function AccountsPage(props: PageProps<"/events/[slug]/accounts">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading accounts…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/accounts">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  const [payments, orders, expenses] = await Promise.all([listEventPayments(event.id), listProductOrders(snackProductId(event.id)), listExpenses(event.id)]);
  const rupees = (list: { amount: number }[]) => list.reduce((n, o) => n + o.amount, 0) / 100;
  const sold = orders.filter((o) => o.status === "paid" || o.status === "collected");
  const income = [
    ["Tickets", rupees(payments.filter((p) => p.status === "paid"))],
    ["Snacks, paid online", rupees(sold.filter((o) => !o.cash))],
    ["Snacks, paid in cash", rupees(sold.filter((o) => o.cash))],
  ] as const;
  const earned = income.reduce((n, [, v]) => n + v, 0);
  const spent = expenses.reduce((n, x) => n + x.amount, 0);
  const row = "flex justify-between gap-3 py-2";

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-xl px-4 py-10">
        <Link href={`/events/${event.slug}/manage`} className="text-sm text-ink/60 hover:text-ink">
          ← Run this event
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Accounts: {event.title}</h1>
        <p className="mt-4 text-3xl font-semibold">
          ₹{Math.abs(earned - spent)} {earned >= spent ? "made" : "lost"}
        </p>

        <section className="mt-6 rounded-3xl bg-surface p-6 text-sm ring-1 ring-ink/5">
          <h2 className="text-lg font-semibold">Money in: ₹{earned}</h2>
          <ul className="mt-2 divide-y divide-ink/5">
            {income.map(([label, value]) => (
              <li key={label} className={row}>
                <span>{label}</span>
                <span>₹{value}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 text-sm ring-1 ring-ink/5">
          <h2 className="text-lg font-semibold">Money out: ₹{spent}</h2>
          <ul className="my-2 divide-y divide-ink/5">
            {expenses.map((x) => (
              <li key={x.id} className={`${row} items-center`}>
                <span>{x.what}</span>
                <span className="flex items-center gap-3">
                  ₹{x.amount}
                  <ActionButton action={removeEventExpense.bind(null, event.id, x.id)} variant="light" confirmText="Remove this expense?">
                    Remove
                  </ActionButton>
                </span>
              </li>
            ))}
          </ul>
          <SimpleForm action={addEventExpense.bind(null, event.id)} label="Add expense">
            <div className="grid grid-cols-[1fr_8rem] gap-3">
              <input name="what" required maxLength={80} aria-label="What it was for" placeholder="Samosas from the canteen" className={input} />
              <input name="amount" type="number" min={1} required aria-label="Rupees" placeholder="₹" className={input} />
            </div>
          </SimpleForm>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
