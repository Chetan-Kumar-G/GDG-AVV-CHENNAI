import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { checkInAttendee } from "@/app/actions/rsvp";
import ActionButton from "@/components/portal/ActionButton";
import { MessageForm, SummaryButton } from "@/components/portal/OpsForms";
import { isAiConfigured } from "@/lib/ai/gemini";
import { isEmailConfigured } from "@/lib/email";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireMember } from "@/lib/auth/dal";
import { listEventPayments } from "@/lib/db/payments";
import { listEventRsvps } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { eventEnd } from "@/lib/events";
import { commuteText } from "@/lib/dayplan";
import { site } from "@/lib/site";

export const metadata = { title: `Attendees · ${site.chapter}` };

export default function AttendeesPage(props: PageProps<"/events/[slug]/attendees">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading attendees…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/attendees">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  const all = await listEventRsvps(event.id);
  const payments = (await listEventPayments(event.id)).filter((p) => p.status !== "created");
  const people = await getUsersByIds([...all, ...payments].map((r) => r.userId));
  const collected = payments.reduce((n, p) => n + (p.status === "paid" ? p.amount : 0), 0) / 100;
  const rows = all
    .map((r) => ({ ...r, name: people.get(r.userId)?.name ?? "Deleted account" }))
    .sort((a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name));
  const rated = all.filter((r) => r.rating);
  const average = rated.length ? (rated.reduce((n, r) => n + r.rating!, 0) / rated.length).toFixed(1) : null;
  const comments = rated.map((r) => r.comment).filter(Boolean).sort();
  const count = (test: (r: (typeof all)[number]) => unknown) => all.filter(test).length;
  // Only meaningful once it's over, and only if check-in was actually used.
  const over = eventEnd(event) < new Date() && count((r) => r.checkedInAt) > 0;
  const noShows = over ? rows.filter((r) => r.status === "going" && !r.checkedInAt) : [];

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link href={`/events/${event.slug}/board`} className="text-sm text-ink/60 hover:text-ink">
          ← Task board
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{event.title}</h1>
        <p className="mt-2 text-sm text-ink/60">
          {count((r) => r.status === "going")} going · {count((r) => r.status === "waitlist")} waiting · {count((r) => r.checkedInAt)} checked in
          {count((r) => r.noPhotos) > 0 && ` · ${count((r) => r.noPhotos)} asked for no photos`}
          {count((r) => r.commute?.kind === "day") > 0 && ` · ${count((r) => r.commute?.kind === "day")} day scholars`}
          {count((r) => r.commute?.room) > 0 && ` · ${count((r) => r.commute?.room)} need a room`}
        </p>

        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <a href={`/events/${event.slug}/stage`} className="text-g-blue hover:underline">
            Stage screen
          </a>
          <Link href={`/events/${event.slug}/scan`} className="text-g-blue hover:underline">
            Scan tickets with camera
          </Link>
          <Link href={`/events/${event.slug}/attendance`} className="text-g-blue hover:underline">
            On-duty list
          </Link>
          <Link href={`/events/${event.slug}/volunteers`} className="text-g-blue hover:underline">
            Volunteers and certificates
          </Link>
          <a href={`/events/${event.slug}/attendees/export`} download className="text-g-blue hover:underline">
            Download CSV
          </a>
        </div>

        <ul className="mt-6 divide-y divide-ink/5 rounded-3xl bg-surface px-5 ring-1 ring-ink/5">
          {rows.length === 0 && <li className="py-6 text-center text-sm text-ink/50">Nobody has signed up yet.</li>}
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="font-medium">{r.name}</span>
                {r.status === "waitlist" && <span className="ml-2 text-xs text-ink/50">Waitlist</span>}
                {r.status === "held" && <span className="ml-2 text-xs text-ink/50">Paying</span>}
                {r.seat && <span className="ml-2 text-xs text-ink/50">Seat {r.seat}</span>}
                {r.teamName && <span className="ml-2 text-xs text-ink/50">Team {r.teamName}</span>}
                {r.noPhotos && <span className="ml-2 text-xs font-medium text-g-red">No photos</span>}
                {r.commute && <span className="block text-xs text-ink/60">{commuteText(r.commute)}</span>}
                {r.answers?.map((a) => (
                  <span key={a.q} className="block text-xs text-ink/60">
                    {a.q}: {a.a}
                  </span>
                ))}
              </span>
              {r.checkedInAt ? (
                <span className="text-sm text-success">Checked in</span>
              ) : r.status === "held" ? null : (
                <ActionButton action={checkInAttendee.bind(null, r.id)} variant="light">
                  Check in
                </ActionButton>
              )}
            </li>
          ))}
        </ul>

        {over && (
          <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <h2 className="text-lg font-semibold">Didn&apos;t come</h2>
            <p className="mt-1 text-sm text-ink/60">
              {noShows.length === 0
                ? "Everyone who signed up was checked in."
                : `${noShows.length} of ${count((r) => r.status === "going")} signed up but weren't checked in.`}
            </p>
            {noShows.length > 0 && <p className="mt-3 text-sm">{noShows.map((r) => r.name).join(", ")}</p>}
          </section>
        )}

        <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="mb-3 text-lg font-semibold">Message attendees</h2>
          {isEmailConfigured() ? <MessageForm eventId={event.id} /> : <p className="text-sm text-ink/60">Set up email (see the README) to send messages from here.</p>}
        </section>

        {me.role === "admin" && payments.length > 0 && (
          <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <h2 className="text-lg font-semibold">Payments</h2>
            <p className="mt-1 text-sm text-ink/60">₹{collected} collected. Refunds are made in the Razorpay dashboard.</p>
            <ul className="mt-3 divide-y divide-ink/5 text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{people.get(p.userId)?.name ?? "Deleted account"}</span>
                  <span className="font-mono text-xs text-ink/50">{p.paymentId}</span>
                  <span>
                    ₹{p.amount / 100} {p.status === "refunded" ? "refunded" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="text-lg font-semibold">Feedback</h2>
          {average ? (
            <>
              <p className="mt-1 text-sm text-ink/60">
                Average {average} out of 5 from {rated.length} {rated.length === 1 ? "person" : "people"}
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {[5, 4, 3, 2, 1].map((n) => (
                  <li key={n}>
                    {n}: {rated.filter((r) => r.rating === n).length}
                  </li>
                ))}
              </ul>
              {isAiConfigured() && comments.length >= 3 && <SummaryButton eventId={event.id} />}
              {comments.map((c, i) => (
                <p key={i} className="mt-3 whitespace-pre-line rounded-2xl p-3 text-sm ring-1 ring-ink/5">
                  {c}
                </p>
              ))}
            </>
          ) : (
            <p className="mt-1 text-sm text-ink/60">No feedback yet. People who checked in can rate it after it ends.</p>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
