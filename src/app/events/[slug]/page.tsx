import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/db/firestore";
import { getPublicEvent } from "@/lib/events-data";
import { eventEnd, KIND_COLORS, questionsOpen } from "@/lib/events";
import RsvpPanel from "@/components/portal/RsvpPanel";
import AddToCalendar from "@/components/portal/AddToCalendar";
import { formatDateTime } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/links";
import ShareButton from "@/components/portal/ShareButton";
import { youtubeEmbed } from "@/lib/embeds";

// What WhatsApp, Discord and others show when someone shares the link.
export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const e = isDbConfigured() ? await getPublicEvent(slug).catch(() => null) : null;
  if (!e) return { title: `Event · ${site.chapter}` };
  const title = `${e.title} · ${site.chapter}`;
  const description = [formatDateTime(e.startsAt), e.venue, e.status === "cancelled" ? "Cancelled" : e.summary].filter(Boolean).join(" · ");
  const images = [e.posterUrl || "/icon-512.png"];
  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title,
    description,
    openGraph: { title, description, images, type: "website", siteName: site.chapter },
    twitter: { card: e.posterUrl ? "summary_large_image" : "summary", title, description, images },
  };
}

export default function EventPage(props: PageProps<"/events/[slug]">) {
  return (
    <>
      <PortalHeader />
      <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading event…</p>}>
        <Content params={props.params} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]">["params"] }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { slug } = await params;
  const e = await getPublicEvent(slug);
  if (!e) notFound(); // drafts are not public
  const color = KIND_COLORS[e.kind];
  const past = eventEnd(e) < new Date();
  const videos = [...new Set(e.videoUrls.map(youtubeEmbed).filter((v) => v !== null))];

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link href="/events" className="text-sm text-ink/60 hover:text-ink">
        ← All events
      </Link>
      {e.posterUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL
        <img src={e.posterUrl} alt="" referrerPolicy="no-referrer" className="mt-6 aspect-[2/1] w-full rounded-3xl object-cover" />
      )}
      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full px-3 py-1 font-medium" style={{ background: `${color}1a`, color }}>
          {e.kind}
        </span>
        {e.status === "cancelled" && <span className="rounded-full bg-g-red/10 px-3 py-1 font-medium text-g-red">Cancelled</span>}
        {past && e.status !== "cancelled" && <span className="rounded-full bg-ink/5 px-3 py-1 text-ink/60">Past event</span>}
      </div>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{e.title}</h1>
      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-2xl bg-surface p-4 ring-1 ring-ink/5">
          <dt className="text-ink/50">When</dt>
          <dd className="mt-1 font-medium">
            {formatDateTime(e.startsAt)}
            {e.endsAt && <span className="block font-normal text-ink/60">until {formatDateTime(e.endsAt)}</span>}
          </dd>
        </div>
        <div className="rounded-2xl bg-surface p-4 ring-1 ring-ink/5">
          <dt className="text-ink/50">Where</dt>
          <dd className="mt-1 font-medium">{e.venue || "To be announced"}</dd>
        </div>
      </dl>
      {e.registrationUrl && !past && e.status !== "cancelled" && (
        <a
          href={e.registrationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface hover:bg-ink/90"
        >
          Register →
        </a>
      )}
      <Suspense fallback={null}>
        <RsvpPanel event={e} />
      </Suspense>
      {!past && e.status !== "cancelled" && <ShareButton title={e.title} text={`${e.title}\n${formatDateTime(e.startsAt)}${e.venue ? ` · ${e.venue}` : ""}`} />}
      {!past && e.status !== "cancelled" && (
        <div className="mt-6">
          <AddToCalendar event={e} />
          <Link href={`/events/${e.slug}/volunteers`} className="mt-3 inline-block text-sm text-g-blue hover:underline">
            Club members: volunteer at this event →
          </Link>
        </div>
      )}
      {e.status !== "cancelled" && !past && (
        // A full page load, so the stage page's own security settings apply.
        <a href={`/events/${e.slug}/stage`} className="mt-4 mr-4 inline-block text-sm text-g-blue hover:underline">
          Stage screen: timer, wheel, slides and music →
        </a>
      )}
      {e.status !== "cancelled" && questionsOpen(e) && (
        <Link href={`/events/${e.slug}/questions`} className="mt-4 inline-block text-sm text-g-blue hover:underline">
          Ask or vote on questions for this event →
        </Link>
      )}
      {e.summary && <p className="mt-8 text-lg text-ink/80">{e.summary}</p>}
      {e.description && <div className="mt-4 whitespace-pre-line leading-relaxed text-ink/75">{e.description}</div>}
      {videos.length > 0 && (
        <section className="mt-10 grid gap-4" aria-label="Videos">
          {videos.map((src, i) => (
            <iframe
              key={src}
              src={src}
              title={`${e.title}: video ${i + 1}`}
              loading="lazy"
              allow="encrypted-media; fullscreen; picture-in-picture"
              className="aspect-video w-full rounded-3xl bg-black"
            />
          ))}
        </section>
      )}
      {past && (e.recap || e.slidesUrl || e.recordingUrl || e.photoUrls.length > 0) && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">How it went</h2>
          {e.recap && <div className="mt-3 whitespace-pre-line leading-relaxed text-ink/75">{e.recap}</div>}
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {e.slidesUrl && (
              <a href={e.slidesUrl} target="_blank" rel="noopener noreferrer" className="text-g-blue hover:underline">
                Slides →
              </a>
            )}
            {e.recordingUrl && (
              <a href={e.recordingUrl} target="_blank" rel="noopener noreferrer" className="text-g-blue hover:underline">
                Recording →
              </a>
            )}
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {e.photoUrls.map((url, i) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL */}
                  <img src={url} alt={`Photo ${i + 1} from ${e.title}`} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full rounded-2xl object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
