import Link from "next/link";
import { Suspense } from "react";
import { GlitchBanner } from "@/components/showcase";
import { requireUser } from "@/lib/auth/dal";
import { phaseOf } from "@/lib/ctf";
import { listContests } from "@/lib/db/ctf";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Capture the flag · ${site.chapter}` };

export default function CtfHome() {
  return (
    <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireUser();
  const contests = (await listContests()).filter((c) => c.published || me.role === "admin");
  return (
    <>
      <GlitchBanner>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">Contests</h1>
        {me.role === "admin" && (
          <Link href="/ctf/admin" className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black">
            Organise
          </Link>
        )}
      </div>
      </GlitchBanner>
      {contests.length === 0 && <p className="mt-6 text-ink/60">No contest is scheduled yet. Check back soon.</p>}
      <ul className="mt-6 space-y-3">
        {contests.map((c) => (
          <li key={c.id}>
            <Link href={`/ctf/${c.id}`} className="block rounded-3xl bg-surface p-5 ring-1 ring-ink/5 hover:ring-g-green">
              <p className="font-mono text-xs uppercase text-g-green">{c.published ? phaseOf(c) : "draft"}</p>
              <p className="text-xl font-semibold">{c.title}</p>
              <p className="text-sm text-ink/60">
                {formatDateTime(c.startsAt.toISOString())} to {formatDateTime(c.endsAt.toISOString())}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
