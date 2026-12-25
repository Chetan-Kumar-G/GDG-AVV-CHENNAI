"use client";

import { useActionState } from "react";
import { approveTerminal } from "@/app/actions/cli";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

export default function ApproveForm() {
  const [state, run] = useActionState<FormState, FormData>(approveTerminal, {});
  return (
    <form action={run} className="space-y-3">
      <Field label="Code shown in your terminal" name="code" required maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-2345" className="font-mono" />
      <p className="text-sm text-ink/60">
        The terminal will be able to act as you: sign up for events, cancel, vote, post and submit flags. It can&apos;t pay or
        change your password. Only enter a code you got from <code>gdg login</code> on your own computer. If someone sent it to you, don&apos;t.
      </p>
      <FormMessage state={state} />
      <SubmitButton pending="Connecting…">Connect this terminal</SubmitButton>
    </form>
  );
}
