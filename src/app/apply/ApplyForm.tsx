"use client";

import { useActionState } from "react";
import { apply } from "@/app/actions/apply";
import { FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";
import { TEAMS } from "@/lib/members";

export default function ApplyForm({ team, about }: { team?: string; about?: string }) {
  const [state, action] = useActionState(apply, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <label className="block text-sm font-medium text-ink/80">
        Team
        <select name="team" defaultValue={team ?? TEAMS[0]} className="mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]">
          {TEAMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <TextArea label="Why do you want to join, and what have you built or done?" name="about" rows={6} maxLength={1500} required defaultValue={about} error={e.about} />
      <FormMessage state={state} />
      <SubmitButton pending="Sending…">Send application</SubmitButton>
    </form>
  );
}
