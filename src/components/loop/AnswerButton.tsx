"use client";

import { useActionState } from "react";
import { answerNewsletter } from "@/app/actions/loop";
import { FormMessage, SubmitButton } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

export default function AnswerButton({ token, join }: { token: string; join: boolean }) {
  const [state, run] = useActionState<FormState>(answerNewsletter.bind(null, token, join), {});
  return (
    <form action={run} className="mt-6 space-y-3">
      {!state.ok && <SubmitButton pending="One moment…">{join ? "Yes, subscribe me" : "Unsubscribe"}</SubmitButton>}
      <FormMessage state={state} />
    </form>
  );
}
