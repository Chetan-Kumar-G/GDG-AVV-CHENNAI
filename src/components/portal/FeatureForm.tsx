"use client";

import { useActionState } from "react";
import { saveFeatures } from "@/app/actions/setup";
import { GROUPS } from "@/lib/features";
import { keepValues } from "@/lib/keep-values";
import { FormMessage, SubmitButton } from "./ui";

export default function FeatureForm({ off }: { off: string[] }) {
  const [state, run] = useActionState(saveFeatures, {});
  return (
    <form action={run} onReset={keepValues} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <fieldset key={g.title} className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">{g.title}</legend>
            {g.items.map((i) => (
              <label key={i.key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={i.key} defaultChecked={!off.includes(i.key)} />
                {i.label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save</SubmitButton>
    </form>
  );
}
