import { Suspense } from "react";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { getApplication } from "@/lib/db/applications";
import { site } from "@/lib/site";
import ApplyForm from "./ApplyForm";

export const metadata = { title: `Join a team · ${site.chapter}` };

export default function ApplyPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Join a team</h1>
        <Suspense fallback={<p className="mt-8 text-sm text-ink/50">Loading…</p>}>
          <Content />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Content() {
  const me = await requireUser();
  if (me.role !== "guest") return <p className="mt-6">You&apos;re already in the club.</p>;
  const mine = await getApplication(me.id);
  return (
    <div className="mt-6 space-y-5">
      {mine && (
        <p className="rounded-2xl bg-surface p-4 text-sm ring-1 ring-ink/5">
          {mine.status === "pending" ? `Your application for ${mine.team} is waiting for an answer. You can change it below.` : `Your application for ${mine.team} wasn't accepted this time. You're welcome to apply again.`}
        </p>
      )}
      <ApplyForm team={mine?.team} about={mine?.about} />
    </div>
  );
}
