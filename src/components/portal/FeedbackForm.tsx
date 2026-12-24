"use client";

import { useActionState } from "react";
import { submitFeedback } from "@/app/actions/rsvp";
import { keepValues } from "@/lib/keep-values";
import { FormMessage, SubmitButton, TextArea } from "./ui";

export default function FeedbackForm({ eventId, rating, comment }: { eventId: string; rating: number | null; comment: string }) {
  const [state, action] = useActionState(submitFeedback.bind(null, eventId), {});
  return (
    <form action={action} onReset={keepValues} className="space-y-3">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">How was it?</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} defaultChecked={rating === n} required className="peer sr-only" />
              <span className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-ink/10 peer-checked:bg-ink peer-checked:text-surface peer-focus-visible:ring-4 peer-focus-visible:ring-g-blue/40">
                {n}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink/50">1 = poor, 5 = great</p>
      </fieldset>
      <TextArea label="Anything to add? (optional)" name="comment" rows={3} maxLength={600} defaultValue={comment} />
      <FormMessage state={state} />
      <SubmitButton pending="Sending…">{rating ? "Update feedback" : "Send feedback"}</SubmitButton>
    </form>
  );
}
