import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import DeckViewer from "@/components/brand/DeckViewer";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireMember } from "@/lib/auth/dal";
import { linesOf, parseSpeakers } from "@/lib/brand";
import { parseSchedule } from "@/lib/dayplan";
import { getWifi } from "@/lib/db/access";
import { buildDeck } from "@/lib/deck";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Slides and posters · ${site.chapter}`, robots: { index: false } };

type Props = PageProps<"/events/[slug]/slides">;

export default function SlidesPage(props: Props) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Building slides…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  const withWifi = (await searchParams).wifi === "1";
  const qr = (path: string) => (siteUrl ? QRCode.toDataURL(`${siteUrl}${path}`, { width: 640, margin: 1 }) : Promise.resolve(undefined));
  const [wifi, questionsQr, eventQr] = await Promise.all([
    withWifi ? getWifi(event.id) : undefined,
    qr(`/events/${event.slug}/questions`),
    qr(`/events/${event.slug}`),
  ]);

  const speakers = parseSpeakers(event.speakers);
  const deck = buildDeck({
    ...event,
    when: formatDateTime(event.startsAt),
    venue: [event.venue, event.room].filter(Boolean).join(", "),
    chapter: site.chapter,
    college: site.college,
    speakers,
    agenda: parseSchedule(event.schedule),
    takeaways: linesOf(event.takeaways),
    prerequisites: linesOf(event.prerequisites),
    rules: linesOf(event.rules),
    wifi,
    questionsQr,
    eventQr,
  });
  const missing = [!speakers.length && "speakers", !event.takeaways && "takeaways", !event.schedule && "agenda", !event.audience && "who it's for"].filter(Boolean);

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Slides and posters</h1>
        <p className="mt-2 text-sm text-ink/60">Made from this event&apos;s details. Save the event again after an edit and reload this page.</p>
        {missing.length > 0 && (
          <p className="mt-3 rounded-2xl bg-g-yellow/15 p-4 text-sm">
            Some slides are left out because these are empty: {missing.join(", ")}. An admin can add them by editing the event.
          </p>
        )}
        <p className="mt-3 text-sm">
          <Link href={withWifi ? `/events/${event.slug}/slides` : `/events/${event.slug}/slides?wifi=1`} className="text-g-blue hover:underline">
            {withWifi ? "Remove the Wi-Fi slide" : "Add a Wi-Fi slide (shows the password)"}
          </Link>
        </p>
        <DeckViewer talk={deck.talk} posters={deck.posters} fileName={event.slug} />
      </main>
      <SiteFooter />
    </>
  );
}
