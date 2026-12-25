"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { keepValues } from "@/lib/keep-values";
import { FormMessage, SubmitButton } from "./ui";
import { useReady } from "./useReady";

/** A form for a server action whose fields are drawn on the server. */
export default function SimpleForm({ action, label, children }: { action: (prev: FormState, fd: FormData) => Promise<FormState>; label: string; children: React.ReactNode }) {
  const [state, run] = useActionState<FormState, FormData>(action, {});
  const ready = useReady();
  return (
    <form action={run} onReset={keepValues} className="space-y-4">
      {children}
      <FormMessage state={state} />
      <SubmitButton pending="Saving…" disabled={!ready}>
        {label}
      </SubmitButton>
    </form>
  );
}
