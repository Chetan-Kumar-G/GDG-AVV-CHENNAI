"use client";

import { useActionState, type ReactNode } from "react";
import { castVote, createPoll, createShift, postAnnouncement, proposeTalk } from "@/app/actions/club";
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

export const AnnouncementForm = () => (
  <Form action={postAnnouncement} label="Post">
    {(e) => (
      <>
        <Field label="Title" name="title" required error={e.title} />
        <TextArea label="Message" name="body" rows={3} maxLength={1500} required error={e.body} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="send" /> Also send to Telegram and Discord
        </label>
      </>
    )}
  </Form>
);

export const PollForm = () => (
  <Form action={createPoll} label="Open poll">
    {(e) => (
      <>
        <Field label="Question" name="question" required error={e.question} />
        <TextArea label="Choices, one per line" name="options" rows={4} required error={e.options} />
      </>
    )}
  </Form>
);

export const ProposalForm = () => (
  <Form action={proposeTalk} label="Send proposal">
    {(e) => (
      <>
        <Field label="Talk title" name="title" required maxLength={120} error={e.title} />
        <TextArea label="What will people learn, and why you?" name="about" rows={5} maxLength={1500} required error={e.about} />
      </>
    )}
  </Form>
);

export const ShiftForm = ({ eventId }: { eventId: string }) => (
  <Form action={createShift.bind(null, eventId)} label="Add shift">
    {(e) => (
      <>
        <Field label="Job" name="title" required placeholder="Registration desk" error={e.title} />
        <Field label="Time" name="time" placeholder="9:00 – 11:00" error={e.time} />
        <Field label="People needed" name="slots" type="number" min={1} max={100} required error={e.slots} />
      </>
    )}
  </Form>
);

export const VoteForm = ({ pollId, options, mine }: { pollId: string; options: string[]; mine?: number }) => (
  <Form action={castVote.bind(null, pollId)} label={mine === undefined ? "Vote" : "Change vote"} keep>
    {() =>
      options.map((o, i) => (
        <label key={o} className="flex items-center gap-2 text-sm">
          <input type="radio" name="choice" value={i} defaultChecked={mine === i} required /> {o}
        </label>
      ))
    }
  </Form>
);
