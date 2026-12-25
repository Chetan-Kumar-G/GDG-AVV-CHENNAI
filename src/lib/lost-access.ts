import "server-only";
import { getRsvp } from "@/lib/db/rsvps";
import { eventEnd, type ClubEvent } from "@/lib/events";
import { canManageBoard } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import type { Member } from "@/lib/members";

/** Seen only by people coming to the event and those running it; posting closes two weeks after. */
export async function lostRole(event: ClubEvent, user: Member) {
  const helper = await isHelper(user, event);
  const allowed = event.status === "published" && (helper || (await getRsvp(event.id, user.id))?.status === "going");
  return { helper, organiser: canManageBoard(user, event), canSee: allowed, canPost: allowed && Date.now() <= eventEnd(event).getTime() + 14 * 86400_000 };
}
