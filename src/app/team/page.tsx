import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/db/firestore";
import { listTeam } from "@/lib/db/users";
import { toMember, type Member } from "@/lib/members";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import Avatar from "@/components/portal/Avatar";
import IntroVideo from "@/components/IntroVideo";
import { MemberCard, TeamCard } from "@/components/showcase";
import { site } from "@/lib/site";

export const metadata = { title: `Team · ${site.chapter}`, description: `The people behind ${site.chapter}.` };

export default function TeamPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="font-mono text-sm text-g-blue">{"<team />"}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">Meet the team</h1>
        <p className="mt-3 max-w-xl text-ink/60">The students who run {site.chapter} at {site.college}.</p>
        <Suspense fallback={<p className="mt-12 text-sm text-ink/50">Loading the team…</p>}>
          <Members />
        </Suspense>
        <section aria-label="About the programme" className="mx-auto mt-16 max-w-3xl">
          <h2 className="mb-5 text-center text-2xl font-semibold tracking-tight">More about the programme</h2>
          <IntroVideo other />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function Members() {
  await connection();
  if (!isDbConfigured()) {
    return <p className="mt-12 text-sm text-ink/50">The team list will appear here once the database is connected.</p>;
  }

  let members: Member[];
  try {
    members = (await listTeam()).map((u) => toMember({ ...u, email: "" }));
  } catch (err) {
    console.error("[team]", err);
    return <p className="mt-12 text-sm text-ink/50">Couldn&apos;t load the team right now. Please try again shortly.</p>;
  }

  if (members.length === 0) return <p className="mt-12 text-sm text-ink/50">No team members yet.</p>;

  return (
    <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {members.map((m) => (
        <li key={m.id}>
          <TeamCard>
          {m.avatarUrl ? (
            <div className="flex flex-col items-center">
              <h2 className="sr-only">{m.name}</h2>
              <MemberCard name={m.name} title={m.team ? `${m.designation} · ${m.team}` : m.designation} photo={m.avatarUrl} />
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Avatar name={m.name} size={60} />
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{m.name}</h2>
                <p className="text-sm text-ink/60">
                  {m.designation}
                  {m.team ? ` · ${m.team}` : ""}
                </p>
              </div>
            </div>
          )}
          {m.bio && <p className="mt-4 text-sm text-ink/75">{m.bio}</p>}
          {m.skills.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {m.skills.map((s) => (
                <li key={s} className="rounded-full bg-paper px-2.5 py-1 text-xs">
                  {s}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto flex gap-3 pt-4 text-sm">
            {m.social.github && <SocialLink href={m.social.github}>GitHub</SocialLink>}
            {m.social.linkedin && <SocialLink href={m.social.linkedin}>LinkedIn</SocialLink>}
            {m.social.website && <SocialLink href={m.social.website}>Website</SocialLink>}
          </div>
          </TeamCard>
        </li>
      ))}
    </ul>
  );
}

function SocialLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-g-blue hover:underline">
      {children}
    </a>
  );
}
