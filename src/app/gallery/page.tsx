import { listApproved, wallPath } from "@/lib/db/wall";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { PhotoDome } from "@/components/showcase";
import { isDbConfigured } from "@/lib/db/firestore";
import { listPublicEvents } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Gallery · ${site.chapter}` };

export default function GalleryPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Gallery</h1>
        <p className="mt-2 text-sm text-ink/60">Photos from our events.</p>
        <Suspense fallback={<p className="mt-10 text-sm text-ink/50">Loading photos…</p>}>
          <Photos />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Photos() {
  await connection();
  const lists = isDbConfigured() ? await listPublicEvents() : { upcoming: [], past: [] };
  const wall = isDbConfigured() ? await listApproved() : [];
  const events = [...lists.upcoming, ...lists.past]
    .map((e) => ({ ...e, photoUrls: [...e.photoUrls, ...wall.filter((p) => p.eventId === e.id).map((p) => wallPath(p.id))] }))
    .filter((e) => e.photoUrls.length > 0);
  if (!events.length) return <p className="mt-10 text-sm text-ink/50">No photos yet. They appear here when added to an event.</p>;
  const all = events.flatMap((e) => e.photoUrls.map((src, i) => ({ src, alt: `${e.title}, photo ${i + 1}` })));
  // A globe with only a few pictures is mostly repeats.
  const dome = all.length >= 5 && <PhotoDome key="dome" photos={all.slice(0, 60)} />;
  return [dome, ...events.map((e) => (
    <section key={e.id} className="mt-10">
      <h2 className="text-lg font-semibold">
        <Link href={`/events/${e.slug}`} className="hover:underline">
          {e.title}
        </Link>
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {e.photoUrls.map((url, i) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL */}
              <img src={url} alt={`${e.title}, photo ${i + 1}`} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full rounded-2xl object-cover" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  ))];
}
