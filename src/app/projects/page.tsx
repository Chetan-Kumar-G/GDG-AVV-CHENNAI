import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { approveProject, removeProject } from "@/app/actions/community";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { listProjects } from "@/lib/db/projects";
import { getUsersByIds } from "@/lib/db/users";
import { site } from "@/lib/site";
import ProjectForm from "./ProjectForm";

export const metadata = { title: `Projects · ${site.chapter}`, description: `Things built by ${site.chapter} members.` };

export default function ProjectsPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Projects</h1>
        <p className="mt-3 max-w-xl text-ink/60">Things our members have built.</p>
        <Suspense fallback={<p className="mt-10 text-sm text-ink/50">Loading projects…</p>}>
          <List />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function List() {
  await connection();
  if (!isDbConfigured()) return <p className="mt-10 text-sm text-ink/50">Projects will appear here once the database is connected.</p>;
  const [user, all] = await Promise.all([optionalUser(), listProjects()]);
  const admin = user?.role === "admin";
  const shown = all
    .filter((p) => p.status === "approved" || admin || p.ownerId === user?.id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const people = await getUsersByIds(shown.map((p) => p.ownerId));

  return (
    <>
      {shown.length === 0 && <p className="mt-10 text-sm text-ink/50">No projects yet. Be the first to share one.</p>}
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <li key={p.id} className="flex flex-col gap-3 rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
            {p.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- members paste any image URL
              <img src={p.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-video w-full rounded-2xl object-cover" />
            )}
            <h2 className="text-lg font-semibold">{p.title}</h2>
            <p className="text-sm text-ink/75">{p.summary}</p>
            <p className="text-xs text-ink/50">by {people.get(p.ownerId)?.name ?? "a former member"}</p>
            <div className="mt-auto flex gap-4 text-sm">
              {p.url && (
                <a href={p.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-g-blue hover:underline">
                  Open →
                </a>
              )}
              {p.repoUrl && (
                <a href={p.repoUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-g-blue hover:underline">
                  Code →
                </a>
              )}
            </div>
            {p.status === "pending" && <p className="text-xs font-medium text-g-red">Waiting for approval</p>}
            {p.status === "pending" && admin && <ActionButton action={approveProject.bind(null, p.id)}>Approve</ActionButton>}
            {(admin || p.ownerId === user?.id) && (
              <ActionButton action={removeProject.bind(null, p.id)} variant="light" confirmText={`Remove "${p.title}"?`}>
                Remove
              </ActionButton>
            )}
          </li>
        ))}
      </ul>

      <section className="mt-12 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
        <h2 className="mb-4 text-lg font-semibold">Share yours</h2>
        {user ? (
          <ProjectForm />
        ) : (
          <p className="text-sm text-ink/60">
            <Link href="/login" className="text-g-blue hover:underline">
              Sign in
            </Link>{" "}
            to share a project.
          </p>
        )}
      </section>
    </>
  );
}
