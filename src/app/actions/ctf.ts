"use server";

import { reload as refresh } from "@/lib/acting";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/dal";
import { CATEGORIES, flagMatches, hashFlag, isOpen, MAX_FILE, MAX_TEAM, parseHints, phaseOf, safeFileName } from "@/lib/ctf";
import { board } from "@/lib/ctf-board";
import { logAction } from "@/lib/db/audit";
import * as data from "@/lib/db/ctf";
import { isId } from "@/lib/db/ids";
import { featureOn } from "@/lib/features-cache";
import { dbErrorState, formObject, fromZod, type FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";
import { parseDateTimeInput } from "@/lib/time";

const text = (min: number, max: number) => z.string().trim().min(min, "Too short").max(max, "Too long");
const whole = (max: number) => z.coerce.number("A whole number").int("A whole number").min(0).max(max, `Up to ${max}`);
const when = z.string().transform((v, ctx) => {
  const d = parseDateTimeInput(v);
  if (!d) ctx.addIssue({ code: "custom", message: "Pick a date and time" });
  return d!;
});

async function act(ok: string, write: () => Promise<string | void>, ctfId?: string): Promise<FormState> {
  try {
    const problem = await write();
    if (ctfId) board.forget(ctfId);
    if (problem) return { error: problem };
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok };
}

/* ---------- players ---------- */

/** The signed-in person and a contest they may see, or why not. */
async function playing(ctfId: string) {
  const me = await requireUser();
  if (!(await featureOn("ctf"))) return "Capture the flag is switched off.";
  const contest = isId(ctfId) ? await data.getContest(ctfId) : null;
  if (!contest?.published) return "That contest isn't open.";
  return { me, contest, phase: phaseOf(contest) };
}

export async function enterTeam(ctfId: string, _prev: FormState, fd: FormData) {
  return act("You're in. Good luck!", async () => {
    const who = await playing(ctfId);
    if (typeof who === "string") return who;
    if (who.phase === "ended") return "This contest has ended.";
    if (fd.get("agree") !== "on") return "Tick the box to agree to the rules.";
    if (!(await rateLimit("ctf-team", who.me.id, 10, 15 * 60))) return "Too many tries. Wait a few minutes.";
    const code = String(fd.get("code") ?? "").trim().toLowerCase();
    if (code) return data.joinTeam(ctfId, who.me.id, code, who.contest.teamSize);
    // A solo contest names the team after the player.
    const name = who.contest.teamSize === 1 ? `${who.me.name.slice(0, 30)} #${who.me.id.slice(0, 4)}` : String(fd.get("name") ?? "").trim();
    if (name.length < 2 || name.length > 40) return "Give your team a name of 2 to 40 characters.";
    return data.createTeam(ctfId, who.me.id, name);
  }, ctfId);
}

export async function quitTeam(ctfId: string) {
  return act("You've left the team.", async () => {
    const who = await playing(ctfId);
    if (typeof who === "string") return who;
    if (who.phase !== "upcoming") return "Teams are locked once the contest starts.";
    await data.leaveTeam(ctfId, who.me.id);
  }, ctfId);
}

/** The player's team and the challenge, if they may answer it right now. */
async function attempting(ctfId: string, challengeId: string) {
  const who = await playing(ctfId);
  if (typeof who === "string") return who;
  if (!isOpen(who.phase)) return who.phase === "upcoming" ? "Not started yet." : "This contest has ended.";
  const [team, challenge] = await Promise.all([data.teamOf(ctfId, who.me.id), isId(challengeId) ? data.getChallenge(challengeId) : null]);
  if (!team) return "Join a team first.";
  if (team.banned) return "Your team has been disqualified. Speak to an organiser.";
  if (!challenge?.visible || challenge.ctfId !== ctfId) return "That challenge isn't available.";
  return { ...who, team, challenge };
}

export async function submitFlag(ctfId: string, challengeId: string, _prev: FormState, fd: FormData) {
  return act("Correct! Flag captured. 🚩", async () => {
    const a = await attempting(ctfId, challengeId);
    if (typeof a === "string") return a;
    const guess = String(fd.get("flag") ?? "").trim();
    if (!guess || guess.length > 200) return "Enter a flag.";
    if (!(await rateLimit("ctf-flag", `${a.team.id}:${challengeId}`, 10, 60))) return "Too many guesses. Wait a minute.";
    const correct = flagMatches(a.challenge, guess);
    const at = new Date();
    // The right flag isn't kept in the log.
    await data.logGuess({ ctfId, teamId: a.team.id, userId: a.me.id, challengeId, guess: correct ? "" : guess.slice(0, 100), correct, at });
    if (!correct) return "That's not it.";
    if (!(await data.addSolve(ctfId, { teamId: a.team.id, challengeId, userId: a.me.id, at }))) return "Your team already solved this.";
  }, ctfId);
}

export async function openHint(ctfId: string, challengeId: string, index: number) {
  return act("Hint opened.", async () => {
    const a = await attempting(ctfId, challengeId);
    if (typeof a === "string") return a;
    const hint = a.challenge.hints[index];
    if (!hint) return "No such hint.";
    await data.addUnlock(ctfId, { teamId: a.team.id, challengeId, index, cost: hint.cost, at: new Date() });
  }, ctfId);
}

/* ---------- organisers ---------- */

const contestSchema = z.object({
  title: text(3, 100),
  description: z.string().trim().max(3000),
  rules: text(10, 3000),
  notice: z.string().trim().max(500),
  startsAt: when,
  endsAt: when,
  freezeMinutes: whole(600),
  teamSize: whole(MAX_TEAM).refine((n) => n > 0, "At least 1"),
  published: z.string().optional(),
});

export async function saveContest(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = contestSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { published, ...d } = parsed.data;
  if (d.endsAt <= d.startsAt) return { error: "The end must be after the start.", fieldErrors: { endsAt: "After the start" } };
  if (id && !isId(id)) return { error: "Unknown contest." };
  let made = "";
  const result = await act("Saved.", async () => {
    made = await data.saveContest(id, { ...d, published: published === "on" });
    await logAction(me, `${id ? "Updated" : "Created"} CTF "${d.title}"`);
  });
  if (!id && made) redirect(`/ctf/admin/${made}`);
  return result;
}

export async function removeContest(id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown contest." };
  const result = await act("Deleted.", async () => {
    await data.deleteContest(id);
    await logAction(me, "Deleted a CTF");
  });
  if (result.ok) redirect("/ctf/admin");
  return result;
}

const challengeSchema = z.object({
  title: text(2, 80),
  category: z.enum(CATEGORIES),
  description: text(5, 4000),
  links: z.string().max(1000).default(""),
  hints: z.string().max(2000).default(""),
  writeup: z.string().trim().max(5000).default(""),
  points: whole(5000).refine((n) => n > 0, "At least 1"),
  minPoints: whole(5000),
  decay: whole(1000),
  flag: z.string().trim().max(200).default(""),
  visible: z.string().optional(),
  removeFile: z.string().optional(),
});

export async function saveChallenge(ctfId: string, id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = challengeSchema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  const { flag, visible, removeFile, links, hints, ...d } = parsed.data;
  if (!isId(ctfId) || (id && !isId(id))) return { error: "Unknown contest." };
  if (!id && !flag) return { error: "A new challenge needs a flag.", fieldErrors: { flag: "Required" } };
  const urls = links.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 5);
  if (urls.some((u) => !/^https?:\/\/[^\s]+$/i.test(u))) return { error: "Links must start with http:// or https://", fieldErrors: { links: "One address per line" } };
  const upload = fd.get("file");
  if (upload instanceof File && upload.size > MAX_FILE) return { error: "Files up to 700 KB. Host bigger ones elsewhere and add the link." };

  return act("Saved.", async () => {
    if (!(await data.getContest(ctfId))) return "Unknown contest.";
    if (id && (await data.getChallenge(id))?.ctfId !== ctfId) return "Unknown challenge.";
    const file =
      upload instanceof File && upload.size > 0
        ? { name: safeFileName(upload.name), data: Buffer.from(await upload.arrayBuffer()) }
        : removeFile === "on" || !id
          ? null
          : undefined;
    await data.saveChallenge(id, { ...d, ctfId, links: urls, hints: parseHints(hints), visible: visible === "on", ...(flag ? hashFlag(flag) : {}) }, file);
    await logAction(me, `${id ? "Updated" : "Added"} CTF challenge "${d.title}"`);
  }, ctfId);
}

export async function removeChallenge(ctfId: string, id: string) {
  const me = await requireAdmin();
  if (!isId(id)) return { error: "Unknown challenge." };
  return act("Deleted.", async () => {
    await data.deleteChallenge(id);
    await logAction(me, "Deleted a CTF challenge");
  }, ctfId);
}

export async function disqualify(ctfId: string, teamId: string, banned: boolean) {
  const me = await requireAdmin();
  if (!isId(teamId)) return { error: "Unknown team." };
  return act(banned ? "Disqualified." : "Reinstated.", async () => {
    await data.setBanned(teamId, Boolean(banned));
    await logAction(me, `${banned ? "Disqualified" : "Reinstated"} a CTF team`);
  }, ctfId);
}
