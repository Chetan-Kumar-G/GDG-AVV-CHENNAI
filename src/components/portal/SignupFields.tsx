import { EVENT_TERMS } from "@/lib/event-terms";
import type { Answer } from "@/lib/registration";
import { asksCommute, type Commute } from "@/lib/dayplan";
import CommuteFields from "./CommuteFields";

const input = "mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]";

/** The organisers' questions and the team choice, inside whichever sign-up form is used. */
export default function SignupFields({ questions, teamSize, answers = [], team, together, noPhotos, rules = "", dayPlan = "", commute }: { questions: string[]; teamSize: number; answers?: Answer[]; team?: string; together?: boolean; noPhotos?: boolean; rules?: string; dayPlan?: string; commute?: Commute }) {
  return (
    <>
      {questions.map((q, i) => (
        <label key={q} className="block text-sm font-medium text-ink/80">
          {q}
          <input name={`q${i}`} required maxLength={200} defaultValue={answers.find((a) => a.q === q)?.a} className={input} />
        </label>
      ))}
      {asksCommute(dayPlan) && <CommuteFields dayPlan={dayPlan} commute={commute} />}
      {teamSize > 1 &&
        (team ? (
          <p className="text-sm text-ink/60">Your team: {team}</p>
        ) : (
          <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
            <legend className="px-1 text-sm font-semibold">Team of up to {teamSize}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="teamMode" value="create" defaultChecked /> Start a new team
            </label>
            <input name="teamName" placeholder="Team name" aria-label="Team name" maxLength={40} className={input} />
            {together && (
              <label className="flex items-center gap-2 pl-6 text-sm">
                <input type="checkbox" name="keepTogether" /> Keep seats next to mine for my team
              </label>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="teamMode" value="join" /> Join a teammate&apos;s team
            </label>
            <input name="teamCode" placeholder="6-character code" aria-label="Team code" maxLength={6} autoCapitalize="characters" className={`${input} uppercase`} />
            {together && <p className="text-xs text-ink/50">If your team kept seats together, leave the seat unpicked to get one of them.</p>}
          </fieldset>
        ))}
      <details className="rounded-2xl p-4 text-sm ring-1 ring-ink/10">
        <summary className="cursor-pointer font-semibold">Event rules and terms</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink/75">
          {[...rules.split("\n").map((r) => r.trim()).filter(Boolean), ...EVENT_TERMS].map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </details>
      <label className="flex items-start gap-2 text-sm text-ink/80">
        <input type="checkbox" name="agree" required className="mt-1" /> I&apos;ve read and agree to the event rules and terms
      </label>
      <label className="flex items-center gap-2 text-sm text-ink/80">
        <input type="checkbox" name="noPhotos" defaultChecked={noPhotos} /> Please don&apos;t post photos of me from this event
      </label>
    </>
  );
}
