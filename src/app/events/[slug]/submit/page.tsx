import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { submitProject } from "@/app/actions/judging";
import Countdown from "@/components/Countdown";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import { Field, TextArea } from "@/components/portal/ui";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { getSubmission } from "@/lib/db/extras";
import { eventForSlug, judgingRole } from "@/lib/judging-access";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Submit your project · ${site.chapter}`, robots: { index: false } };

export default function SubmitPage(props: PageProps<"/events/[slug]/submit">) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
          <Content params={props.params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/submit">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await eventForSlug(slug);
  if (!event) notFound();
  const role = await judgingRole(event, me);
  if (!role.on) notFound();
  const mine = role.entrant ? await getSubmission(event.id, role.teamKey) : null;
  const open = role.open && !role.published;
  return (
    <>
      <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
        ← {event.title}
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Submit your project</h1>
      <p className="mt-2 text-sm text-ink/60">Judged on: {role.extras.criteria.join(", ")}.</p>
      {open && role.extras.closesAt && (
        <Countdown to={role.extras.closesAt.toISOString()} label="Submissions close in" spoken={`Submissions close ${formatDateTime(role.extras.closesAt.toISOString())}`} color="#EA4335" />
      )}
      {!role.entrant ? (
        <p className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">Only people with a place at this event can submit.</p>
      ) : !open ? (
        <p className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          Submissions are closed. {mine?.title ? `Yours is in: ${mine.title}.` : "Nothing was submitted for your team."}
        </p>
      ) : (
        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <p className="mb-4 text-sm text-ink/60">
            Submitting as <strong>{role.teamName}</strong>. Anyone on the team can edit it. Your links become public with the results.
          </p>
          <SimpleForm action={submitProject.bind(null, event.id)} label={mine ? "Update project" : "Submit project"}>
            <Field label="Project name" name="title" required maxLength={80} defaultValue={mine?.title} />
            <TextArea label="What does it do?" name="about" required rows={5} maxLength={1500} defaultValue={mine?.about} />
            <Field label="Live demo link" name="url" type="url" placeholder="https://" defaultValue={mine?.url} />
            <Field label="Code link" name="repoUrl" type="url" placeholder="https://github.com/…" defaultValue={mine?.repoUrl} />
            <Field label="Demo video link" name="demoUrl" type="url" placeholder="https://youtu.be/…" defaultValue={mine?.demoUrl} />
          </SimpleForm>
        </section>
      )}
    </>
  );
}
