import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/db/firestore";
import { listPublicEvents } from "@/lib/events-data";
import { KIND_COLORS, type ClubEvent } from "@/lib/events";
import { formatDate, formatDateTime } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";
import { CountdownChip } from "@/components/Countdown";
import AddToCalendar from "@/components/portal/AddToCalendar";
import HappeningNow from "@/components/portal/HappeningNow";
import Community from "@/components/Community";
import EventSearch from "@/components/portal/EventSearch";
import LatestAnnouncement from "@/components/portal/LatestAnnouncement";

export const metadata = { title: `Events · ${site.chapter}`, description: `Workshops, hackathons and talks by ${site.chapter}.` };

export default function EventsPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="font-mono text-sm text-g-red">{"<events />"}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">Events</h1>
        <p className="mt-3 max-w-xl text-ink/60">Workshops, study jams, hackathons and talks. Open to everyone on campus.</p>
        <Link href="/calendar" className="mt-3 inline-block text-sm text-g-blue hover:underline">
          Subscribe to the event calendar →
        </Link>
        <Suspense fallback={null}>
          <LatestAnnouncement />
        </Suspense>
        <Suspense fallback={null}>
          <HappeningNow />
        </Suspense>
        <Suspense fallback={<p className="mt-12 text-sm text-ink/50">Loading events…</p>}>
          <List />
        </Suspense>
        <Community />
      </main>
      <SiteFooter />
    </>
  );
}

async function List() {
  await connection();
  if (!isDbConfigured()) return <p className="mt-12 text-sm text-ink/50">Events will appear here once the database is connected.</p>;

  let data: Awaited<ReturnType<typeof listPublicEvents>>;
  try {
    data = await listPublicEvents();
  } catch (err) {
    console.error("[events]", err);
    return <p className="mt-12 text-sm text-ink/50">Couldn&apos;t load events right now. Please try again shortly.</p>;
  }

  return (
    <>
      <h2 className="mt-12 text-sm font-semibold uppercase tracking-wide text-ink/50">Coming up</h2>
      {data.upcoming.length === 0 ? (
        <p className="mt-4 text-sm text-ink/50">Nothing announced yet. Check back soon.</p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {data.upcoming.map((e) => (
            <EventCard key={e.id} e={e} big />
          ))}
        </ul>
      )}
      {data.past.length > 0 && (
        <>
          <h2 className="mt-14 text-sm font-semibold uppercase tracking-wide text-ink/50">Past events</h2>
          <EventSearch items={data.past.map((e) => ({ id: e.id, text: `${e.title} ${e.kind} ${e.venue}`, card: <EventCard key={e.id} e={e} /> }))} />
        </>
      )}
    </>
  );
}

function EventCard({ e, big }: { e: ClubEvent; big?: boolean }) {
  const color = KIND_COLORS[e.kind];
  const soon = e.status === "published" ? (big ? e.startsAt : e.resultsAt) : null;
  return (
    <li className="flex flex-col gap-2">
      <Link href={`/events/${e.slug}`} className="group flex flex-1 gap-4 rounded-3xl bg-surface p-5 ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl text-white" style={{ background: color }}>
          <span className="text-xl font-semibold leading-none">{formatDate(e.startsAt, { day: "numeric" })}</span>
          <span className="mt-1 text-[11px] uppercase">{formatDate(e.startsAt, { month: "short" })}</span>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {soon && <CountdownChip to={soon} prefix={big ? "in" : "results in"} />}
            <span style={{ color }} className="font-medium">
              {e.kind}
            </span>
            {e.status === "cancelled" && <span className="rounded-full bg-g-red/10 px-2 py-0.5 font-medium text-g-red">Cancelled</span>}
          </div>
          <h3 className={`font-semibold group-hover:underline ${big ? "text-xl" : ""}`}>{e.title}</h3>
          <p className="text-sm text-ink/60">
            {formatDateTime(e.startsAt)}
            {e.venue ? ` · ${e.venue}` : ""}
          </p>
          {big && e.summary && <p className="mt-2 text-sm text-ink/75">{e.summary}</p>}
        </div>
      </Link>
      {big && e.status !== "cancelled" && <AddToCalendar event={e} />}
    </li>
  );
}
