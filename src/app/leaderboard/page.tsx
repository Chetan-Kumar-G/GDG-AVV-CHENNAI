import { Suspense } from "react";
import { setLeaderboardVisibility } from "@/app/actions/community";
import ActionButton from "@/components/portal/ActionButton";
import Avatar from "@/components/portal/Avatar";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listProjects } from "@/lib/db/projects";
import { listAllRsvps } from "@/lib/db/rsvps";
import { getUser, getUsersByIds } from "@/lib/db/users";
import { badges, points, POINTS, type Activity } from "@/lib/points";
import { site } from "@/lib/site";

export const metadata = { title: `Leaderboard · ${site.chapter}` };

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading leaderboard…</p>}>
      <Content />
    </Suspense>
  );
}

// Signed-in people only, and only those who chose to appear.
async function Content() {
  const me = await requireUser();
  const [rsvps, projects, mine] = await Promise.all([listAllRsvps(), listProjects(), getUser(me.id)]);

  const activity = new Map<string, Activity>();
  const of = (id: string) => activity.get(id) ?? activity.set(id, { attended: 0, projects: 0 }).get(id)!;
  rsvps.forEach((r) => r.checkedInAt && of(r.userId).attended++);
  projects.forEach((p) => p.status === "approved" && of(p.ownerId).projects++);

  const people = await getUsersByIds([...activity.keys()]);
  const ranked = [...activity]
    .flatMap(([id, a]) => {
      const u = people.get(id);
      return u?.showOnLeaderboard && u.status === "active" ? [{ u, a, score: points(a) }] : [];
    })
    .sort((a, b) => b.score - a.score || a.u.name.localeCompare(b.u.name))
    .slice(0, 50);
  const visible = Boolean(mine?.showOnLeaderboard);

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Leaderboard</h1>
        <p className="mt-3 text-sm text-ink/60">
          {POINTS.attended} points for each event you check in to, {POINTS.project} for each published project.
        </p>
        <div className="mt-6 rounded-2xl bg-surface p-4 ring-1 ring-ink/5">
          <p className="mb-3 text-sm">{visible ? "Others can see your name here." : "You're hidden. Turn this on to appear here."}</p>
          <ActionButton action={setLeaderboardVisibility.bind(null, !visible)} variant="light">
            {visible ? "Hide me" : "Show me"}
          </ActionButton>
        </div>
        <ol className="mt-6 space-y-2">
          {ranked.length === 0 && <li className="text-sm text-ink/50">Nobody is on the board yet.</li>}
          {ranked.map(({ u, a, score }, i) => (
            <li key={u.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-ink/5">
              <span className="w-7 text-center font-semibold text-ink/50">{i + 1}</span>
              <Avatar name={u.name} url={u.avatarUrl} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{u.name}</span>
                <span className="block text-xs text-ink/50">{badges(a).map((b) => b.name).join(" · ")}</span>
              </span>
              <span className="font-semibold">{score}</span>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
