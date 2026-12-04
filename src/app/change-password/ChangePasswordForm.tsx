"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";

export default function ChangePasswordForm({ firstTime }: { firstTime: boolean }) {
  const [state, action] = useActionState(changePassword, {});
  return (
    <form action={action} className="space-y-4">
      <Field
        label={firstTime ? "Temporary password" : "Current password"}
        name="current"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.current}
      />
      <Field
        label="New password"
        name="next"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        error={state.fieldErrors?.next}
        hint="At least 8 characters, with a letter and a number."
      />
      <Field
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirm}
      />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending="Saving…">
        Set new password
      </SubmitButton>
    </form>
  );
}
