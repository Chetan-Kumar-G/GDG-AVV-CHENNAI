import "server-only";
import type { Member } from "@/lib/members";
import { listShifts } from "@/lib/db/community";
import type { ClubEvent } from "@/lib/events";
import { canManageBoard } from "@/lib/events-data";

/** Organisers, coordinators, and anyone who took a volunteer shift for this event. */
export async function isHelper(user: Member, event: ClubEvent) {
  return canManageBoard(user, event) || event.coordinatorIds.includes(user.id) || (await listShifts(event.id)).some((s) => s.userIds.includes(user.id));
}
