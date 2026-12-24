"use client";

import { useReady } from "@/components/portal/useReady";
import { useActionState } from "react";
import { deleteMember, promoteToMember, resetMemberPassword, setMemberStatus, updateMember } from "@/app/actions/admin";
import { Field, FormMessage, SubmitButton, TempPassword } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";
import { DESIGNATIONS, TEAMS, type Member } from "@/lib/members";

export function EditMemberForm({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const [state, action] = useActionState(updateMember.bind(null, member.id), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="name" defaultValue={member.name} required error={e.name} />
        <Field label="Login email" name="email" type="email" defaultValue={member.email} required error={e.email} />
        <Field label="Designation" name="designation" list="designations" defaultValue={member.designation} required error={e.designation} />
        <Field label="Team" name="team" list="teams" defaultValue={member.team} error={e.team} />
        <Field
          label="Order on team page"
          name="order"
          type="number"
          min={0}
          max={9999}
          defaultValue={member.order}
          hint="Lower numbers show first. Use 1 for the organizer."
          error={e.order}
        />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Role</span>
          <select
            name="role"
            defaultValue={member.role}
            className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]"
          >
            <option value="member">Member</option>
            <option value="admin">Admin (full access)</option>
          </select>
          {isSelf && <span className="mt-1 block text-xs text-ink/50">You can&apos;t remove your own admin role.</span>}
        </label>
      </div>
      <datalist id="designations">{DESIGNATIONS.map((d) => <option key={d} value={d} />)}</datalist>
      <datalist id="teams">{TEAMS.map((t) => <option key={t} value={t} />)}</datalist>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="showOnTeamPage" defaultChecked={member.showOnTeamPage} className="size-4 accent-[#4285F4]" />
        Show on the public team page
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save changes</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [state, action] = useActionState(resetMemberPassword.bind(null, id), {});
  const ready = useReady();
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!confirm("Give them a new random password? Their current password stops working.")) ev.preventDefault();
      }}
      className="space-y-3"
    >
      <SubmitButton variant="light" pending="Resetting…" disabled={!ready}>
        Reset password
      </SubmitButton>
      <FormMessage state={state} />
      {state.tempPassword && <TempPassword value={state.tempPassword} />}
    </form>
  );
}

export function StatusForm({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const next = member.status === "active" ? "removed" : "active";
  const [state, action] = useActionState(setMemberStatus.bind(null, member.id, next), {});
  const ready = useReady();
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (next === "removed" && !confirm(`Remove ${member.name}? They are hidden from the website and can't sign in.`))
          ev.preventDefault();
      }}
      className="space-y-3"
    >
      <SubmitButton variant={next === "removed" ? "danger" : "dark"} disabled={isSelf || !ready} pending="Saving…">
        {next === "removed" ? "Remove from website" : "Restore member"}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function DeleteForm({ member }: { member: Member }) {
  const [state, action] = useActionState(deleteMember.bind(null, member.id), {});
  const ready = useReady();
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!confirm(`Permanently delete ${member.name}? This can't be undone.`)) ev.preventDefault();
      }}
      className="space-y-3"
    >
      <SubmitButton variant="danger" pending="Deleting…" disabled={!ready}>
        Delete permanently
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function PromoteForm({ id }: { id: string }) {
  const [state, action] = useActionState(promoteToMember.bind(null, id), {});
  return (
    <form action={action} className="space-y-3">
      <SubmitButton pending="Saving…">Make member</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
