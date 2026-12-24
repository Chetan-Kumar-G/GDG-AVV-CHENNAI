"use client";

import { startTransition, useActionState } from "react";
import { joinEvent } from "@/app/actions/rsvp";
import { FormMessage, SubmitButton } from "./ui";

/** Free sign-up. Submitted by hand so what they typed stays put if something is wrong. */
export default function SignupForm({ eventId, label, children }: { eventId: string; label: string; children?: React.ReactNode }) {
  const [state, action, busy] = useActionState(joinEvent.bind(null, eventId), {});
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {children}
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{busy ? "Saving…" : label}</SubmitButton>
    </form>
  );
}
