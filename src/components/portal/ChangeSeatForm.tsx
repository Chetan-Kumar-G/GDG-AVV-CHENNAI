"use client";

import { startTransition, useActionState } from "react";
import { changeSeat } from "@/app/actions/rsvp";
import { useReady } from "@/components/portal/useReady";
import { FormMessage, SubmitButton } from "./ui";

export default function ChangeSeatForm({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const [state, action, busy] = useActionState(changeSeat.bind(null, eventId), {});
  const ready = useReady();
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
      <SubmitButton pending="Saving…" disabled={!ready}>{busy ? "Saving…" : "Take this seat"}</SubmitButton>
    </form>
  );
}
