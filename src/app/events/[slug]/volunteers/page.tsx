import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteShift, takeShift } from "@/app/actions/club";
import ActionButton from "@/components/portal/ActionButton";
import { ShiftForm } from "@/components/portal/ClubForms";
import PortalHeader from "@/components/portal/PortalHeader";
import { requireMember } from "@/lib/auth/dal";
import { listShifts } from "@/lib/db/community";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Volunteers · ${site.chapter}` };

export default function VolunteersPage(props: PageProps<"/events/[slug]/volunteers">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading shifts…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/volunteers">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || (event.status === "draft" && !canManageBoard(me, event))) notFound();
  const manage = canManageBoard(me, event);
  const shifts = await listShifts(event.id);
  const people = await getUsersByIds(shifts.flatMap((s) => s.userIds));
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Volunteer shifts</h1>
        <ul className="mt-6 space-y-3">
          {shifts.length === 0 && <li className="text-sm text-ink/50">No shifts yet.</li>}
          {shifts.map((s) => {
            const mine = s.userIds.includes(me.id);
            return (
              <li key={s.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-ink/60">
                  {s.time && `${s.time} · `}
                  {s.userIds.length} of {s.slots}
                </p>
                <p className="mt-1 text-sm">{s.userIds.map((id) => people.get(id)?.name).filter(Boolean).join(", ")}</p>
                <div className="mt-3 flex flex-wrap items-start gap-3">
                  {mine || s.userIds.length < s.slots ? (
                    <ActionButton key={String(mine)} action={takeShift.bind(null, s.id, !mine)} variant={mine ? "light" : "dark"}>
                      {mine ? "Leave shift" : "I'll do it"}
                    </ActionButton>
                  ) : (
                    <span className="text-sm text-ink/50">Full</span>
                  )}
                  {manage && (
                    <ActionButton action={deleteShift.bind(null, s.id, event.id)} variant="danger" confirmText="Remove this shift?">
                      Remove
                    </ActionButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {manage && (
          <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <h2 className="mb-3 font-semibold">Add a shift</h2>
            <ShiftForm eventId={event.id} />
          </section>
        )}
      </main>
    </>
  );
}
