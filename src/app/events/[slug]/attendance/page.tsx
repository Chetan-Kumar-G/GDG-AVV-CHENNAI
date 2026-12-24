import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import PrintButton from "@/components/portal/PrintButton";
import { requireMember } from "@/lib/auth/dal";
import { listEventRsvps } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/time";

export const metadata = { title: `On-duty list · ${site.chapter}` };

// A printable list of who actually attended, to hand to faculty.
export default function AttendancePage(props: PageProps<"/events/[slug]/attendance">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading list…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/attendance">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  const present = (await listEventRsvps(event.id)).filter((r) => r.checkedInAt);
  const people = await getUsersByIds(present.map((r) => r.userId));
  const rows = present
    .flatMap((r) => people.get(r.userId) ?? [])
    .sort((a, b) => (a.rollNumber ?? "").localeCompare(b.rollNumber ?? "") || a.name.localeCompare(b.name));
  const missing = rows.filter((u) => !u.rollNumber).length;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 print:p-0">
      <Link href={`/events/${event.slug}/attendees`} className="text-sm text-ink/60 hover:text-ink print:hidden">
        ← Attendees
      </Link>
      {missing > 0 && (
        <p className="mt-3 rounded-xl bg-g-yellow/15 px-4 py-3 text-sm print:hidden">
          {missing} of these people haven&apos;t added a roll number to their profile.
        </p>
      )}
      <article className="mt-4 bg-white p-8 text-neutral-900">
        <p className="text-center font-semibold">{site.college}</p>
        <p className="text-center text-sm">{site.chapter}</p>
        <h1 className="mt-4 text-center text-xl font-semibold">On-duty attendance list</h1>
        <p className="mt-1 text-center text-sm">
          {event.title} · {formatDate(event.startsAt, { dateStyle: "long" })}
          {event.venue ? ` · ${event.venue}` : ""}
        </p>
        <table className="mt-6 w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              {["No.", "Name", "Roll number", "Department", "Year"].map((h) => (
                <th key={h} className="border border-neutral-400 px-2 py-1">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((u, i) => (
              <tr key={u.id}>
                {[i + 1, u.name, u.rollNumber || "", u.branch, u.year].map((v, n) => (
                  <td key={n} className="border border-neutral-400 px-2 py-1">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-4 text-center text-sm">Nobody has been checked in yet.</p>}
        <div className="mt-16 flex justify-between text-sm">
          <span className="border-t border-neutral-500 pt-1">Event coordinator</span>
          <span className="border-t border-neutral-500 pt-1">Faculty in charge</span>
        </div>
      </article>
      <div className="mt-6 text-center print:hidden">
        <PrintButton />
      </div>
    </main>
  );
}
