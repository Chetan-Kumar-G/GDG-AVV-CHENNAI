import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { disqualify, removeChallenge, removeContest } from "@/app/actions/ctf";
import { ChallengeForm, ContestForm } from "@/components/ctf/forms";
import ActionButton from "@/components/portal/ActionButton";
import { requireAdmin } from "@/lib/auth/dal";
import { CATEGORIES, type Challenge } from "@/lib/ctf";
import { getContest, listChallenges, listLog, listTeams } from "@/lib/db/ctf";
import { isId } from "@/lib/db/ids";
import { site } from "@/lib/site";
import { formatDateTime, toDateTimeInput } from "@/lib/time";

export const metadata = { title: `Organise CTF · ${site.chapter}` };

export default function OrganiseContest({ params }: PageProps<"/ctf/admin/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

const card = "rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

/** What the edit form needs. The stored flag stays on the server. */
const editable = ({ title, category, description, links, hints, writeup, points, minPoints, decay, visible, fileName }: Challenge) => ({
  title, category, description, writeup, points, minPoints, decay, visible, fileName,
  links: links.join("\n"),
  hints: hints.map((h) => `${h.cost} | ${h.text}`).join("\n"),
});

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const contest = isId(id) ? await getContest(id) : null;
  if (!contest) notFound();
  const [challenges, teams, log] = await Promise.all([listChallenges(id), listTeams(id), listLog(id)]);
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const challengeName = new Map(challenges.map((c) => [c.id, c.title]));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm">
          <Link href="/ctf/admin" className="text-g-blue underline">
            ← All contests
          </Link>
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{contest.title}</h1>
        <p className="mt-2 flex gap-4 text-sm">
          <Link href={`/ctf/${id}`} className="text-g-blue underline">
            Player view
          </Link>
          <Link href={`/ctf/${id}/scoreboard`} className="text-g-blue underline">
            Live scoreboard
          </Link>
        </p>
      </div>

      <details className={card}>
        <summary className="cursor-pointer font-semibold">Contest settings</summary>
        <div className="mt-4 space-y-4">
          <ContestForm
            id={id}
            values={{ ...contest, startsAt: toDateTimeInput(contest.startsAt.toISOString()), endsAt: toDateTimeInput(contest.endsAt.toISOString()) }}
          />
          <ActionButton action={removeContest.bind(null, id)} variant="danger" confirmText="Delete this contest, its challenges, teams and scores?">
            Delete contest
          </ActionButton>
        </div>
      </details>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Challenges ({challenges.length})</h2>
        <details className={card} open={challenges.length === 0}>
          <summary className="cursor-pointer font-semibold">+ Add a challenge</summary>
          <div className="mt-4">
            {/* Keyed by the count, so it empties once the new challenge is in the list. */}
            <ChallengeForm key={challenges.length} ctfId={id} id={null} categories={CATEGORIES} />
          </div>
        </details>
        {/* The stored flag stays on the server. */}
        {challenges.map((c) => (
          <details key={c.id} className={card}>
            <summary className="cursor-pointer">
              <span className="font-mono text-xs text-g-green">{c.category}</span> {c.title}
              <span className="text-sm text-ink/50">
                {" "}
                · {c.points} pts{c.visible ? "" : " · hidden"}
              </span>
            </summary>
            <div className="mt-4 space-y-4">
              <ChallengeForm
                ctfId={id}
                id={c.id}
                categories={CATEGORIES}
                values={editable(c)}
              />
              <ActionButton action={removeChallenge.bind(null, id, c.id)} variant="light" confirmText="Delete this challenge?">
                Delete challenge
              </ActionButton>
            </div>
          </details>
        ))}
      </section>

      <section className={card}>
        <h2 className="mb-3 text-xl font-semibold">Teams ({teams.length})</h2>
        {teams.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/5 py-2 text-sm">
            <span>
              {t.name} · {t.memberIds.length} {t.banned && <b className="text-g-red">disqualified</b>}
            </span>
            <ActionButton action={disqualify.bind(null, id, t.id, !t.banned)} variant="light" confirmText={t.banned ? undefined : `Disqualify ${t.name}?`}>
              {t.banned ? "Reinstate" : "Disqualify"}
            </ActionButton>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="mb-1 text-xl font-semibold">Latest guesses</h2>
        <p className="mb-3 text-sm text-ink/50">The same wrong guess from two teams can mean they are sharing answers.</p>
        <div className="max-h-96 overflow-auto font-mono text-xs">
          {log.slice(0, 200).map((e) => (
            <p key={e.id} className="border-t border-ink/5 py-1.5">
              {formatDateTime(e.at.toISOString())} · {teamName.get(e.teamId) ?? "?"} · {challengeName.get(e.challengeId) ?? "?"} ·{" "}
              {e.correct ? <b className="text-g-green">correct</b> : e.guess}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
