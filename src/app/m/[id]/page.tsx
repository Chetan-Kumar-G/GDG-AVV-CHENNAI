import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import Avatar from "@/components/portal/Avatar";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { MemberCard } from "@/components/showcase";
import { isDbConfigured } from "@/lib/db/firestore";
import { findPortfolio } from "@/lib/db/portfolio";
import { getUser } from "@/lib/db/users";
import { portfolioData } from "@/lib/portfolio-data";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/time";

// The person decides who gets the link, so search engines stay out.
export const metadata = { title: `Portfolio · ${site.chapter}`, robots: { index: false, follow: false } };

export default function PortfolioPage(props: PageProps<"/m/[id]">) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
          <Content params={props.params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

function Block({ title, show, children }: { title: string; show: number; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ul className="space-y-3">{children}</ul>
    </section>
  );
}

const out = { target: "_blank", rel: "noopener noreferrer nofollow", className: "text-g-blue hover:underline" };

async function Content({ params }: { params: PageProps<"/m/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  if (!isDbConfigured() || !/^[0-9a-f]{16}$/.test(id)) notFound();
  const page = await findPortfolio(id);
  const user = page && (await getUser(page.userId));
  if (!user || user.status !== "active") notFound();
  const { attended, served, hackathons, ctf, projects } = await portfolioData(user.id);
  const links = ([["GitHub", user.social?.github], ["LinkedIn", user.social?.linkedin], ["Website", user.social?.website]] as const).filter(([, href]) => href);
  return (
    <>
      <header className="flex flex-col items-center gap-3 text-center">
        {user.avatarUrl ? (
          <MemberCard name={user.name} title={user.role === "guest" ? site.chapter : user.designation} photo={user.avatarUrl} />
        ) : (
          <Avatar name={user.name} size={112} />
        )}
        <h1 className={user.avatarUrl ? "sr-only" : "text-3xl font-semibold tracking-tight"}>{user.name}</h1>
        <p className="text-sm text-ink/60">
          {[user.role === "guest" ? "" : user.designation, user.branch, user.year, site.chapter].filter(Boolean).join(" · ")}
        </p>
        {user.bio && <p className="max-w-xl whitespace-pre-line">{user.bio}</p>}
        {user.skills?.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2 text-sm">
            {user.skills.map((s) => (
              <li key={s} className="rounded-full bg-g-blue/10 px-3 py-1">
                {s}
              </li>
            ))}
          </ul>
        )}
        {links.length > 0 && (
          <p className="flex gap-4 text-sm">
            {links.map(([name, href]) => (
              <a key={name} href={href} {...out}>
                {name} →
              </a>
            ))}
          </p>
        )}
      </header>

      <Block title="Hackathons" show={hackathons.length}>
        {hackathons.map((h) => (
          <li key={h.event.id}>
            <p className="font-medium">
              {h.place ? `#${h.place} · ` : ""}
              {h.entry.title}
            </p>
            <p className="text-sm text-ink/60">
              <Link href={`/events/${h.event.slug}`} className="hover:underline">
                {h.event.title}
              </Link>
              {" · "}
              {h.entry.teamName}
            </p>
          </li>
        ))}
      </Block>
      <Block title="Projects" show={projects.length}>
        {projects.map((p) => (
          <li key={p.id}>
            <p className="font-medium">{p.title}</p>
            <p className="text-sm text-ink/70">{p.summary}</p>
            <p className="flex gap-4 text-sm">
              {p.url && (
                <a href={p.url} {...out}>
                  Live →
                </a>
              )}
              {p.repoUrl && (
                <a href={p.repoUrl} {...out}>
                  Code →
                </a>
              )}
            </p>
          </li>
        ))}
      </Block>
      <Block title="Capture the flag" show={ctf.length}>
        {ctf.map((c) => (
          <li key={c.name}>
            <p className="font-medium">{c.name}</p>
            <p className="text-sm text-ink/60">
              #{c.place} of {c.of} teams · {c.score} points · {c.team}
            </p>
          </li>
        ))}
      </Block>
      <Block title="Certificates" show={served.length + attended.length}>
        {[...served, ...attended.map((a) => ({ ...a, role: "Attendee" }))].map((c) => (
          <li key={c.certificateId} className="flex flex-wrap items-baseline justify-between gap-2">
            <span>
              <span className="font-medium">{c.event.title}</span>
              <span className="text-sm text-ink/60">
                {" "}
                · {c.role} · {formatDate(c.event.startsAt)}
              </span>
            </span>
            <Link href={`/certificate/${c.certificateId}`} className="text-sm text-g-blue hover:underline">
              Verify →
            </Link>
          </li>
        ))}
      </Block>
      {!attended.length && !served.length && !hackathons.length && !projects.length && !ctf.length && (
        <p className="mt-8 text-center text-sm text-ink/50">Nothing to show yet.</p>
      )}
    </>
  );
}
