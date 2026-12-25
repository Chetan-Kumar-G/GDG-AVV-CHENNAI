import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { openHint, quitTeam } from "@/app/actions/ctf";
import { FlagForm, JoinTeamForm, NewTeamForm } from "@/components/ctf/forms";
import Live from "@/components/ctf/Live";
import Markdown from "@/components/Markdown";
import ActionButton from "@/components/portal/ActionButton";
import { requireUser } from "@/lib/auth/dal";
import { phaseOf, scoreboard } from "@/lib/ctf";
import { board } from "@/lib/ctf-board";
import { getContest, teamOf } from "@/lib/db/ctf";
import { isId } from "@/lib/db/ids";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Capture the flag · ${site.chapter}` };

export default function ContestPage({ params }: PageProps<"/ctf/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

const card = "rounded-3xl bg-surface p-5 ring-1 ring-ink/5";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const contest = isId(id) ? await getContest(id) : null;
  if (!contest || (!contest.published && me.role !== "admin")) notFound();

  const phase = phaseOf(contest);
  const [team, data] = await Promise.all([teamOf(id, me.id), board(id)]);
  // Challenges stay secret until the start, and during the contest are for players only.
  const open = phase === "ended" || (phase !== "upcoming" && Boolean(team));
  const { value, count } = scoreboard(data.teams, data.challenges, data.solves, data.unlocks);
  const solved = new Set(data.solves.filter((s) => s.teamId === team?.id).map((s) => s.challengeId));
  const opened = new Set(data.unlocks.filter((u) => u.teamId === team?.id).map((u) => `${u.challengeId}:${u.index}`));
  const challenges = open ? data.challenges.filter((c) => c.visible) : [];
  const categories = [...new Set(challenges.map((c) => c.category))];
  const answering = (phase === "running" || phase === "frozen") && Boolean(team) && !team!.banned;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">{contest.title}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {formatDateTime(contest.startsAt.toISOString())} to {formatDateTime(contest.endsAt.toISOString())}
          </p>
        </div>
        {phase === "upcoming" && <Live until={contest.startsAt.toISOString()} label="Starts in" />}
        {(phase === "running" || phase === "frozen") && <Live until={contest.endsAt.toISOString()} label="Time left" />}
        {phase === "ended" && <p className="font-mono text-sm text-ink/60">Contest over</p>}
      </div>
      <p className="mt-4">
        <Link href={`/ctf/${id}/scoreboard`} className="text-sm text-g-blue underline">
          Scoreboard →
        </Link>
      </p>
      {contest.notice && <p className="mt-4 rounded-2xl bg-g-yellow/15 px-4 py-3 text-sm">📣 {contest.notice}</p>}
      {contest.description && <Markdown text={contest.description} className="mt-6" />}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <details className={card} open={!team}>
          <summary className="cursor-pointer font-semibold">Rules</summary>
          <Markdown text={contest.rules} className="mt-3 text-sm" />
        </details>
        <section className={card}>
          {team ? (
            <div className="space-y-2 text-sm">
              <h2 className="text-lg font-semibold">{team.name}</h2>
              {team.banned && <p className="text-g-red">Disqualified. Speak to an organiser.</p>}
              <p>
                {team.memberIds.length} of {contest.teamSize} members · {solved.size} solved
              </p>
              {contest.teamSize > 1 && (
                <p>
                  Invite code: <code className="select-all rounded bg-ink/10 px-2 py-0.5">{team.code}</code>
                </p>
              )}
              {phase === "upcoming" && (
                <ActionButton action={quitTeam.bind(null, id)} variant="light" confirmText="Leave this team?">
                  Leave team
                </ActionButton>
              )}
            </div>
          ) : phase === "ended" ? (
            <p className="text-sm text-ink/60">You didn&apos;t take part. The challenges and writeups are below.</p>
          ) : (
            <div className="space-y-6">
              <NewTeamForm ctfId={id} solo={contest.teamSize === 1} />
              {contest.teamSize > 1 && <JoinTeamForm ctfId={id} />}
            </div>
          )}
        </section>
      </div>

      {categories.map((category) => (
        <section key={category} className="mt-10">
          <h2 className="mb-3 font-mono text-sm uppercase tracking-widest text-g-green">{category}</h2>
          <div className="space-y-3">
            {challenges
              .filter((c) => c.category === category)
              .map((c) => (
                <details key={c.id} className={`${card} ${solved.has(c.id) ? "!ring-2 !ring-g-green" : ""}`}>
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {solved.has(c.id) && "✅ "}
                      {c.title}
                    </span>
                    <span className="font-mono text-sm text-ink/60">
                      {value.get(c.id)} pts · {count.get(c.id) ?? 0} solves
                    </span>
                  </summary>
                  <div className="mt-4 space-y-4">
                    <Markdown text={c.description} />
                    <ul className="space-y-1 text-sm">
                      {c.fileName && (
                        <li>
                          <a href={`/ctf/file/${c.id}`} className="text-g-blue underline" download>
                            ⬇ {c.fileName}
                          </a>
                        </li>
                      )}
                      {c.links.map((l) => (
                        <li key={l}>
                          <a href={l} target="_blank" rel="noopener noreferrer" className="break-all text-g-blue underline">
                            {l} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                    {c.hints.map((h, i) =>
                      phase === "ended" || opened.has(`${c.id}:${i}`) ? (
                        <p key={i} className="rounded-xl bg-ink/5 px-3 py-2 text-sm">
                          💡 {h.text}
                        </p>
                      ) : answering ? (
                        <ActionButton key={i} action={openHint.bind(null, id, c.id, i)} variant="light" confirmText={h.cost ? `This hint costs your team ${h.cost} points. Open it?` : undefined}>
                          Hint {i + 1} {h.cost ? `(-${h.cost})` : "(free)"}
                        </ActionButton>
                      ) : null
                    )}
                    {answering && !solved.has(c.id) && <FlagForm ctfId={id} challengeId={c.id} />}
                    {phase === "ended" && c.writeup && (
                      <div className="border-t border-ink/10 pt-4">
                        <h3 className="mb-2 font-semibold">Writeup</h3>
                        <Markdown text={c.writeup} />
                      </div>
                    )}
                  </div>
                </details>
              ))}
          </div>
        </section>
      ))}
      {open && challenges.length === 0 && <p className="mt-10 text-ink/60">No challenges yet.</p>}
    </>
  );
}
