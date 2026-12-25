import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { checkInByCode } from "@/app/actions/rsvp";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import TicketScanner from "@/components/portal/TicketScanner";
import { requireMember } from "@/lib/auth/dal";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Scan tickets · ${site.chapter}` };

export default function ScanPage(props: PageProps<"/events/[slug]/scan">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading scanner…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/scan">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-md px-4 py-10">
        <Link href={`/events/${event.slug}/attendees`} className="text-sm text-ink/60 hover:text-ink">
          ← Attendees
        </Link>
        <h1 className="mb-5 mt-3 text-2xl font-semibold tracking-tight">Scan tickets: {event.title}</h1>
        <TicketScanner check={checkInByCode.bind(null, event.id)} kind="ticket" />
      </main>
      <SiteFooter />
    </>
  );
}
