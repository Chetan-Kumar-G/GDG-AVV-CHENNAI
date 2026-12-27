import Avatar from "@/components/portal/Avatar";
import { linesOf, parseSpeakers } from "@/lib/brand";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { after, connection } from "next/server";
import Countdown from "@/components/Countdown";
import NotifyToggle from "@/components/loop/NotifyToggle";
import { resultsOut } from "@/lib/countdown";
import { announceResults } from "@/lib/notify";
import { pushPublicKey } from "@/lib/push";
import { isDbConfigured } from "@/lib/db/firestore";
import { getPublicEvent } from "@/lib/events-data";
import { eventEnd, KIND_COLORS, questionsOpen, type ClubEvent } from "@/lib/events";
import { DAY_PLANS, isDayPlan, parseSchedule } from "@/lib/dayplan";
import RsvpPanel from "@/components/portal/RsvpPanel";
import { PhotoCarousel } from "@/components/showcase";
import Snacks from "@/components/portal/Snacks";
import EventLive from "@/components/portal/EventLive";
import EventExtras from "@/components/portal/EventExtras";
import AddToCalendar from "@/components/portal/AddToCalendar";
import { formatDateTime } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/links";
import ShareButton from "@/components/portal/ShareButton";
import Markdown from "@/components/Markdown";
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
  const started = new Date(e.startsAt) <= new Date();
  // The first visit after the reveal tells the followers; once only.
  if (e.status === "published" && resultsOut(e.resultsAt) && !e.resultsNotified) after(() => announceResults(e.id));
  const videos = [...new Set(e.videoUrls.map(youtubeEmbed).filter((v) => v !== null))];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href="/events" className="text-sm text-ink/60 hover:text-ink">
        ← All events
      </Link>
      {e.posterUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL
        <img src={e.posterUrl} alt="" referrerPolicy="no-referrer" className="mt-6 aspect-[2/1] w-full rounded-3xl object-cover" />
      )}
      <header className="relative mt-6 overflow-hidden rounded-[2rem] bg-surface p-6 ring-1 ring-ink/5 sm:p-10">
        <div className="pointer-events-none absolute inset-0 opacity-25" aria-hidden="true" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${color}, transparent 60%)` }} />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full px-3 py-1 font-medium" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
              {e.kind}
            </span>
            {e.status === "cancelled" && <span className="rounded-full bg-g-red/10 px-3 py-1 font-medium text-g-red">Cancelled</span>}
            {past && e.status !== "cancelled" && <span className="rounded-full bg-ink/5 px-3 py-1 text-ink/60">Past event</span>}
          </div>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{e.title}</h1>
          {e.summary && <p className="mt-4 max-w-2xl text-lg text-ink/75">{e.summary}</p>}
        </div>
      </header>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <aside className="space-y-3 lg:sticky lg:top-24 lg:order-2" aria-label="Event details">
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-1">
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
              {(e.room || e.floor) && <dd className="text-ink/70">{[e.room && `Room ${e.room}`, e.floor && `Floor: ${e.floor}`].filter(Boolean).join(" · ")}</dd>}
            </div>
          </dl>
          {isDayPlan(e.dayPlan) && (
            <div className={`mt-3 rounded-2xl p-4 text-sm ${e.dayPlan === "home" ? "bg-g-green/10" : "bg-g-yellow/15"}`}>
              <p className="font-medium">🚌 {DAY_PLANS[e.dayPlan]}</p>
              {(e.busArrives || e.busLeaves) && (
                <p className="mt-1 text-ink/70">{[e.busArrives && `Buses get in at ${e.busArrives}`, e.busLeaves && `last bus leaves at ${e.busLeaves}`].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          )}
          {/* Anyone can follow until there is nothing left to hear about. */}
          {e.status === "published" && pushPublicKey() && (!past || (e.resultsAt && !resultsOut(e.resultsAt))) && (
            <div className="">
              <NotifyToggle publicKey={pushPublicKey()} eventId={e.id} label="Notify me about this event" />
            </div>
          )}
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
          <div className="[&>*]:mr-4">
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
          </div>
        </aside>
        <div className="min-w-0 *:first:mt-0 lg:order-1">
          {parseSchedule(e.schedule).length > 0 && (
            <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
              <h2 className="text-2xl font-semibold">Schedule</h2>
              <ul className="mt-3 divide-y divide-ink/5">
                {parseSchedule(e.schedule).map((i, n) => (
                  <li key={n} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
                    <span className="w-28 shrink-0 text-sm text-ink/60">{i.when}</span>
                    <span className="min-w-0 flex-1 font-medium">{i.what}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs ${i.anywhere ? "bg-g-green/10" : "bg-g-blue/10"}`}>{i.anywhere ? "Join from anywhere" : "On campus"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {e.status === "published" && !started && (
            <Countdown to={e.startsAt} label="Starts in" spoken={`Starts ${formatDateTime(e.startsAt)}`} color={color} />
          )}
          {e.status === "published" && started && !past && (
            <Countdown to={eventEnd(e).toISOString()} label="Happening now · ends in" spoken={`Ends ${formatDateTime(eventEnd(e).toISOString())}`} color="#34A853" />
          )}
          {e.status === "published" && e.resultsAt && !resultsOut(e.resultsAt) && (
            <Countdown to={e.resultsAt} label="Results announced in" spoken={`Results are announced ${formatDateTime(e.resultsAt)}`} color="#F9AB00" />
          )}
          {e.status !== "cancelled" && e.results && (
            <section className="mt-6 rounded-3xl bg-g-yellow/10 p-6 ring-1 ring-g-yellow/40">
              <h2 className="mb-3 text-2xl font-semibold">🏆 Results</h2>
              <Markdown text={e.results} />
            </section>
          )}
          {e.status === "published" && (
            <Suspense fallback={null}>
              <EventLive event={e} started={started} over={past} />
            </Suspense>
          )}
          <Suspense fallback={null}>
            <RsvpPanel event={e} />
          </Suspense>
          <Suspense fallback={null}>
            <EventExtras event={e} />
            {e.status === "published" && <Snacks event={e} over={past} />}
          </Suspense>
          {e.description && (
            <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
              <h2 className="mb-3 text-2xl font-semibold">About this event</h2>
              <Markdown text={e.description} />
            </section>
          )}
          <People event={e} />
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
              {e.recap && <Markdown text={e.recap} className="mt-3" />}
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
              {e.photoUrls.length >= 3 && <PhotoCarousel photos={e.photoUrls.slice(0, 8).map((src, i) => ({ src, alt: `Photo ${i + 1} from ${e.title}` }))} />}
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
        </div>
      </div>
    </main>
  );
}

/** Who is speaking, who it's for, what you'll learn and what to bring. */
function People({ event }: { event: ClubEvent }) {
  const speakers = parseSpeakers(event.speakers);
  const lists = [
    ["You'll leave with", linesOf(event.takeaways)],
    ["Bring or set up", linesOf(event.prerequisites)],
  ] as const;
  const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";
  return (
    <>
      {speakers.length > 0 && (
        <section className={card}>
          <h2 className="text-2xl font-semibold">Speakers</h2>
          <ul className="mt-4 space-y-4">
            {speakers.map((s) => (
              <li key={s.name + s.talk} className="flex gap-4">
                <Avatar name={s.name} url={s.photo || undefined} size={56} />
                <div className="min-w-0">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-ink/60">{s.title}</p>
                  <p className="mt-1">{s.talk}</p>
                  {s.bio && <p className="mt-1 text-sm text-ink/70">{s.bio}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(event.audience || lists.some(([, items]) => items.length)) && (
        <section className={card}>
          {event.audience && (
            <>
              <h2 className="text-2xl font-semibold">Who it&apos;s for</h2>
              <p className="mt-2">{event.audience}</p>
            </>
          )}
          {lists.map(
            ([title, items]) =>
              items.length > 0 && (
                <div key={title} className="mt-5 first:mt-0">
                  <h3 className="font-semibold">{title}</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-ink/80">
                    {items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </section>
      )}
    </>
  );
}
