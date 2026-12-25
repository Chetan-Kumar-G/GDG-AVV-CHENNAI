import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getTaskCounts, listActiveMembers, listAllEvents } from "@/lib/events-data";
import { KIND_COLORS, splitByTime, type ClubEvent } from "@/lib/events";
import { formatDateTime } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import AdminTabs from "@/components/portal/AdminTabs";
import { site } from "@/lib/site";
import EventForm from "./EventForm";
import StatusBadge from "@/components/portal/StatusBadge";

import RebuildIndex from "./RebuildIndex";

export const metadata = { title: `Events · Admin · ${site.chapter}` };

export default function AdminEventsPage(props: PageProps<"/admin/events">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading events…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/events">["searchParams"] }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [events, members] = await Promise.all([listAllEvents(), listActiveMembers()]);
  const counts = await getTaskCounts(events.map((e) => e.id));
  const { upcoming, past } = splitByTime(events);

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <AdminTabs active="events" />
        {sp.deleted === "1" && (
          <p className="mb-6 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">Event deleted.</p>
        )}
        <h1 className="text-3xl font-semibold tracking-tight">Events</h1>
        <p className="mt-1 text-sm text-ink/60">Create events, choose who leads them, and plan the work on each event&apos;s task board.</p>

        <details className="group mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8" open={events.length === 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-semibold">
            New event
            <span className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-surface group-open:hidden">+ Create</span>
          </summary>
          <div className="mt-5">
            <EventForm members={members} />
          </div>
        </details>

        <EventList title="Upcoming" events={upcoming} counts={counts} empty="No upcoming events. Create one above." />
        <EventList title="Past" events={past} counts={counts} empty="No past events yet." />
        <RebuildIndex />
      </main>
      <SiteFooter />
    </>
  );
}

function EventList({
  title,
  events,
  counts,
  empty,
}: {
  title: string;
  events: ClubEvent[];
  counts: Record<string, { total: number; done: number }>;
  empty: string;
}) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/50">{title}</h2>
      {events.length === 0 ? (
        <p className="rounded-2xl bg-surface px-5 py-8 text-center text-sm text-ink/50 ring-1 ring-ink/5">{empty}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {events.map((e) => {
            const c = counts[e.id] ?? { total: 0, done: 0 };
            const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
            return (
              <li key={e.id} className="flex flex-col rounded-2xl bg-surface p-5 ring-1 ring-ink/5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: `${KIND_COLORS[e.kind]}1a`, color: KIND_COLORS[e.kind] }}>
                    {e.kind}
                  </span>
                  <StatusBadge status={e.status} />
                </div>
                <Link href={`/admin/events/${e.id}`} className="mt-2 text-lg font-semibold hover:underline">
                  {e.title}
                </Link>
                <p className="text-sm text-ink/60">
                  {formatDateTime(e.startsAt)}
                  {e.venue ? ` · ${e.venue}` : ""}
                </p>
                <p className="mt-1 text-sm text-ink/60">Lead: {e.lead ? e.lead.name : <span className="text-g-red">not set</span>}</p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/5">
                    <div className="h-full rounded-full bg-g-green" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-ink/60">
                    {c.done}/{c.total} tasks done
                  </span>
                </div>
                <div className="mt-4 flex gap-2 text-sm">
                  <Link href={`/events/${e.slug}/board`} className="rounded-full bg-ink px-4 py-1.5 font-medium text-surface">
                    Task board
                  </Link>
                  <Link href={`/admin/events/${e.id}`} className="rounded-full px-4 py-1.5 ring-1 ring-ink/10 hover:bg-ink/5">
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
