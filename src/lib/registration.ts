// What a sign-up form asks for beyond "I'm going": the organisers' own questions and, for team
// events, which team. Pure, so it can be tested.

export const MAX_QUESTIONS = 5;
export type Answer = { q: string; a: string };
export type TeamChoice = { mode: "create"; name: string } | { mode: "join"; code: string };
export type Signup = { answers: Answer[]; team?: TeamChoice };

type Rules = { questions: string[]; teamSize: number };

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
  if (rules.teamSize < 2 || hasTeam) return { signup: { answers } };

  if (fields.teamMode === "join") {
    const code = (fields.teamCode ?? "").trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(code)) return { error: "Enter the 6-character team code." };
    return { signup: { answers, team: { mode: "join", code } } };
  }
  const name = (fields.teamName ?? "").trim();
  if (name.length < 2 || name.length > 40) return { error: "Give your team a name (2 to 40 characters)." };
  return { signup: { answers, team: { mode: "create", name } } };
}
