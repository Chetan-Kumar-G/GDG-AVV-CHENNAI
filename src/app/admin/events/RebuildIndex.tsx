"use client";

import { useActionState } from "react";
import { rebuildSearchIndex } from "@/app/actions/events";
import { FormMessage, SubmitButton } from "@/components/portal/ui";

export default function RebuildIndex() {
  const [state, action] = useActionState(rebuildSearchIndex, {});
  return (
    <form action={action} className="mt-8 space-y-3 text-sm">
      <p className="text-ink/60">The AI assistant and Google Calendar pick up events when you save them. Run this once after setup, or if either looks out of date.</p>
      <SubmitButton variant="light" pending="Syncing…">Rebuild search and calendar</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
