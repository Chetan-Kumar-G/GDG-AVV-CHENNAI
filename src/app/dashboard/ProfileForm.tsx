"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/actions/profile";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import type { Member } from "@/lib/members";
import { keepValues } from "@/lib/keep-values";

export default function ProfileForm({ user }: { user: Member }) {
  const [state, action] = useActionState(updateProfile, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="name" defaultValue={user.name} required error={e.name} />
        <Field label="Phone" name="phone" type="tel" defaultValue={user.phone} error={e.phone} hint="Only admins see this" />
        <Field label="Roll number" name="rollNumber" defaultValue={user.rollNumber} error={e.rollNumber} hint="Used on on-duty lists for events you attend" />
        <Field label="Branch / department" name="branch" defaultValue={user.branch} error={e.branch} />
        <Field label="Year" name="year" defaultValue={user.year} placeholder="e.g. 3rd year" error={e.year} />
      </div>
      <TextArea label="Bio" name="bio" rows={3} defaultValue={user.bio} maxLength={400} error={e.bio} />
      <Field
        label="Skills"
        name="skills"
        defaultValue={user.skills.join(", ")}
        placeholder="React, Flutter, Figma"
        hint="Separate with commas"
        error={e.skills}
      />
      <Field
        key={user.avatarUrl} // show the new link after an upload
        label="Photo link (or upload above)"
        name="avatarUrl"
        type="text"
        defaultValue={user.avatarUrl}
        placeholder="https://…"
        hint="Link to a square photo (for example your GitHub avatar)"
        error={e.avatarUrl}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="GitHub" name="github" type="url" defaultValue={user.social.github} placeholder="https://github.com/…" error={e.github} />
        <Field label="LinkedIn" name="linkedin" type="url" defaultValue={user.social.linkedin} placeholder="https://linkedin.com/in/…" error={e.linkedin} />
        <Field label="Website" name="website" type="url" defaultValue={user.social.website} placeholder="https://…" error={e.website} />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save profile</SubmitButton>
    </form>
  );
}
