import { listProductOrders } from "@/lib/db/swag";
import { snackProductId } from "@/lib/snacks";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PrintButton from "@/components/portal/PrintButton";
import { requireAdmin } from "@/lib/auth/dal";
import { listEventRoleCerts, PLACE_ROLES } from "@/lib/db/ops";
import { listAllPayments } from "@/lib/db/payments";
import { listEventRsvps } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { listWall, wallPath } from "@/lib/db/wall";
import { eventEnd } from "@/lib/events";
import { getEventById } from "@/lib/events-data";
import { publicRanking } from "@/lib/judging-access";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/time";

export const metadata = { title: `Event report · ${site.chapter}` };

export default function EventReportPage(props: PageProps<"/admin/events/[id]/report">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Adding it up…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/events/[id]/report">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) notFound();
  const [rsvps, payments, certs, wall, ranking] = await Promise.all([
    listEventRsvps(id),
    listAllPayments(),
    listEventRoleCerts(id),
    listWall(id),
    publicRanking(event),
  ]);
  const going = rsvps.filter((r) => r.status === "going");
  const present = rsvps.filter((r) => r.checkedInAt);
  const rated = rsvps.filter((r) => r.rating);
  const comments = rsvps.flatMap((r) => (r.comment?.trim() ? [r.comment.trim()] : []));
  const money = payments.filter((p) => p.eventId === id && p.status === "paid").reduce((n, p) => n + p.amount, 0) / 100;
  const people = await getUsersByIds(certs.map((c) => c.userId));
  const helpers = certs.filter((c) => !(PLACE_ROLES as readonly string[]).includes(c.role));
  const top = ranking.filter((p) => p.place !== null && p.place <= 3);
  const photos = [...event.photoUrls, ...wall.filter((p) => p.status === "approved").map((p) => wallPath(p.id))].slice(0, 8);
  const bought = (await listProductOrders(snackProductId(event.id))).filter((o) => o.status === "paid" || o.status === "collected");
  const totals = new Map<string, number>();
  for (const o of bought) totals.set(o.productName, (totals.get(o.productName) ?? 0) + o.qty);
  const snacks = [...totals].map(([name, n]) => `${name.slice(0, name.lastIndexOf(" ("))} × ${n}`);
  const summary = [
    ["Signed up", going.length],
    ["Attended", present.length],
    ["Turnout", going.length && present.length ? `${Math.round((present.length / going.length) * 100)}%` : "-"],
    ["Average rating", rated.length ? `${(rated.reduce((n, r) => n + r.rating!, 0) / rated.length).toFixed(1)} of 5 (${rated.length})` : "-"],
    ["Ticket payments", `₹${money.toLocaleString("en-IN")}`],
    ...(snacks.length ? ([["Snacks ordered", snacks.join(", ")]] as const) : []),
    ["Projects judged", ranking.filter((p) => p.place !== null).length || "-"],
    ...(going.some((r) => r.commute)
      ? ([
          ["Day scholars", going.filter((r) => r.commute?.kind === "day").length],
          ["Hostellers", going.filter((r) => r.commute?.kind === "hostel").length],
          ["Asked for a room", going.filter((r) => r.commute?.room).length],
        ] as const)
      : []),
  ];
  const over = eventEnd(event) < new Date();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 print:max-w-none print:p-0">
      <p className="mb-4 text-sm print:hidden">
        <Link href={`/admin/events/${id}`} className="text-g-blue hover:underline">
          ← Back to the event
        </Link>
        {!over && <span className="ml-3 text-ink/60">This event isn&apos;t over, so the numbers can still change.</span>}
      </p>
      <article className="rounded-3xl bg-white p-8 text-neutral-900 print:rounded-none print:p-0">
        <p className="text-sm">
          {site.chapter} · {site.college}
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{event.title}</h1>
        <p className="text-sm text-neutral-600">
          {[event.kind, formatDate(event.startsAt, { dateStyle: "long" }), event.venue].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-4 whitespace-pre-line text-sm">{event.recap || event.summary}</p>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {summary.map(([label, value]) => (
            <div key={label} className="border border-neutral-300 p-3">
              <dt className="text-xs text-neutral-500">{label}</dt>
              <dd className="text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        {top.length > 0 && (
          <section className="mt-6 break-inside-avoid">
            <h2 className="font-semibold">Winners</h2>
            <ol className="mt-2 space-y-1 text-sm">
              {top.map((p) => (
                <li key={p.teamKey}>
                  {p.place}. <strong>{p.title}</strong> by {p.teamName} ({p.average} points)
                </li>
              ))}
            </ol>
          </section>
        )}
        {helpers.length > 0 && (
          <section className="mt-6 break-inside-avoid">
            <h2 className="font-semibold">People who ran it</h2>
            <p className="mt-2 text-sm">{helpers.map((c) => `${people.get(c.userId)?.name ?? "Deleted account"} (${c.role.toLowerCase()})`).join(", ")}</p>
          </section>
        )}
        {comments.length > 0 && (
          <section className="mt-6">
            <h2 className="font-semibold">What people said</h2>
            {/* No names: feedback was given to improve events, and this may be passed on. */}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {comments.slice(0, 12).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </section>
        )}
        {photos.length > 0 && (
          <section className="mt-6 break-inside-avoid">
            <h2 className="font-semibold">Photos</h2>
            <ul className="mt-2 grid grid-cols-4 gap-2">
              {photos.map((url, i) => (
                <li key={url}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL */}
                  <img src={url} alt={`Photo ${i + 1}`} referrerPolicy="no-referrer" className="aspect-square w-full object-cover" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
      <div className="mt-6 text-center print:hidden">
        <PrintButton />
        <p className="mt-2 text-sm text-ink/60">Choose “Save as PDF” to send it on.</p>
      </div>
    </main>
  );
}
