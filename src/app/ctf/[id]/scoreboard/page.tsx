import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Live from "@/components/ctf/Live";
import { requireUser } from "@/lib/auth/dal";
import { phaseOf, scoreboard } from "@/lib/ctf";
import { board } from "@/lib/ctf-board";
import { getContest, teamOf } from "@/lib/db/ctf";
import { isId } from "@/lib/db/ids";
import { site } from "@/lib/site";

export const metadata = { title: `Scoreboard · ${site.chapter}` };

export default function ScoreboardPage({ params }: PageProps<"/ctf/[id]/scoreboard">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const contest = isId(id) ? await getContest(id) : null;
  if (!contest || (!contest.published && me.role !== "admin")) notFound();

  const phase = phaseOf(contest);
  const frozen = phase === "frozen";
  // Players see the standings as they were at the freeze; organisers see them live.
  const until = frozen && me.role !== "admin" ? new Date(contest.endsAt.getTime() - contest.freezeMinutes * 60_000) : undefined;
  const [data, team] = await Promise.all([board(id), teamOf(id, me.id)]);
  const { rows } = scoreboard(data.teams, data.challenges, data.solves, data.unlocks, until);

  return (
    <>
      <p className="text-sm">
        <Link href={`/ctf/${id}`} className="text-g-blue underline">
          ← {contest.title}
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Scoreboard</h1>
        {(phase === "running" || frozen) && <Live until={contest.endsAt.toISOString()} label="Time left" />}
      </div>
      {frozen && <p className="mt-4 rounded-2xl bg-g-blue/15 px-4 py-3 text-sm">❄️ {until ? "Frozen: the final standings appear when the contest ends." : "Frozen for players. You're seeing it live."}</p>}
      {rows.length === 0 ? (
        <p className="mt-6 text-ink/60">No teams yet.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl bg-surface ring-1 ring-ink/5">
          <table className="w-full text-left text-sm">
            <thead className="text-ink/50">
              <tr>
                {["#", "Team", "Solved", "First bloods", "Score"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.teamId} className={`border-t border-ink/5 ${r.teamId === team?.id ? "bg-g-green/10 font-semibold" : ""}`}>
                  <td className="px-4 py-3">{["🥇", "🥈", "🥉"][i] && r.score > 0 ? ["🥇", "🥈", "🥉"][i] : i + 1}</td>
                  <td className="px-4 py-3">{r.name}</td>
                  <td className="px-4 py-3">{r.solved}</td>
                  <td className="px-4 py-3">{r.bloods > 0 ? `🩸 ${r.bloods}` : "-"}</td>
                  <td className="px-4 py-3 font-mono">{r.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
