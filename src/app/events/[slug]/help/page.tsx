import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { askForHelp, finishHelp, takeHelp } from "@/app/actions/live";
import ActionButton from "@/components/portal/ActionButton";
import AutoRefresh from "@/components/portal/AutoRefresh";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { helpId, listHelp } from "@/lib/db/live";
import { getRsvp } from "@/lib/db/rsvps";
import { eventEnd } from "@/lib/events";
import { getEventBySlug } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { site } from "@/lib/site";

export const metadata = { title: `Help queue · ${site.chapter}` };

const input = "w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]";

export default function HelpPage(props: PageProps<"/events/[slug]/help">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading the queue…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/help">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || event.status !== "published") notFound();
  const [queue, rsvp, helper] = await Promise.all([listHelp(event.id), getRsvp(event.id, me.id), isHelper(me, event)]);
  const mineId = helpId(event.id, rsvp?.teamId ?? me.id);
  const mine = queue.find((h) => h.id === mineId);
  const waiting = queue.filter((h) => h.status === "waiting");
  const over = eventEnd(event) < new Date();

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-2xl px-4 py-10">
        {!over && <AutoRefresh seconds={20} />}
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">{event.helpOn ? "Mentor help" : "Help requests"}</h1>

        {over ? (
          <p className="mt-4 text-sm text-ink/60">The event is over.</p>
        ) : (
          event.helpOn && rsvp?.status === "going" && (
            <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
              {mine && (
                <p className="mb-4 font-medium">
                  {mine.status === "claimed" ? `${mine.mentorName || "A mentor"} is coming to you.` : `You're number ${waiting.findIndex((h) => h.id === mineId) + 1} in line.`}
                </p>
              )}
              <SimpleForm action={askForHelp.bind(null, event.id)} label={mine ? "Update" : "Ask for help"}>
                <input name="topic" required maxLength={150} defaultValue={mine?.topic} aria-label="What you're stuck on" placeholder="What are you stuck on?" className={input} />
                <input name="place" required maxLength={60} defaultValue={mine?.place} aria-label="Where you're sitting" placeholder="Where are you? e.g. Table 4" className={input} />
              </SimpleForm>
              {mine && (
                <div className="mt-3">
                  <ActionButton action={finishHelp.bind(null, event.id, mineId)} variant="light">
                    We&apos;re sorted
                  </ActionButton>
                </div>
              )}
            </section>
          )
        )}
        {event.helpOn && !helper && rsvp?.status !== "going" && <p className="mt-4 text-sm text-ink/60">Sign up for the event to ask for help.</p>}

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="text-lg font-semibold">
            {waiting.length} waiting
          </h2>
          {helper && (
            <ul className="mt-2 divide-y divide-ink/5 text-sm">
              {queue.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    <span className="font-medium">
                      {h.name}{h.place && ` · ${h.place}`}
                    </span>
                    <span className="block text-ink/60">{h.topic}</span>
                  </span>
                  {h.status === "waiting" ? (
                    <ActionButton action={takeHelp.bind(null, event.id, h.id)} variant="light">
                      I&apos;ll go
                    </ActionButton>
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="text-ink/50">{h.mentorName || "Taken"}</span>
                      <ActionButton action={finishHelp.bind(null, event.id, h.id)} variant="light">
                        Done
                      </ActionButton>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
