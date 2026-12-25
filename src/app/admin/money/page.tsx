import { Suspense } from "react";
import { deleteMoney } from "@/app/actions/activities";
import ActionButton from "@/components/portal/ActionButton";
import { MoneyForm } from "@/components/portal/ActivityForms";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listEntries, totals } from "@/lib/db/activities";
import { listEvents } from "@/lib/db/events";
import { site } from "@/lib/site";
import { toDateInput } from "@/lib/time";

export const metadata = { title: `Money · ${site.chapter}` };

export default function MoneyPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";
const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;

async function Content() {
  const me = await requireAdmin();
  const [entries, events] = await Promise.all([listEntries(), listEvents()]);
  const titles = new Map(events.map((e) => [e.id, e.title]));
  const all = totals(entries);
  const byEvent = [...new Set(entries.map((e) => e.eventId))].map((id) => ({
    name: id ? (titles.get(id) ?? "Deleted event") : "Not for one event",
    ...totals(entries.filter((e) => e.eventId === id)),
  }));
  const today = toDateInput(new Date().toISOString());

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="money" />
        <h1 className="text-3xl font-semibold tracking-tight">Money</h1>
        <p className="mt-2 text-sm text-ink/60">
          Spending and sponsor money you record by hand. Ticket and store payments made on the site are not included.
        </p>
        <p className="mt-4 text-sm">
          Received {rupees(all.received)} · Spent {rupees(all.spent)} · <span className="font-semibold">Balance {rupees(all.balance)}</span>
        </p>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Record an amount</h2>
          <MoneyForm events={events.map((e) => ({ id: e.id, title: e.title }))} today={today} />
        </section>

        {byEvent.length > 0 && (
          <section className={card}>
            <h2 className="mb-3 text-lg font-semibold">By event</h2>
            <ul className="divide-y divide-ink/5 text-sm">
              {byEvent.map((e, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{e.name}</span>
                  <span className="text-ink/60">
                    in {rupees(e.received)} · out {rupees(e.spent)} · {rupees(e.balance)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Entries</h2>
          {entries.length === 0 && <p className="text-sm text-ink/50">Nothing recorded yet.</p>}
          <ul className="divide-y divide-ink/5 text-sm">
            {entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  {e.what}
                  <span className="block text-xs text-ink/50">
                    {e.date} · {e.eventId ? (titles.get(e.eventId) ?? "Deleted event") : "General"} · {e.by}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span>
                    {e.kind === "spent" ? "−" : "+"}
                    {rupees(e.amount)}
                  </span>
                  <ActionButton action={deleteMoney.bind(null, e.id)} variant="light" confirmText="Remove this entry?">
                    Remove
                  </ActionButton>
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
