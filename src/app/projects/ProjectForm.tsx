"use client";

import { useActionState } from "react";
import { addProject } from "@/app/actions/community";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";

export default function ProjectForm() {
  const [state, action] = useActionState(addProject, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <Field label="Project name" name="title" required maxLength={80} error={e.title} />
      <TextArea label="What does it do?" name="summary" rows={3} required maxLength={400} error={e.summary} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Live link" name="url" type="url" placeholder="https://…" error={e.url} />
        <Field label="Code link" name="repoUrl" type="url" placeholder="https://github.com/…" error={e.repoUrl} />
        <Field label="Screenshot link" name="imageUrl" type="url" placeholder="https://…" error={e.imageUrl} />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Sending…">Share project</SubmitButton>
    </form>
  );
}
