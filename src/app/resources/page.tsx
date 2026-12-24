import { Suspense } from "react";
import { connection } from "next/server";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { listResources } from "@/lib/db/content";
import { isDbConfigured } from "@/lib/db/firestore";
import { listPublicEvents } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Resources · ${site.chapter}` };

export default function ResourcesPage(props: PageProps<"/resources">) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Resources</h1>
        <p className="mt-2 text-sm text-ink/60">Slides, recordings and links from the club.</p>
        <Suspense fallback={<p className="mt-10 text-sm text-ink/50">Loading…</p>}>
          <List searchParams={props.searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/resources">["searchParams"] }) {
  await connection();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().toLowerCase().slice(0, 80) : "";
  const [saved, lists] = isDbConfigured() ? await Promise.all([listResources(), listPublicEvents()]) : [[], { upcoming: [], past: [] }];
  const events = [...lists.upcoming, ...lists.past];
  const all = [
    ...saved.map((r) => ({ key: r.id, title: r.title, url: r.url, topic: r.topic })),
    ...events.flatMap((e) =>
      [
        { url: e.slidesUrl, what: "Slides" },
        { url: e.recordingUrl, what: "Recording" },
      ]
        .filter((x) => x.url)
        .map((x) => ({ key: `${e.id}-${x.what}`, title: `${x.what}: ${e.title}`, url: x.url, topic: e.kind as string }))
    ),
  ];
  const found = all.filter((r) => `${r.title} ${r.topic}`.toLowerCase().includes(query));
  return (
    <>
      <form className="mt-6 flex gap-2">
        <input name="q" defaultValue={query} placeholder="Search by title or topic" aria-label="Search resources" className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]" />
        <button className="rounded-full bg-ink px-5 text-sm font-medium text-surface">Search</button>
      </form>
      <ul className="mt-6 divide-y divide-ink/5">
        {found.length === 0 && <li className="py-4 text-sm text-ink/50">Nothing found.</li>}
        {found.map((r) => (
          <li key={r.key} className="flex items-baseline justify-between gap-3 py-3">
            <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-medium text-g-blue hover:underline">
              {r.title}
            </a>
            {r.topic && <span className="text-xs text-ink/50">{r.topic}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
