import { Suspense } from "react";
import Link from "next/link";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import PrintButton from "@/components/portal/PrintButton";
import { requireAdmin } from "@/lib/auth/dal";
import { listEntries, totals } from "@/lib/db/activities";
import { listEvents } from "@/lib/db/events";
import { listAllPayments } from "@/lib/db/payments";
import { listAllRsvps } from "@/lib/db/rsvps";
import { eventEnd } from "@/lib/events";
import { site } from "@/lib/site";
import { formatDate, toDateInput } from "@/lib/time";

export const metadata = { title: `Yearly report · ${site.chapter}` };

export default function ReportPage(props: PageProps<"/admin/report">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Adding it up…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;
const yearOf = (d: Date) => Number(toDateInput(d.toISOString()).slice(0, 4));

async function Content({ searchParams }: { searchParams: PageProps<"/admin/report">["searchParams"] }) {
  const me = await requireAdmin();
  const thisYear = yearOf(new Date());
  const asked = Number((await searchParams).year);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  const [events, rsvps, payments, entries] = await Promise.all([listEvents(["published"]), listAllRsvps(), listAllPayments(), listEntries()]);

  const rows = events
    .filter((e) => yearOf(e.startsAt) === year && eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) < new Date())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((e) => {
      const mine = rsvps.filter((r) => r.eventId === e.id);
      const rated = mine.filter((r) => r.rating);
      return {
        e,
        signups: mine.filter((r) => r.status === "going").length,
        present: mine.filter((r) => r.checkedInAt),
        rating: rated.length ? (rated.reduce((n, r) => n + r.rating!, 0) / rated.length).toFixed(1) : "-",
        tickets: payments.filter((p) => p.eventId === e.id && p.status === "paid").reduce((n, p) => n + p.amount, 0) / 100,
      };
    });
  const attended = rows.flatMap((r) => r.present);
  const money = totals(entries.filter((x) => x.date.startsWith(`${year}-`)));
  const summary = [
    ["Events held", rows.length],
    ["Attendances", attended.length],
    ["Different people", new Set(attended.map((r) => r.userId)).size],
    ["Ticket payments", rupees(rows.reduce((n, r) => n + r.tickets, 0))],
    ["Other money received", rupees(money.received)],
    ["Money spent", rupees(money.spent)],
  ] as const;

  return (
    <>
      <div className="print:hidden">
        <PortalHeader user={me} />
      </div>
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 print:p-0">
        <div className="print:hidden">
          <AdminTabs active="report" />
          <p className="flex gap-4 text-sm">
            <Link href={`/admin/report?year=${year - 1}`} className="text-g-blue hover:underline">
              ← {year - 1}
            </Link>
            {year < thisYear && (
              <Link href={`/admin/report?year=${year + 1}`} className="text-g-blue hover:underline">
                {year + 1} →
              </Link>
            )}
          </p>
        </div>
        <article className="mt-4 rounded-3xl bg-white p-8 text-neutral-900 print:rounded-none print:p-0">
          <p className="text-sm">{site.college}</p>
          <h1 className="text-2xl font-semibold">
            {site.chapter}: report for {year}
          </h1>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {summary.map(([label, value]) => (
              <div key={label} className="border border-neutral-300 p-3">
                <dt className="text-xs text-neutral-500">{label}</dt>
                <dd className="text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <table className="mt-6 w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                {["Date", "Event", "Signed up", "Attended", "Rating", "Tickets"].map((h) => (
                  <th key={h} className="border border-neutral-400 px-2 py-1">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.e.id}>
                  {[formatDate(r.e.startsAt.toISOString(), { day: "numeric", month: "short" }), r.e.title, r.signups, r.present.length, r.rating, rupees(r.tickets)].map((v, i) => (
                    <td key={i} className="border border-neutral-400 px-2 py-1">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="mt-4 text-sm">No finished events in {year}.</p>}
          <p className="mt-4 text-xs text-neutral-500">Store sales are not included. Other money is what was recorded by hand.</p>
        </article>
        <div className="mt-6 text-center print:hidden">
          <PrintButton />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
