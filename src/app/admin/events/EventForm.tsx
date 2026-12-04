"use client";

import { useActionState } from "react";
import { createEvent, deleteEvent, updateEvent } from "@/app/actions/events";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import type { ClubEvent, Person } from "@/lib/events";
import { toDateTimeInput } from "@/lib/time";

const KINDS = ["Workshop", "Study Jam", "Hackathon", "Talk", "Meetup", "Other"];

const selectClass = "w-full rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-[15px]";

export default function EventForm({ event, members }: { event?: ClubEvent; members: Person[] }) {
  const [state, action] = useActionState(event ? updateEvent.bind(null, event.id) : createEvent, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <Field label="Event name" name="title" defaultValue={event?.title} required error={e.title} placeholder="e.g. DevFest on Campus 2027" />
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Type</span>
          <select name="kind" defaultValue={event?.kind ?? "Workshop"} className={selectClass}>
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Visibility</span>
          <select name="status" defaultValue={event?.status ?? "draft"} className={selectClass}>
            <option value="draft">Draft (team only)</option>
            <option value="published">Published (on website)</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Event lead</span>
          <select name="lead" defaultValue={event?.lead?.id ?? ""} className={selectClass} aria-invalid={Boolean(e.lead)}>
            <option value="">No lead yet</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-ink/50">{e.lead ?? "Can manage the task board"}</span>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Starts"
          name="startsAt"
          type="datetime-local"
          defaultValue={toDateTimeInput(event?.startsAt ?? null)}
          required
          error={e.startsAt}
        />
        <Field label="Ends (optional)" name="endsAt" type="datetime-local" defaultValue={toDateTimeInput(event?.endsAt ?? null)} error={e.endsAt} />
        <Field label="Venue" name="venue" defaultValue={event?.venue} placeholder="Main Auditorium" error={e.venue} />
      </div>
      <Field
        label="Short summary"
        name="summary"
        defaultValue={event?.summary}
        maxLength={200}
        hint="One line shown on the events list"
        error={e.summary}
      />
      <TextArea label="Full description" name="description" rows={5} defaultValue={event?.description} maxLength={5000} error={e.description} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Poster image URL" name="posterUrl" type="url" defaultValue={event?.posterUrl} placeholder="https://…" error={e.posterUrl} />
        <Field
          label="Registration link"
          name="registrationUrl"
          type="url"
          defaultValue={event?.registrationUrl}
          placeholder="https://…"
          hint="Optional: Google Form, Luma, etc."
          error={e.registrationUrl}
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{event ? "Save event" : "Create event"}</SubmitButton>
    </form>
  );
}

export function DeleteEventForm({ id, title }: { id: string; title: string }) {
  const [state, action] = useActionState(deleteEvent.bind(null, id), {});
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!confirm(`Delete "${title}" and all its tasks? This can't be undone.`)) ev.preventDefault();
      }}
      className="space-y-3"
    >
      <SubmitButton variant="danger" pending="Deleting…">
        Delete event
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
