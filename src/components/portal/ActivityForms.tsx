"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { addMoney, askQuestion, createTrack, postTeam, tickSteps } from "@/app/actions/activities";
import type { FormState } from "@/lib/forms";
import { keepValues } from "@/lib/keep-values";
import { Field, FormMessage, SubmitButton, TextArea } from "./ui";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
type Errors = Record<string, string>;

function Form({ action, label, keep, children }: { action: Action; label: string; keep?: boolean; children: (errors: Errors) => ReactNode }) {
  const [state, run] = useActionState(action, {});
  return (
    <form action={run} onReset={keep ? keepValues : undefined} className="space-y-3">
      {children(state.fieldErrors ?? {})}
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{label}</SubmitButton>
    </form>
  );
}

export const TeamPostForm = ({ mine }: { mine?: { looking: string; skills: string; contact: string; staying?: string } }) => (
  <Form action={postTeam} label={mine ? "Update my post" : "Post"} keep>
    {(e) => (
      <>
        <Field label="Looking for" name="looking" defaultValue={mine?.looking} placeholder="A team for Hack Day" required maxLength={120} error={e.looking} />
        <TextArea label="What you can do" name="skills" rows={2} defaultValue={mine?.skills} required maxLength={300} error={e.skills} />
        <Field label="Can you stay late? (optional)" name="staying" defaultValue={mine?.staying} placeholder="Staying, or leaving at 16:30" maxLength={40} error={e.staying} />
        <Field label="How to reach you" name="contact" defaultValue={mine?.contact} placeholder="Telegram @name" hint="Signed-in users can see this" required maxLength={100} error={e.contact} />
      </>
    )}
  </Form>
);

export const QuestionForm = ({ eventId }: { eventId: string }) => (
  <Form action={askQuestion.bind(null, eventId)} label="Ask">
    {(e) => <TextArea label="Your question" name="text" rows={2} required maxLength={300} error={e.text} />}
  </Form>
);

export const TrackForm = () => (
  <Form action={createTrack} label="Add track">
    {(e) => (
      <>
        <Field label="Track name" name="title" required placeholder="Cloud study jam" error={e.title} />
        <TextArea label="Steps, one per line" name="steps" rows={5} required error={e.steps} />
      </>
    )}
  </Form>
);

export const StepsForm = ({ trackId, steps, done }: { trackId: string; steps: string[]; done: number[] }) => (
  <Form action={tickSteps.bind(null, trackId)} label="Save progress" keep>
    {() =>
      steps.map((s, i) => (
        <label key={i} className="flex items-start gap-2 text-sm">
          <input type="checkbox" name={`step${i}`} defaultChecked={done.includes(i)} className="mt-1" />
          <span className="break-words">{s}</span>
        </label>
      ))
    }
  </Form>
);

export const MoneyForm = ({ events, today }: { events: { id: string; title: string }[]; today: string }) => (
  <Form action={addMoney} label="Record">
    {(e) => (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink/80">Type</span>
            <select name="kind" className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm ring-1 ring-ink/15">
              <option value="spent">Spent</option>
              <option value="received">Received</option>
            </select>
          </label>
          <Field label="Amount (₹)" name="amount" type="number" min={1} required error={e.amount} />
          <Field label="Date" name="date" type="date" defaultValue={today} required error={e.date} />
        </div>
        <Field label="What for, or from whom" name="what" required maxLength={200} error={e.what} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Event</span>
          <select name="eventId" className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm ring-1 ring-ink/15">
            <option value="">Not for one event</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </label>
      </>
    )}
  </Form>
);

/** Reloads the page's data every few seconds while it is being looked at. */
export function LiveRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
