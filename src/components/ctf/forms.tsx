"use client";

import { useActionState } from "react";
import { enterTeam, saveChallenge, saveContest, submitFlag } from "@/app/actions/ctf";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";
import type { FormState } from "@/lib/forms";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
type Errors = Record<string, string>;

function Form({ action, label, keep, children }: { action: Action; label: string; keep?: boolean; children: (errors: Errors) => React.ReactNode }) {
  const [state, run] = useActionState(action, {});
  return (
    <form action={run} onReset={keep ? keepValues : undefined} className="space-y-3">
      {children(state.fieldErrors ?? {})}
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{label}</SubmitButton>
    </form>
  );
}

const Check = ({ name, label, on }: { name: string; label: string; on?: boolean }) => (
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" name={name} defaultChecked={on} /> {label}
  </label>
);

export const FlagForm = ({ ctfId, challengeId }: { ctfId: string; challengeId: string }) => (
  <Form action={submitFlag.bind(null, ctfId, challengeId)} label="Submit flag">
    {() => <Field label="Flag" name="flag" required maxLength={200} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="flag{...}" className="font-mono" />}
  </Form>
);

export const NewTeamForm = ({ ctfId, solo }: { ctfId: string; solo: boolean }) => (
  <Form action={enterTeam.bind(null, ctfId)} label={solo ? "Join the contest" : "Create a team"} keep>
    {() => (
      <>
        {!solo && <Field label="Team name" name="name" required minLength={2} maxLength={40} />}
        <Check name="agree" label="I agree to the rules" />
      </>
    )}
  </Form>
);

export const JoinTeamForm = ({ ctfId }: { ctfId: string }) => (
  <Form action={enterTeam.bind(null, ctfId)} label="Join with a code" keep>
    {() => (
      <>
        <Field label="Team code from your captain" name="code" required maxLength={20} autoComplete="off" />
        <Check name="agree" label="I agree to the rules" />
      </>
    )}
  </Form>
);

type ContestValues = { title: string; description: string; rules: string; notice: string; startsAt: string; endsAt: string; freezeMinutes: number; teamSize: number; published: boolean };

const DEFAULT_RULES = `- Attack only the challenge files and addresses given here. Never the club website.
- No sharing flags or solutions with other teams while the contest runs.
- No denial of service, and no automated flag guessing.
- The organisers' decision is final.`;

export const ContestForm = ({ id, values: v }: { id: string | null; values?: ContestValues }) => (
  <Form action={saveContest.bind(null, id)} label={id ? "Save contest" : "Create contest"} keep>
    {(e) => (
      <>
        <Field label="Name" name="title" defaultValue={v?.title} required maxLength={100} error={e.title} />
        <TextArea label="About (Markdown)" name="description" rows={3} defaultValue={v?.description} maxLength={3000} error={e.description} />
        <TextArea label="Rules (Markdown)" name="rules" rows={5} defaultValue={v?.rules ?? DEFAULT_RULES} required maxLength={3000} error={e.rules} />
        <Field label="Announcement to players" name="notice" defaultValue={v?.notice} maxLength={500} error={e.notice} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Starts" name="startsAt" type="datetime-local" defaultValue={v?.startsAt} required error={e.startsAt} />
          <Field label="Ends" name="endsAt" type="datetime-local" defaultValue={v?.endsAt} required error={e.endsAt} />
          <Field label="Freeze scoreboard, minutes before the end" name="freezeMinutes" type="number" min={0} max={600} defaultValue={v?.freezeMinutes ?? 30} error={e.freezeMinutes} />
          <Field label="Largest team (1 = solo)" name="teamSize" type="number" min={1} max={6} defaultValue={v?.teamSize ?? 3} error={e.teamSize} />
        </div>
        <Check name="published" label="Published (players can see it)" on={v?.published} />
      </>
    )}
  </Form>
);

type ChallengeValues = { title: string; category: string; description: string; links: string; hints: string; writeup: string; points: number; minPoints: number; decay: number; visible: boolean; fileName: string };

export const ChallengeForm = ({ ctfId, id, categories, values: v }: { ctfId: string; id: string | null; categories: readonly string[]; values?: ChallengeValues }) => (
  <Form action={saveChallenge.bind(null, ctfId, id)} label={id ? "Save challenge" : "Add challenge"} keep>
    {(e) => (
      <>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Title" name="title" defaultValue={v?.title} required maxLength={80} error={e.title} />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink/80">Category</span>
            <select name="category" defaultValue={v?.category ?? categories[0]} className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <TextArea label="Description (Markdown)" name="description" rows={4} defaultValue={v?.description} required maxLength={4000} error={e.description} />
        <Field label={id ? "New flag (leave empty to keep the old one)" : "Flag"} name="flag" required={!id} maxLength={200} autoComplete="off" spellCheck={false} placeholder="flag{...}" error={e.flag} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Points" name="points" type="number" min={1} max={5000} defaultValue={v?.points ?? 500} error={e.points} />
          <Field label="Lowest points" name="minPoints" type="number" min={0} max={5000} defaultValue={v?.minPoints ?? 100} error={e.minPoints} />
          <Field label="Solves to reach lowest (0 = fixed)" name="decay" type="number" min={0} max={1000} defaultValue={v?.decay ?? 20} error={e.decay} />
        </div>
        <TextArea label="Hints, one per line as: cost | hint" name="hints" rows={2} defaultValue={v?.hints} placeholder="50 | Look at the image's metadata" />
        <TextArea label="Links, one per line (target machine, large files)" name="links" rows={2} defaultValue={v?.links} error={e.links} />
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink/80">File, up to 700 KB{v?.fileName ? ` (now: ${v.fileName})` : ""}</span>
          <input type="file" name="file" />
        </label>
        {v?.fileName && <Check name="removeFile" label="Remove the file" />}
        <TextArea label="Writeup, shown after the contest (Markdown)" name="writeup" rows={3} defaultValue={v?.writeup} maxLength={5000} />
        <Check name="visible" label="Visible to players" on={v?.visible ?? true} />
      </>
    )}
  </Form>
);
