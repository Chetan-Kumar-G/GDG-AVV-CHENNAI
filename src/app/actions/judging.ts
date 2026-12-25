"use server";

import { reload as refresh } from "@/lib/acting";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { getSubmission, saveExtras, saveScore, saveSubmission } from "@/lib/db/extras";
import { isId } from "@/lib/db/ids";
import { findByEmail } from "@/lib/db/users";
import { canManageBoard, getEventById } from "@/lib/events-data";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { judgingRole, publicRanking } from "@/lib/judging-access";
import { parseCriteria, parseMarks, winners } from "@/lib/judging";
import { giveCerts, PLACE_ROLES } from "@/lib/db/ops";
import { listEventRsvps } from "@/lib/db/rsvps";
import { eventEnd } from "@/lib/events";
import { rateLimit } from "@/lib/rate-limit";
import { parseDateTimeInput } from "@/lib/time";

export async function saveEventExtras(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (!isId(eventId)) return { error: "Unknown event." };
  const text = (name: string) => String(fd.get(name) ?? "").slice(0, 2000);
  const closes = text("closesAt");
  const closesAt = closes ? parseDateTimeInput(closes) : null;
  if (closes && !closesAt) return { error: "Pick a valid closing time." };
  try {
    const event = await getEventById(eventId);
    if (!event) return { error: "That event no longer exists." };
    const criteria = parseCriteria(text("criteria"));
    if (criteria.length && !event.resultsAt) return { error: "First set “Results announced at” in the event details. Results publish then." };
    const emails = [...new Set(text("judges").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
    const found = await Promise.all(emails.map(findByEmail));
    const missing = emails.filter((_, i) => !found[i]);
    if (missing.length) return { error: `No account for ${missing.join(", ")}. Judges need to sign in once first.` };
    await saveExtras(eventId, { criteria, closesAt, judgeIds: found.map((u) => u!.id), wall: fd.get("wall") === "on" });
    await logAction(me, `Changed judging and photo wall settings for ${event.title}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Saved." };
}

const projectSchema = z.object({
  title: z.string().trim().min(3, "Too short").max(80),
  about: z.string().trim().min(20, "Say a bit more (20 characters or more)").max(1500),
  url: optionalUrl,
  repoUrl: optionalUrl,
  demoUrl: optionalUrl,
});

export async function submitProject(eventId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  const parsed = projectSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    if (!(await rateLimit("submission", me.id, 30, 10 * 60))) return { error: "Slow down a little, and try again in a few minutes." };
    const event = await getEventById(eventId);
    const role = event && (await judgingRole(event, me));
    if (!role?.entrant) return { error: "Only people with a place at this event can submit." };
    if (!role.open || role.published) return { error: "Submissions are closed." };
    await saveSubmission({ ...parsed.data, eventId, teamKey: role.teamKey, teamName: role.teamName, userId: me.id });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Saved. You can change it until submissions close." };
}

export async function scoreProject(eventId: string, teamKey: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId) || !/^[\w-]{1,60}$/.test(teamKey)) return { error: "Unknown project." };
  try {
    if (!(await rateLimit("score", me.id, 200, 10 * 60))) return { error: "Slow down a little." };
    const event = await getEventById(eventId);
    const role = event && (await judgingRole(event, me));
    if (!role?.judge) return { error: "Only this event's judges can score." };
    if (role.published) return { error: "Results are out, so scores are locked." };
    if (role.teamKey === teamKey) return { error: "You can't score your own team." };
    if (!(await getSubmission(eventId, teamKey))) return { error: "That project was removed." };
    const marks = parseMarks(role.extras.criteria.map((_, i) => fd.get(`mark${i}`)), role.extras.criteria.length);
    if (!marks) return { error: "Give every line a whole mark from 0 to 10." };
    await saveScore({ eventId, teamKey, userId: me.id, marks });
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Score saved." };
}

/** Certificates for the top three teams. Safe to press again: nobody gets a second one. */
export async function giveWinnerCerts(eventId: string): Promise<FormState> {
  const me = await requireUser();
  if (!isId(eventId)) return { error: "Unknown event." };
  let added = 0;
  try {
    const event = await getEventById(eventId);
    if (!event || !canManageBoard(me, event)) return { error: "Only admins and the event lead can do this." };
    if (eventEnd(event) > new Date()) return { error: "Certificates can be given once the event is over." };
    const ranking = await publicRanking(event);
    if (!ranking.some((p) => p.place)) return { error: "There are no published, scored projects yet." };
    for (const [i, userIds] of winners(ranking, await listEventRsvps(eventId)).entries()) added += await giveCerts(eventId, userIds, PLACE_ROLES[i]);
    await logAction(me, `Gave ${added} winner certificate(s) for ${event.title}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: added ? `${added} certificate(s) given. Winners see them on their profile.` : "The winners already have their certificates." };
}
