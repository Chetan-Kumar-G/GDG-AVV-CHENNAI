import { Suspense } from "react";
import Link from "next/link";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listEvents } from "@/lib/db/events";
import { listAllPayments } from "@/lib/db/payments";
import { listAllRsvps } from "@/lib/db/rsvps";
import { summarise } from "@/lib/insights";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/time";

export const metadata = { title: `Insights · ${site.chapter}` };

export default function InsightsPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Adding things up…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireAdmin();
  const [events, rsvps, payments] = await Promise.all([listEvents(["published", "cancelled"]), listAllRsvps(), listAllPayments()]);
  const { rows, totals } = summarise(events, rsvps, payments);
  const turnout = (r: { attended: number; going: number; ended: boolean }) => (r.ended && r.going ? `${Math.round((r.attended / r.going) * 100)}%` : "–");

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <AdminTabs active="insights" />
        <h1 className="text-3xl font-semibold tracking-tight">Insights</h1>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Sign-ups", totals.going],
            ["Turnout", turnout({ ...totals, ended: true, going: totals.endedGoing, attended: totals.endedAttended })],
            ["People who attended", totals.people],
            ["Collected", `₹${totals.revenue}`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-surface p-4 ring-1 ring-ink/5">
              <p className="text-2xl font-semibold">{value}</p>
              <p className="text-sm text-ink/60">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 overflow-x-auto rounded-3xl bg-surface p-4 ring-1 ring-ink/5">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-ink/50">
              <tr>
                {["Event", "Date", "Signed up", "Attended", "Turnout", "Rating", "Collected"].map((h) => (
                  <th key={h} className="px-2 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-2 py-2">
                    <Link href={`/events/${r.slug}/attendees`} className="font-medium hover:underline">
                      {r.title}
                    </Link>
                  </td>
                  <td className="px-2 py-2 text-ink/60">{formatDate(r.startsAt, { dateStyle: "medium" })}</td>
                  <td className="px-2 py-2">{r.going}</td>
                  <td className="px-2 py-2">{r.attended}</td>
                  <td className="px-2 py-2">{turnout(r)}</td>
                  <td className="px-2 py-2">{r.rating ?? "–"}</td>
                  <td className="px-2 py-2">{r.revenue ? `₹${r.revenue}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-4 text-center text-sm text-ink/50">No published events yet.</p>}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
