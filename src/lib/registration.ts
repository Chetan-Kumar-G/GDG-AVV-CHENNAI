// What a sign-up form asks for beyond "I'm going": the organisers' own questions and, for team
// events, which team. Pure, so it can be tested.

import { asksCommute, parseCommute, type Commute } from "./dayplan.ts";

export const MAX_QUESTIONS = 5;
export type Answer = { q: string; a: string };
export type TeamChoice = { mode: "create"; name: string } | { mode: "join"; code: string };
export type Signup = { answers: Answer[]; team?: TeamChoice; commute?: Commute };

type Rules = { questions: string[]; teamSize: number; dayPlan?: string };

/** Reads the sign-up form. `hasTeam` means they are in one already, so none needs choosing. */
export function parseSignup(fields: Record<string, string>, rules: Rules, hasTeam = false): { signup: Signup } | { error: string } {
  if (fields.agree !== "on") return { error: "Tick the box to agree to the event rules." };
  const answers: Answer[] = [];
  for (const [i, q] of rules.questions.entries()) {
    const a = (fields[`q${i}`] ?? "").trim();
    if (!a) return { error: `Please answer: ${q}` };
    if (a.length > 200) return { error: "Keep each answer under 200 characters." };
    answers.push({ q, a });
  }
  let commute: Commute | undefined;
  if (asksCommute(rules.dayPlan ?? "")) {
    const read = parseCommute(fields, rules.dayPlan!);
    if ("error" in read) return read;
    commute = read.commute;
  }
  const extra = commute ? { commute } : {};
  if (rules.teamSize < 2 || hasTeam) return { signup: { answers, ...extra } };

  if (fields.teamMode === "join") {
    const code = (fields.teamCode ?? "").trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(code)) return { error: "Enter the 6-character team code." };
    return { signup: { answers, ...extra, team: { mode: "join", code } } };
  }
  const name = (fields.teamName ?? "").trim();
  if (name.length < 2 || name.length > 40) return { error: "Give your team a name (2 to 40 characters)." };
  return { signup: { answers, ...extra, team: { mode: "create", name } } };
}
