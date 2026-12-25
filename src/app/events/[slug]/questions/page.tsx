import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { handleQuestion, voteQuestion } from "@/app/actions/activities";
import ActionButton from "@/components/portal/ActionButton";
import { LiveRefresh, QuestionForm } from "@/components/portal/ActivityForms";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listQuestions } from "@/lib/db/activities";
import { getUsersByIds } from "@/lib/db/users";
import { questionsOpen } from "@/lib/events";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Live questions · ${site.chapter}` };

export default function QuestionsPage(props: PageProps<"/events/[slug]/questions">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading questions…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/questions">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || (event.status !== "published" && !canManageBoard(me, event))) notFound();
  const manage = canManageBoard(me, event);
  const open = questionsOpen(event);
  const questions = await listQuestions(event.id);
  // Names are shown only to the people running the event, so nobody is shy about asking.
  const people = manage ? await getUsersByIds(questions.map((q) => q.userId)) : null;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Live questions</h1>
        <p className="mt-2 text-sm text-ink/60">{open ? "Vote up the ones you want answered. The list updates by itself." : "Questions are closed."}</p>
        {open && (
          <div className="mt-6">
            <QuestionForm eventId={event.id} />
            <LiveRefresh />
          </div>
        )}
        <ul className="mt-6 space-y-3">
          {questions.length === 0 && <li className="text-sm text-ink/50">No questions yet.</li>}
          {questions.map((q) => {
            const voted = q.votes.includes(me.id);
            return (
              <li key={q.id} className={`rounded-3xl bg-surface p-5 ring-1 ring-ink/5 ${q.answered ? "opacity-60" : ""}`}>
                <p className="whitespace-pre-line break-words">{q.text}</p>
                <p className="mt-1 text-xs text-ink/50">
                  {q.votes.length} {q.votes.length === 1 ? "vote" : "votes"}
                  {q.answered && " · Answered"}
                  {people && ` · ${people.get(q.userId)?.name ?? "Deleted account"}`}
                </p>
                <div className="mt-3 flex flex-wrap items-start gap-3">
                  {open && !q.answered && (
                    <ActionButton key={String(voted)} action={voteQuestion.bind(null, q.id, event.id, !voted)} variant={voted ? "dark" : "light"}>
                      {voted ? "Voted" : "Vote up"}
                    </ActionButton>
                  )}
                  {manage && !q.answered && (
                    <ActionButton action={handleQuestion.bind(null, q.id, event.id, "answered")} variant="light">
                      Mark answered
                    </ActionButton>
                  )}
                  {manage && (
                    <ActionButton action={handleQuestion.bind(null, q.id, event.id, "remove")} variant="danger" confirmText="Remove this question?">
                      Remove
                    </ActionButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
