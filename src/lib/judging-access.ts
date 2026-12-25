import "server-only";
import { getExtras, listScores, listSubmissions } from "@/lib/db/extras";
import { getRsvp } from "@/lib/db/rsvps";
import { canManageBoard, getPublicEvent } from "@/lib/events-data";
import { resultsOut } from "@/lib/countdown";
import { rank } from "@/lib/judging";
import type { Member } from "@/lib/members";
import type { ClubEvent } from "@/lib/events";

/** What this person may do with an event's projects. */
export async function judgingRole(event: ClubEvent, user: Member) {
  const [extras, rsvp] = await Promise.all([getExtras(event.id), getRsvp(event.id, user.id)]);
  const on = extras.criteria.length > 0;
  const entrant = on && rsvp?.status === "going";
  const teamKey = entrant ? rsvp.teamId || user.id : "";
  return {
    extras,
    on,
    entrant,
    teamKey,
    teamName: entrant ? rsvp.teamName || user.name : "",
    // Marks can't change once everyone has seen the results.
    open: on && event.status === "published" && (!extras.closesAt || extras.closesAt > new Date()),
    judge: on && (canManageBoard(user, event) || extras.judgeIds.includes(user.id)),
    published: resultsOut(event.resultsAt),
  };
}

/** The ranking everyone sees, only once the results time has passed. No individual marks. */
export async function publicRanking(event: ClubEvent) {
  if (!resultsOut(event.resultsAt)) return [];
  const [projects, scores] = await Promise.all([listSubmissions(event.id), listScores(event.id)]);
  return rank(projects.filter((p) => p.title), scores);
}

export const eventForSlug = (slug: string) => getPublicEvent(slug);
