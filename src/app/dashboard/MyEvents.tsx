import Link from "next/link";
import { getEvent } from "@/lib/db/events";
import { listProjects } from "@/lib/db/projects";
import { listUserRsvps } from "@/lib/db/rsvps";
import { listUserPayments } from "@/lib/db/payments";
import { listUserRoleCerts } from "@/lib/db/ops";
import { featureOn } from "@/lib/features-cache";
import { eventEnd } from "@/lib/events";
import { badges, points } from "@/lib/points";
import { formatDateTime } from "@/lib/time";

/** The events someone signed up for, their certificates, points and badges. */
export default async function MyEvents({ userId }: { userId: string }) {
  const [rsvps, projects, payments, certs] = await Promise.all([listUserRsvps(userId), listProjects(), listUserPayments(userId), listUserRoleCerts(userId)]);
  const roleCerts = (await Promise.all(certs.map(async (c) => ({ c, e: await getEvent(c.eventId) })))).flatMap(({ c, e }) => (e?.status === "published" ? [{ c, title: e.title }] : []));
  const board = await featureOn("leaderboard");
  const paid = payments.filter((p) => p.status !== "created");
  const activity = {
    attended: rsvps.filter((r) => r.checkedInAt).length,
    projects: projects.filter((p) => p.ownerId === userId && p.status === "approved").length,
  };
  const rows = (await Promise.all(rsvps.map(async (r) => ({ r, e: await getEvent(r.eventId) }))))
    .flatMap(({ r, e }) => (e && e.status !== "draft" ? [{ r, e }] : []))
    .sort((a, b) => b.e.startsAt.getTime() - a.e.startsAt.getTime());

  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">My events</h2>
        {board && (
          <Link href="/leaderboard" className="text-sm text-g-blue hover:underline">
            {points(activity)} points · Leaderboard
          </Link>
        )}
      </div>
      {badges(activity).length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {badges(activity).map((b) => (
            <li key={b.name} title={b.about} className="rounded-full bg-g-yellow/15 px-3 py-1 text-xs font-medium">
              {b.name}
            </li>
          ))}
        </ul>
      )}
      {roleCerts.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {roleCerts.map(({ c, title }) => (
            <li key={c.id}>
              <Link href={`/certificate/${c.id}`} className="text-g-blue hover:underline">
                {c.role} certificate: {title}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {paid.length > 0 && (
        <p className="mt-3 flex flex-wrap gap-3 text-sm">
          {paid.map((p) => (
            <Link key={p.id} href={`/receipt/ticket/${p.id}`} className="text-g-blue hover:underline">
              Receipt ₹{p.amount / 100}
            </Link>
          ))}
        </p>
      )}
      {rows.length === 0 ? (
        <p className="py-4 text-sm text-ink/50">
          You haven&apos;t signed up for anything yet. <Link href="/events" className="text-g-blue hover:underline">See events</Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map(({ r, e }) => {
            const over = eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) < new Date();
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2.5 ring-1 ring-ink/5">
                <Link href={`/events/${e.slug}`} className="hover:underline">
                  <span className="font-medium">{e.title}</span>
                  <span className="block text-xs text-ink/60">{formatDateTime(e.startsAt.toISOString())}</span>
                </Link>
                {e.status === "cancelled" ? (
                  <span className="text-xs text-g-red">Cancelled</span>
                ) : over && r.checkedInAt ? (
                  <Link href={`/certificate/${r.certificateId}`} className="text-sm text-g-blue hover:underline">
                    Certificate
                  </Link>
                ) : (
                  <span className="text-xs text-ink/50">{r.checkedInAt ? "Attended" : over ? "Missed" : r.status === "waitlist" ? "Waitlist" : r.status === "held" ? "Payment pending" : "Going"}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
