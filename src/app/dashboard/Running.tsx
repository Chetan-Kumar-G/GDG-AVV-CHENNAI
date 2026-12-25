import Link from "next/link";
import { listCoordinating } from "@/lib/db/events";
import { eventEnd } from "@/lib/events";
import { formatDateTime } from "@/lib/time";

/** Events this person was made a coordinator of. */
export default async function Running({ userId }: { userId: string }) {
  const events = (await listCoordinating(userId))
    .filter((e) => e.status === "published" && eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) > new Date())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  if (!events.length) return null;
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
      <h2 className="text-lg font-semibold">Events I&apos;m running</h2>
      <p className="mb-3 mt-1 text-sm text-ink/60">You&apos;re a coordinator for these.</p>
      <ul className="space-y-2">
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2.5 ring-1 ring-ink/5">
            <Link href={`/events/${e.slug}`}>
              <span className="font-medium">{e.title}</span>
              <span className="block text-xs text-ink/60">{formatDateTime(e.startsAt.toISOString())}</span>
            </Link>
            <span className="flex gap-4 text-sm text-g-blue">
              <Link href={`/events/${e.slug}/help`}>Help requests</Link>
              {e.snackMenu && <Link href={`/events/${e.slug}/pickup`}>Snack counter</Link>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
