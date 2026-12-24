"use client";

import { useActionState, type ReactNode } from "react";
import { addEquipment, certifyPerson, lendEquipment, messageAttendees, summariseFeedback } from "@/app/actions/ops";
import type { FormState } from "@/lib/forms";
import { Field, FormMessage, SubmitButton, TextArea } from "./ui";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
type Errors = Record<string, string>;
const select = "w-full rounded-xl bg-surface px-3 py-2.5 text-sm ring-1 ring-ink/15";

function Form({ action, label, children }: { action: Action; label: string; children: (errors: Errors) => ReactNode }) {
  const [state, run] = useActionState(action, {});
  return (
    <form action={run} className="space-y-3">
      {children(state.fieldErrors ?? {})}
      <FormMessage state={state} />
      <SubmitButton pending="Working…">{label}</SubmitButton>
    </form>
  );
}

export const CertForm = ({ eventId }: { eventId: string }) => (
  <Form action={certifyPerson.bind(null, eventId)} label="Give certificate">
    {(e) => (
      <>
        <Field label="Their account email" name="email" type="email" required error={e.email} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">As</span>
          <select name="role" className={select} defaultValue="Speaker">
            <option>Speaker</option>
            <option>Organiser</option>
            <option>Volunteer</option>
          </select>
        </label>
      </>
    )}
  </Form>
);

export const MessageForm = ({ eventId }: { eventId: string }) => (
  <Form action={messageAttendees.bind(null, eventId)} label="Send email">
    {(e) => (
      <>
        <Field label="Subject" name="subject" required maxLength={100} placeholder="Venue changed" error={e.subject} />
        <TextArea label="Message" name="body" rows={4} required maxLength={2000} error={e.body} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="waitlist" /> Also send to the waitlist
        </label>
      </>
    )}
  </Form>
);

export function SummaryButton({ eventId }: { eventId: string }) {
  const [state, run] = useActionState<FormState>(summariseFeedback.bind(null, eventId), {});
  return (
    <form action={run} className="mt-4 space-y-3">
      <SubmitButton variant="light" pending="Reading the comments…">
        Summarise with AI
      </SubmitButton>
      {state.error && <FormMessage state={state} />}
      {state.ok && <p className="whitespace-pre-line rounded-2xl p-4 text-sm ring-1 ring-g-blue/30">{state.ok}</p>}
    </form>
  );
}

export const EquipmentForm = () => (
  <Form action={addEquipment} label="Add item">
    {(e) => (
      <>
        <Field label="Item" name="name" required placeholder="Arduino kit" error={e.name} />
        <Field label="Note" name="note" placeholder="Serial number, what's in the box" error={e.note} />
      </>
    )}
  </Form>
);

export const LendForm = ({ itemId, members }: { itemId: string; members: { id: string; name: string }[] }) => (
  <Form action={lendEquipment.bind(null, itemId)} label="Lend">
    {(e) => (
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">To</span>
          <select name="userId" className={select} required defaultValue="">
            <option value="" disabled>
              Pick a member
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <Field label="Due back" name="due" type="date" required error={e.due} />
      </div>
    )}
  </Form>
);
