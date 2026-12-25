import "server-only";
import { listUserSubmissions, getSubmission } from "@/lib/db/extras";
import { listChallenges, listSolves, listTeams, listUnlocks, teamOf, listContests } from "@/lib/db/ctf";
import { listUserRoleCerts } from "@/lib/db/ops";
import { listProjects } from "@/lib/db/projects";
import { listUserRsvps } from "@/lib/db/rsvps";
import { phaseOf, scoreboard } from "@/lib/ctf";
import { getEventById } from "@/lib/events-data";
import { publicRanking } from "@/lib/judging-access";

/** What the club can vouch for about one person. Only finished, public things. */
export async function portfolioData(userId: string) {
  const [rsvps, roles, projects, contests, own] = await Promise.all([
    listUserRsvps(userId),
    listUserRoleCerts(userId),
    listProjects(),
    listContests(),
    listUserSubmissions(userId),
  ]);
  const eventIds = [...new Set([...rsvps.map((r) => r.eventId), ...roles.map((c) => c.eventId), ...own.map((s) => s.eventId)])];
  const events = new Map((await Promise.all(eventIds.map(getEventById))).flatMap((e) => (e && e.status === "published" ? [[e.id, e] as const] : [])));
  const newest = <T extends { event: { startsAt: string } }>(list: T[]) => list.sort((a, b) => b.event.startsAt.localeCompare(a.event.startsAt));

  const attended = newest(rsvps.flatMap((r) => (r.checkedInAt && events.has(r.eventId) ? [{ event: events.get(r.eventId)!, certificateId: r.certificateId }] : [])));
  const served = newest(roles.flatMap((c) => (events.has(c.eventId) ? [{ event: events.get(c.eventId)!, certificateId: c.id, role: c.role }] : [])));

  // Team entries count for every member, and only once that event's results are out.
  const hackathons = newest(
    (
      await Promise.all(
        rsvps.map(async (r) => {
          const event = events.get(r.eventId);
          if (!event || r.status !== "going") return [];
          const entry = await getSubmission(r.eventId, r.teamId || userId);
          if (!entry?.title) return [];
          const ranked = (await publicRanking(event)).find((p) => p.teamKey === entry.teamKey);
          return ranked ? [{ event, entry, place: ranked.place }] : [];
        })
      )
    ).flat()
  );

  const ctf = (
    await Promise.all(
      contests
        .filter((c) => c.published && phaseOf(c) === "ended")
        .map(async (c) => {
          const team = await teamOf(c.id, userId);
          if (!team || team.banned) return [];
          const [teams, challenges, solves, unlocks] = await Promise.all([listTeams(c.id), listChallenges(c.id), listSolves(c.id), listUnlocks(c.id)]);
          const rows = scoreboard(teams, challenges, solves, unlocks).rows;
          const at = rows.findIndex((r) => r.teamId === team.id);
          return at < 0 || !rows[at].solved ? [] : [{ name: c.title, team: team.name, place: at + 1, of: rows.length, score: rows[at].score }];
        })
    )
  ).flat();

  return { attended, served, hackathons, ctf, projects: projects.filter((p) => p.ownerId === userId && p.status === "approved") };
}
