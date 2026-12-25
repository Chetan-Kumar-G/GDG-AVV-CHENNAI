import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { giveWinnerCerts, scoreProject } from "@/app/actions/judging";
import ActionButton from "@/components/portal/ActionButton";
import { eventEnd } from "@/lib/events";
import { canManageBoard } from "@/lib/events-data";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import { Field } from "@/components/portal/ui";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listScores, listSubmissions } from "@/lib/db/extras";
import { MAX_MARK, rank } from "@/lib/judging";
import { eventForSlug, judgingRole } from "@/lib/judging-access";
import { site } from "@/lib/site";

export const metadata = { title: `Judging · ${site.chapter}`, robots: { index: false } };

export default function JudgePage(props: PageProps<"/events/[slug]/judge">) {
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

async function Content({ params }: { params: PageProps<"/events/[slug]/judge">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await eventForSlug(slug);
  if (!event) notFound();
  const role = await judgingRole(event, me);
  if (!role.judge) notFound();
  const [projects, scores] = await Promise.all([listSubmissions(event.id), listScores(event.id)]);
  const rows = rank(projects.filter((p) => p.title), scores);
  return (
    <>
      <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
        ← {event.title}
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Judging</h1>
      <p className="mt-2 text-sm text-ink/60">
        Mark each line from 0 to {MAX_MARK}. {role.published ? "Results are out, so scores are locked." : "The standings below are visible to judges only."}
      </p>
      {role.published && canManageBoard(me, event) && eventEnd(event) <= new Date() && rows.some((p) => p.place) && (
        <div className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <p className="mb-3 text-sm text-ink/60">Give everyone on the top three teams a certificate for their place.</p>
          <ActionButton action={giveWinnerCerts.bind(null, event.id)}>Give winner certificates</ActionButton>
        </div>
      )}
      {!rows.length && <p className="mt-6 text-sm text-ink/50">No projects yet.</p>}
      {rows.map((p) => {
        const mine = scores.find((s) => s.teamKey === p.teamKey && s.userId === me.id);
        return (
          <section key={p.teamKey} className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold">{p.title}</h2>
              <span className="text-sm text-ink/60">{p.average === null ? "Not scored yet" : `#${p.place} · ${p.average} average from ${p.judges}`}</span>
            </div>
            <p className="text-sm text-ink/50">{p.teamName}</p>
            <p className="mt-3 whitespace-pre-line">{p.about}</p>
            <p className="mt-3 flex flex-wrap gap-4 text-sm">
              {([["Live demo", p.url], ["Code", p.repoUrl], ["Video", p.demoUrl]] as const).map(
                ([name, href]) =>
                  href && (
                    <a key={name} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-g-blue hover:underline">
                      {name} →
                    </a>
                  )
              )}
            </p>
            {role.published ? null : role.teamKey === p.teamKey ? (
              <p className="mt-4 text-sm text-ink/60">This is your team, so you can&apos;t score it.</p>
            ) : (
              <div className="mt-4 border-t border-ink/10 pt-4">
                <SimpleForm action={scoreProject.bind(null, event.id, p.teamKey)} label={mine ? "Update score" : "Save score"}>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {role.extras.criteria.map((c, i) => (
                      <Field key={c} label={c} name={`mark${i}`} type="number" min={0} max={MAX_MARK} step={1} required defaultValue={mine?.marks[i]} />
                    ))}
                  </div>
                </SimpleForm>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
