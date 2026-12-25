import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getEventById, listActiveMembers, listAllEvents } from "@/lib/events-data";
import { findClashes } from "@/lib/clash";
import { outsideBus, parseSchedule } from "@/lib/dayplan";
import { formatDateTime, toDateTimeInput } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import AdminTabs from "@/components/portal/AdminTabs";
import StatusBadge from "@/components/portal/StatusBadge";
import { site } from "@/lib/site";
import EventForm, { DeleteEventForm } from "../EventForm";
import PhotoUploader from "../PhotoUploader";
import ActionButton from "@/components/portal/ActionButton";
import { duplicateEvent } from "@/app/actions/ops";
import { notifyFollowers } from "@/app/actions/loop";
import { getEvent } from "@/lib/db/events";
import { saveEventExtras } from "@/app/actions/judging";
import SimpleForm from "@/components/portal/SimpleForm";
import { Field, TextArea } from "@/components/portal/ui";
import { getExtras } from "@/lib/db/extras";
import { getWifi } from "@/lib/db/access";
import { getUsersByIds } from "@/lib/db/users";

export const metadata = { title: `Edit event · ${site.chapter}` };

export default function EditEventPage(props: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading event…</p>}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/events/[id]">["params"];
  searchParams: PageProps<"/admin/events/[id]">["searchParams"];
}) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const [event, members, all] = await Promise.all([getEventById(id), listActiveMembers(), listAllEvents()]);
  // The public shape hides results before their time; the organiser edits the stored text.
  const results = (await getEvent(id))?.results ?? "";
  if (!event) notFound();
  const extras = await getExtras(id);
  const judges = [...(await getUsersByIds(extras.judgeIds)).values()].map((u) => u.email).join("\n");
  const early = outsideBus(parseSchedule(event.schedule), event.busArrives, event.busLeaves);
  const clashes = findClashes(event, all);

  // Keep a removed lead visible in the dropdown so saving doesn't silently clear it.
  const leadOptions = event.lead && !members.some((m) => m.id === event.lead!.id) ? [event.lead, ...members] : members;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="events" />
        <Link href="/admin/events" className="text-sm text-ink/60 hover:text-ink">
          ← All events
        </Link>
        {sp.created === "1" && (
          <p className="mt-4 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">
            Event created. Next, open the task board and add the jobs that need doing.
          </p>
        )}

        {clashes.length > 0 && (
          <div role="alert" className="mt-4 rounded-xl bg-g-yellow/15 px-4 py-3 text-sm">
            <p className="font-medium">{event.venue} is also booked at this time:</p>
            <ul className="mt-1 list-disc pl-5">
              {clashes.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/events/${c.id}`} className="text-g-blue hover:underline">
                    {c.title}
                  </Link>{" "}
                  · {formatDateTime(c.startsAt)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {early.length > 0 && (
          <div role="alert" className="mt-4 rounded-xl bg-g-yellow/15 px-4 py-3 text-sm">
            <p className="font-medium">Day scholars can&apos;t make these on-campus items by bus:</p>
            <ul className="mt-1 list-disc pl-5">
              {early.map((i) => (
                <li key={i.when + i.what}>
                  {i.when} · {i.what}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs">
              <StatusBadge status={event.status} />
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{event.title}</h1>
          </div>
          <div className="flex flex-wrap items-start gap-2 text-sm">
            <ActionButton action={duplicateEvent.bind(null, event.id)} variant="light">
              Duplicate
            </ActionButton>
            <Link href={`/admin/events/${event.id}/report`} className="rounded-full px-5 py-2.5 ring-1 ring-ink/10 hover:bg-ink/5">
              Event report
            </Link>
            <Link href={`/events/${event.slug}/board`} className="rounded-full bg-ink px-5 py-2.5 font-medium text-surface">
              Open task board
            </Link>
            {event.status !== "draft" && (
              <Link href={`/events/${event.slug}`} className="rounded-full px-5 py-2.5 ring-1 ring-ink/10 hover:bg-ink/5">
                View public page
              </Link>
            )}
          </div>
        </div>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold">Event details</h2>
          <EventForm event={event} members={leadOptions} results={results} wifi={await getWifi(event.id)} />
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Judging and photo wall</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">
            Fill in the criteria to let teams submit projects. Admins and the event lead can always judge. The ranking appears on the event page at
            “Results announced at”.
          </p>
          <SimpleForm action={saveEventExtras.bind(null, event.id)} label="Save">
            <TextArea label="Judging criteria, one per line" name="criteria" rows={4} placeholder={"Idea\nExecution\nDemo"} defaultValue={extras.criteria.join("\n")} />
            <Field label="Submissions close at" name="closesAt" type="datetime-local" defaultValue={toDateTimeInput(extras.closesAt?.toISOString() ?? null)} />
            <TextArea label="Extra judges' email addresses" name="judges" rows={2} defaultValue={judges} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="wall" defaultChecked={extras.wall} /> Photo wall: people at the event can send photos for you to approve
            </label>
          </SimpleForm>
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Notify followers</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">Sends a browser notification to people who switched alerts on for this event or for all club news.</p>
          <ActionButton action={notifyFollowers.bind(null, event.id)} variant="light" confirmText="Send a notification now?">
            Send notification
          </ActionButton>
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Upload photos</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">They show on the event page after it ends, and in the gallery.</p>
          <PhotoUploader eventId={event.id} />
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-g-red/20 sm:p-8">
          <h2 className="text-lg font-semibold">Delete event</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">
            Removes the event and every task on its board. To keep the history, set it to Cancelled instead.
          </p>
          <DeleteEventForm id={event.id} title={event.title} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
