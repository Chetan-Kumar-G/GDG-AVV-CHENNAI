"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/forms";
import { FormMessage, SubmitButton } from "./ui";

/** A button that runs a server action and shows what came back. */
export default function ActionButton({
  action,
  children,
  variant,
  confirmText,
}: {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  variant?: "dark" | "light" | "danger";
  confirmText?: string;
}) {
  const [state, run] = useActionState<FormState>(action, {});
  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (confirmText && !confirm(confirmText)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <SubmitButton variant={variant}>{children}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
