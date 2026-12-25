import "server-only";
import { phaseOf, scoreboard } from "@/lib/ctf";
import { board } from "@/lib/ctf-board";
import { resultsOut } from "@/lib/countdown";
import { listContests, teamOf } from "@/lib/db/ctf";
import { getEvent } from "@/lib/db/events";
import { listEventRsvps, listUserRsvps, waitlistPlace } from "@/lib/db/rsvps";
import { eventEnd } from "@/lib/events";
import { featureOn } from "@/lib/features-cache";
import type { Member } from "@/lib/members";
import { sharedLookup } from "@/lib/shared-lookup";

// What the terminal app shows. About other people it says only how many are coming and, for team
// events, the team names and sizes. No person's name, email or answers.

const signups = sharedLookup(listEventRsvps, 30_000);

async function events(userId: string) {
  const mine = (await listUserRsvps(userId)).filter((r) => r.status !== "held");
  const list = await Promise.all(
    mine.map(async (r) => {
      const e = await getEvent(r.eventId);
      if (!e || e.status === "draft") return null;
      const when = { startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null };
      const going = (await signups(e.id)).filter((x) => x.status === "going");
      const teams = new Map<string, { name: string; members: number; yours: boolean }>();
      for (const x of going) {
        if (!x.teamId) continue;
        const t = teams.get(x.teamId) ?? { name: x.teamName ?? "Team", members: 0, yours: x.teamId === r.teamId };
        teams.set(x.teamId, { ...t, members: t.members + 1 });
      }
      return {
        title: e.title,
        slug: e.slug,
        kind: e.kind,
        venue: e.venue,
        ...when,
        ends: eventEnd(when).toISOString(),
        cancelled: e.status === "cancelled",
        status: r.status,
        place: r.status === "waitlist" ? await waitlistPlace(e.id, userId) : 0,
        seat: r.seat ?? "",
        team: r.teamName ?? "",
        attended: Boolean(r.checkedInAt),
        going: going.length,
        capacity: e.capacity ?? null,
        teams: [...teams.values()].sort((a, b) => Number(b.yours) - Number(a.yours) || a.name.localeCompare(b.name)),
        resultsAt: e.resultsAt?.toISOString() ?? null,
        results: resultsOut(e.resultsAt) ? (e.results ?? "") : "",
      };
    })
  );
  return list.filter((e) => e !== null).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Contests they are on a team in. The scoreboard freezes here just as it does on the website. */
async function contests(userId: string) {
  if (!(await featureOn("ctf"))) return [];
  const list = await Promise.all(
    (await listContests())
      .filter((c) => c.published)
      .slice(0, 5)
      .map(async (c) => {
        const team = await teamOf(c.id, userId);
        if (!team) return null;
        const phase = phaseOf(c);
        const until = phase === "frozen" ? new Date(c.endsAt.getTime() - c.freezeMinutes * 60_000) : undefined;
        const d = await board(c.id);
        const rows = scoreboard(d.teams, d.challenges, d.solves, d.unlocks, until).rows.map((r, i) => ({
          rank: i + 1, name: r.name, score: r.score, solved: r.solved, bloods: r.bloods, yours: r.teamId === team.id,
        }));
        return {
          title: c.title, team: team.name, phase, startsAt: c.startsAt.toISOString(), endsAt: c.endsAt.toISOString(),
          rows: rows.filter((r) => r.rank <= 15 || r.yours), teams: rows.length,
        };
      })
  );
  return list.filter((c) => c !== null);
}

export async function terminalData(user: Member) {
  const [e, c] = await Promise.all([events(user.id), contests(user.id)]);
  return { name: user.name, events: e, contests: c };
}
