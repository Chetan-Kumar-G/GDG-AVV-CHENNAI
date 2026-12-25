import Link from "next/link";
import { Suspense } from "react";
import { ContestForm } from "@/components/ctf/forms";
import { requireAdmin } from "@/lib/auth/dal";
import { listContests } from "@/lib/db/ctf";
import { site } from "@/lib/site";

export const metadata = { title: `Organise CTF · ${site.chapter}` };

export default function OrganisePage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdmin();
  const contests = await listContests();
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Organise</h1>
      {contests.length > 0 && (
        <ul className="mt-6 space-y-2">
          {contests.map((c) => (
            <li key={c.id}>
              <Link href={`/ctf/admin/${c.id}`} className="block rounded-2xl bg-surface px-4 py-3 ring-1 ring-ink/5 hover:ring-g-green">
                {c.title} <span className="text-sm text-ink/50">{c.published ? "published" : "draft"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
        <h2 className="mb-4 text-lg font-semibold">New contest</h2>
        <ContestForm id={null} />
      </section>
    </>
  );
}
