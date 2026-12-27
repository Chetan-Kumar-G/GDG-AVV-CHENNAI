"use client";

import { DAY_PLAN_KEYS, DAY_PLANS } from "@/lib/dayplan";
import { useReady } from "@/components/portal/useReady";
import { useActionState } from "react";
import { createEvent, deleteEvent, updateEvent } from "@/app/actions/events";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";
import { EVENT_KINDS, type ClubEvent, type Person } from "@/lib/events";
import { toDateTimeInput } from "@/lib/time";
import { MAX_PER_ROW, MAX_ROWS, VENUES } from "@/lib/venues";

const selectClass = "w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]";

export default function EventForm({ event, members, results, wifi }: { event?: ClubEvent; members: Person[]; results?: string; wifi?: { name: string; password: string } }) {
  const [state, action] = useActionState(event ? updateEvent.bind(null, event.id) : createEvent, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <Field label="Event name" name="title" defaultValue={event?.title} required error={e.title} placeholder="e.g. DevFest on Campus 2027" />
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">Type</span>
          <select name="kind" defaultValue={event?.kind ?? "Workshop"} className={selectClass}>
            {EVENT_KINDS.map((k) => (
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
        <Field label="Venue" name="venue" required defaultValue={event?.venue} placeholder="Main Auditorium" error={e.venue} />
      </div>
      <fieldset className="space-y-4 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">Content (all required, used for the event page, posters and slides)</legend>
        <TextArea
          label="Speakers or hosts (one a line)"
          name="speakers"
          rows={3}
          maxLength={3000}
          defaultValue={event?.speakers}
          error={e.speakers}
          placeholder="Priya Raman | Android lead, GDG | Your first Compose app | https://photo-link | Builds apps used on campus"
          hint="Name | Role, organisation | Talk title | Photo link (optional) | Short bio (optional)"
        />
        <TextArea
          label="Agenda (one item a line)"
          name="schedule"
          rows={4}
          maxLength={3000}
          defaultValue={event?.schedule}
          error={e.schedule}
          placeholder={"10:00 | Welcome | campus\n10:15 | Your first Compose app | campus"}
          hint="Time | what | campus or anywhere. Times use the 24-hour clock."
        />
        <Field label="Who is it for?" name="audience" defaultValue={event?.audience} maxLength={300} error={e.audience} placeholder="Anyone who has written a little code" />
        <TextArea label="What will people learn or do? (one a line)" name="takeaways" rows={3} maxLength={1000} defaultValue={event?.takeaways} error={e.takeaways} />
        <TextArea label="What to bring or set up first (one a line)" name="prerequisites" rows={3} maxLength={1000} defaultValue={event?.prerequisites} error={e.prerequisites} placeholder="A laptop with Android Studio" />
      </fieldset>
      <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">Day scholars</legend>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink/80">What will day scholars need to do? (required)</span>
          <select name="dayPlan" required defaultValue={event?.dayPlan ?? ""} className={selectClass} aria-invalid={Boolean(e.dayPlan)}>
            <option value="" disabled>
              Choose one
            </option>
            {DAY_PLAN_KEYS.map((k) => (
              <option key={k} value={k}>
                {DAY_PLANS[k]}
              </option>
            ))}
          </select>
          {e.dayPlan && <span className="mt-1 block text-xs text-g-red">{e.dayPlan}</span>}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Buses get in at (optional)" name="busArrives" type="time" defaultValue={event?.busArrives} error={e.busArrives} />
          <Field label="Last bus leaves at (optional)" name="busLeaves" type="time" defaultValue={event?.busLeaves} error={e.busLeaves} />
        </div>
      </fieldset>
      <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">Snacks</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="snacksOn" defaultChecked={event?.snacksOn} /> Sell snacks for this event
        </label>
        <Field label="Snacks and prices" name="snackMenu" defaultValue={event?.snackMenu} placeholder="Samosa:20:50, Tea:10" error={e.snackMenu} />
        <p className="text-xs text-ink/50">Name:price, and a third number to limit how many. Until the box is ticked, the Buy snacks button stays greyed out.</p>
      </fieldset>
      <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">Finding the room, and Wi-Fi</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Classroom or room number (optional)" name="room" defaultValue={event?.room} error={e.room} placeholder="AB1 204" />
          <Field label="Floor (optional)" name="floor" defaultValue={event?.floor} error={e.floor} placeholder="Second" />
          <Field label="Wi-Fi name (optional)" name="wifiName" defaultValue={wifi?.name} error={e.wifiName} />
          <Field label="Wi-Fi password (optional)" name="wifiPassword" defaultValue={wifi?.password} error={e.wifiPassword} />
        </div>
        <p className="text-xs text-ink/50">The Wi-Fi details are shown only to people signed up for the event and to those running it.</p>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="helpOn" defaultChecked={event?.helpOn} /> Mentor help queue (for hackathons)
      </label>
      <Field
        label="Sign-up opens (optional)"
        name="signupOpensAt"
        type="datetime-local"
        defaultValue={toDateTimeInput(event?.signupOpensAt ?? null)}
        hint="Empty means as soon as it's published. Until then people can ask to be emailed."
        error={e.signupOpensAt}
      />
      <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">Place and seats</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink/80">Kind of place</span>
            <select name="venueType" defaultValue={event?.venueType ?? ""} className={selectClass}>
              <option value="">Not decided</option>
              {VENUES.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label}
                  {v.rows ? ` (${v.rows} × ${v.perRow})` : ""}
                </option>
              ))}
            </select>
          </label>
          <Field label="Rows" name="seatRows" type="number" min={1} max={MAX_ROWS} defaultValue={event?.seatRows || ""} hint="Empty uses the usual size" error={e.seatRows} />
          <Field label="Seats per row" name="seatsPerRow" type="number" min={1} max={MAX_PER_ROW} defaultValue={event?.seatsPerRow || ""} error={e.seatsPerRow} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="seatChoice" defaultChecked={Boolean(event?.seatRows)} />
          Let people choose their seat (not for a sports ground, cafeteria or online)
        </label>
        <Field
          label="Reserved seats"
          name="reservedSeats"
          defaultValue={event?.reservedSeats.join(", ")}
          hint="Nobody can book these. For guests, faculty or wheelchair access, like A1, A2 or C1-C6."
          error={e.reservedSeats}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Front rows that cost more" name="premiumRows" type="number" min={0} max={MAX_ROWS} defaultValue={event?.premiumRows || ""} hint="2 means rows A and B. Paid events only." />
          <Field label="Extra for those rows (₹)" name="premiumExtra" type="number" min={0} defaultValue={event?.premiumExtra || ""} error={e.premiumExtra} />
        </div>
      </fieldset>
      <Field
        label="Short summary (required)"
        name="summary"
        defaultValue={event?.summary}
        maxLength={200}
        hint="One line shown on the events list"
        error={e.summary}
      />
      <TextArea label="Full description (required)" name="description" rows={5} defaultValue={event?.description} maxLength={5000} error={e.description} hint="Markdown works: # headings, **bold**, - lists, [links](https://…), tables." />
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
      <Field
        label="Price (₹)"
        name="price"
        type="number"
        min={0}
        defaultValue={event?.price || ""}
        hint="Empty means free. Paid sign-up needs Razorpay set up (see the README)."
        error={e.price}
      />
      <Field label="Member price (₹)" name="memberPrice" type="number" min={0} defaultValue={event?.memberPrice || ""} hint="Optional. What club members pay instead." error={e.memberPrice} />
      <Field
        label="Seats"
        name="capacity"
        type="number"
        min={1}
        // A full room is left blank, so freeing reserved seats raises the limit again.
        defaultValue={event && event.seatRows && event.capacity === event.seatRows * event.seatsPerRow - event.reservedSeats.length ? "" : (event?.capacity ?? "")}
        hint="Empty means no limit. People sign up on the event page, unless you add a registration link above."
        error={e.capacity}
      />
      <Field
        label="Team size"
        name="teamSize"
        type="number"
        min={2}
        max={20}
        defaultValue={event?.teamSize || ""}
        hint="For hackathons: the most people in one team. Empty means people sign up alone."
        error={e.teamSize}
      />
      <TextArea
        label="Questions to ask at sign-up (one per line)"
        name="questions"
        rows={3}
        defaultValue={event?.questions.join("\n")}
        error={e.questions}
        hint="Up to 5, all required. For example: Roll number"
      />
      <TextArea
        label="Rules for this event (optional, one a line)"
        name="rules"
        rows={4}
        maxLength={2000}
        defaultValue={event?.rules}
        error={e.rules}
        hint="Shown with the standard rules that people agree to when they join, e.g. judging criteria or team rules."
      />
      <TextArea
        label="YouTube videos (optional, one link a line)"
        name="videoUrls"
        rows={3}
        maxLength={2000}
        defaultValue={event?.videoUrls.join("\n")}
        error={e.videoUrls}
        hint="Up to 4. They play on the event page, before or after the event."
      />
      <fieldset className="space-y-4 rounded-2xl p-4 ring-1 ring-ink/10">
        <legend className="px-1 text-sm font-semibold">After the event</legend>
        <TextArea label="Recap" name="recap" rows={4} defaultValue={event?.recap} maxLength={3000} error={e.recap} hint="Markdown works here too." />
        <Field
          label="Results announced at (optional)"
          name="resultsAt"
          type="datetime-local"
          defaultValue={toDateTimeInput(event?.resultsAt ?? null)}
          hint="The event page counts down to this time, then shows the results."
          error={e.resultsAt}
        />
        <TextArea label="Results (hidden until then)" name="results" rows={4} defaultValue={results} maxLength={3000} error={e.results} hint="Markdown works. For example: 1. Team Rockets" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Slides link" name="slidesUrl" type="url" defaultValue={event?.slidesUrl} placeholder="https://…" error={e.slidesUrl} />
          <Field label="Recording link" name="recordingUrl" type="url" defaultValue={event?.recordingUrl} placeholder="https://…" error={e.recordingUrl} />
        </div>
        <TextArea
          label="Photo links (one per line)"
          key={event?.photoUrls.join()} // show newly uploaded photos
          name="photoUrls"
          rows={3}
          defaultValue={event?.photoUrls.join("\n")}
          error={e.photoUrls}
          hint="Up to 12. Uploaded photos appear here; delete a line and save to remove one."
        />
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{event ? "Save event" : "Create event"}</SubmitButton>
    </form>
  );
}

export function DeleteEventForm({ id, title }: { id: string; title: string }) {
  const [state, action] = useActionState(deleteEvent.bind(null, id), {});
  const ready = useReady();
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!confirm(`Delete "${title}" and all its tasks? This can't be undone.`)) ev.preventDefault();
      }}
      className="space-y-3"
    >
      <SubmitButton variant="danger" pending="Deleting…" disabled={!ready}>
        Delete event
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
