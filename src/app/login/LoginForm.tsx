"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { login } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";

function ResetNotice() {
  return useSearchParams().get("reset") ? <FormMessage state={{ ok: "Password changed. Sign in with the new one." }} /> : null;
}

export default function LoginForm() {
  const [state, action] = useActionState(login, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state.fieldErrors?.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <FormMessage state={state} />
      <Suspense>
        <ResetNotice />
      </Suspense>
      <SubmitButton className="w-full" pending="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
