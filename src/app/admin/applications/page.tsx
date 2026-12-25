import { Suspense } from "react";
import { decideApplication } from "@/app/actions/apply";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listApplications } from "@/lib/db/applications";
import { getUsersByIds } from "@/lib/db/users";
import { site } from "@/lib/site";

export const metadata = { title: `Applications · ${site.chapter}` };

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireAdmin();
  const all = (await listApplications()).sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending") || b.createdAt.getTime() - a.createdAt.getTime());
  const people = await getUsersByIds(all.map((a) => a.id));
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="applications" />
        <h1 className="text-3xl font-semibold tracking-tight">Applications</h1>
        <ul className="mt-6 space-y-3">
          {all.length === 0 && <li className="text-sm text-ink/50">No applications yet.</li>}
          {all.map((a) => (
            <li key={a.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
              <p className="font-semibold">
                {people.get(a.id)?.name ?? "Deleted account"} · {a.team}
              </p>
              <p className="text-sm text-ink/60">{people.get(a.id)?.email}</p>
              <p className="mt-2 whitespace-pre-line text-sm">{a.about}</p>
              {a.status === "pending" ? (
                <div className="mt-3 flex gap-3">
                  <ActionButton action={decideApplication.bind(null, a.id, true)} confirmText="Make them a member?">
                    Accept
                  </ActionButton>
                  <ActionButton action={decideApplication.bind(null, a.id, false)} variant="light" confirmText="Reject this application?">
                    Reject
                  </ActionButton>
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink/50">{a.status === "accepted" ? "Accepted" : "Rejected"}</p>
              )}
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
