"use client";

import { useActionState } from "react";
import { requestReset, resetPassword } from "@/app/actions/reset";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";

export function RequestForm() {
  const [state, action] = useActionState(requestReset, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending="Sending…">
        Email me a link
      </SubmitButton>
    </form>
  );
}

export function NewPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword.bind(null, token), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" name="next" type="password" autoComplete="new-password" required error={e.next} />
      <Field label="Repeat it" name="confirm" type="password" autoComplete="new-password" required error={e.confirm} />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending="Saving…">
        Set password
      </SubmitButton>
    </form>
  );
}
