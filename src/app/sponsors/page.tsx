import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { listSponsors } from "@/lib/db/content";
import { isDbConfigured } from "@/lib/db/firestore";
import { site } from "@/lib/site";

export const metadata = { title: `Sponsors · ${site.chapter}` };

export default function SponsorsPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Sponsors</h1>
        <p className="mt-2 text-sm text-ink/60">
          The people who help make our events happen. Want to join them?{" "}
          <Link href="/contact" className="underline">
            Get in touch
          </Link>
          .
        </p>
        <Suspense fallback={<p className="mt-10 text-sm text-ink/50">Loading…</p>}>
          <List />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function List() {
  await connection();
  const sponsors = isDbConfigured() ? await listSponsors() : [];
  if (!sponsors.length) return <p className="mt-10 text-sm text-ink/50">No sponsors yet.</p>;
  return (
    <ul className="mt-8 grid gap-5 sm:grid-cols-3">
      {sponsors.map((s) => {
        const card = (
          <>
            {s.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- admins paste any image URL
              <img src={s.logoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-24 w-full rounded-2xl bg-white object-contain p-3" />
            )}
            <span className="mt-3 block font-semibold">{s.name}</span>
          </>
        );
        return (
          <li key={s.id} className="rounded-3xl bg-surface p-5 text-center ring-1 ring-ink/5">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer sponsored">
                {card}
              </a>
            ) : (
              card
            )}
          </li>
        );
      })}
    </ul>
  );
}
