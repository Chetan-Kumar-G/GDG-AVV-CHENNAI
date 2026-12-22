import Link from "next/link";
import { connection } from "next/server";
import RefreshScroll from "./RefreshScroll";
import { isDbConfigured } from "@/lib/db/firestore";
import { listPublicEvents } from "@/lib/events-data";
import { eventEnd, happeningNow, type ClubEvent } from "@/lib/events";
import { formatDateTime } from "@/lib/time";

// Shows nothing at all unless an event is running right now.
export default async function HappeningNow({ wide }: { wide?: boolean }) {
  await connection();
  if (!isDbConfigured()) return null;

  let live: ClubEvent[];
  try {
    const { upcoming } = await listPublicEvents(); // anything not yet over
    live = happeningNow(upcoming);
  } catch (err) {
    console.error("[happening-now]", err);
    return null;
  }
  if (live.length === 0) return null;

  return (
    <section aria-labelledby="happening-now" className={wide ? "mx-auto max-w-6xl px-5 py-16" : "mt-10"}>
      <h2 id="happening-now" className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-g-red">
        <span className="size-2 animate-pulse rounded-full bg-g-red" aria-hidden />
        Happening right now
      </h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {live.map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.slug}`} className="block h-full rounded-3xl bg-surface p-5 ring-2 ring-g-red/40 hover:ring-g-red">
              <h3 className="text-xl font-semibold">{e.title}</h3>
              <p className="mt-1 text-sm text-ink/60">
                {e.venue ? `${e.venue} · ` : ""}until {formatDateTime(eventEnd(e).toISOString())}
              </p>
              {e.summary && <p className="mt-2 text-sm text-ink/75">{e.summary}</p>}
            </Link>
          </li>
        ))}
      </ul>
      {wide && <RefreshScroll />}
    </section>
  );
}
