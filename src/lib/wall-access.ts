import "server-only";
import { getRsvp } from "@/lib/db/rsvps";
import { canManageBoard } from "@/lib/events-data";
import { eventEnd, type ClubEvent } from "@/lib/events";
import type { Member } from "@/lib/members";

const DAY = 24 * 3600_000;

/** Who may add photos, and when: people with a place, from a day before until three days after. */
export async function wallRole(event: ClubEvent, user: Member) {
  const organiser = canManageBoard(user, event);
  const inTime = Date.now() >= Date.parse(event.startsAt) - DAY && Date.now() <= eventEnd(event).getTime() + 3 * DAY;
  const attending = organiser || (await getRsvp(event.id, user.id))?.status === "going";
  return { organiser, attending, inTime, canAdd: event.status === "published" && inTime && attending };
}
