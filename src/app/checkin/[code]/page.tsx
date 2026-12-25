import { Suspense } from "react";
import Link from "next/link";
import { checkInAttendee } from "@/app/actions/rsvp";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireMember } from "@/lib/auth/dal";
import { findByCode } from "@/lib/db/rsvps";
import { getUser } from "@/lib/db/users";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Check in · ${site.chapter}` };

// Where a ticket QR code leads. Only admins and the event lead see anything.
export default function CheckInPage(props: PageProps<"/checkin/[code]">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Checking ticket…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/checkin/[code]">["params"] }) {
  const me = await requireMember();
  const { code } = await params;
  const r = /^[\w-]{22}$/.test(code) ? await findByCode(code) : null;
  const event = r && (await getEventById(r.eventId));
  const allowed = event && canManageBoard(me, event);
  const person = r && allowed ? await getUser(r.userId) : null;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        {!r || !event ? (
          <p className="text-g-red">This ticket isn&apos;t valid. It may have been cancelled.</p>
        ) : !allowed || !person ? (
          <p>Only admins and this event&apos;s lead can check people in.</p>
        ) : (
          <div className="space-y-4 rounded-3xl bg-surface p-8 ring-1 ring-ink/5">
            <p className="text-sm text-ink/60">{event.title}</p>
            <h1 className="text-2xl font-semibold">{person.name}</h1>
            {r.teamName && <p className="text-sm text-ink/60">Team {r.teamName}</p>}
            {r.checkedInAt ? (
              <p className="font-medium text-success">Checked in {formatDateTime(r.checkedInAt.toISOString())}</p>
            ) : r.status === "held" ? (
              <p className="text-g-red">Not paid yet.</p>
            ) : (
              <>
                {r.status === "waitlist" && <p className="text-sm text-g-red">On the waitlist. Check in only if there is room.</p>}
                <ActionButton action={checkInAttendee.bind(null, r.id)}>Check in</ActionButton>
              </>
            )}
            <Link href={`/events/${event.slug}/attendees`} className="block text-sm text-g-blue hover:underline">
              All attendees
            </Link>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
