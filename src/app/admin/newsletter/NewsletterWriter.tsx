"use client";

import { useActionState } from "react";
import { writeNewsletter } from "@/app/actions/loop";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";
import type { FormState } from "@/lib/forms";

export default function NewsletterWriter({ readers }: { readers: number }) {
  const [state, run] = useActionState<FormState, FormData>(writeNewsletter, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={run} onReset={keepValues} className="space-y-4">
      <Field label="Subject" name="subject" required maxLength={150} error={e.subject} />
      <TextArea label="Message (plain text)" name="body" rows={10} required maxLength={10000} error={e.body} hint="An unsubscribe link is added for you." />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending="Sending…" name="test" value="1" variant="light">
          Send me a test
        </SubmitButton>
        <SubmitButton
          pending="Sending…"
          onClick={(ev) => {
            if (!confirm(`Email all ${readers} subscribers? This can't be undone.`)) ev.preventDefault();
          }}
        >
          Send to {readers} subscriber{readers === 1 ? "" : "s"}
        </SubmitButton>
      </div>
    </form>
  );
}
