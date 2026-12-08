"use client";

import { useActionState, useEffect, useRef } from "react";
import { createMember } from "@/app/actions/admin";
import { Field, FormMessage, SubmitButton, TempPassword } from "@/components/portal/ui";
import { DESIGNATIONS, TEAMS } from "@/lib/members";

export default function AddMemberForm() {
  const [state, action] = useActionState(createMember, {});
  const form = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.tempPassword) form.current?.reset();
  }, [state]);

  return (
    <div className="space-y-4">
      <form ref={form} action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="name" required error={e.name} />
          <Field label="Login email" name="email" type="email" required error={e.email} />
          <Field label="Designation" name="designation" list="designations" defaultValue="Member" required error={e.designation} />
          <Field label="Team" name="team" list="teams" placeholder="e.g. Web" error={e.team} />
        </div>
        <datalist id="designations">{DESIGNATIONS.map((d) => <option key={d} value={d} />)}</datalist>
        <datalist id="teams">{TEAMS.map((t) => <option key={t} value={t} />)}</datalist>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-ink/80">Role</span>
            <select name="role" defaultValue="member" className="rounded-lg border border-ink/10 bg-surface px-2 py-1.5">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="showOnTeamPage" defaultChecked className="size-4 accent-[#4285F4]" />
            Show on team page
          </label>
          <input type="hidden" name="order" value="100" />
        </div>
        <FormMessage state={state} />
        <SubmitButton pending="Adding…">Add member</SubmitButton>
      </form>
      {state.tempPassword && <TempPassword value={state.tempPassword} />}
    </div>
  );
}
