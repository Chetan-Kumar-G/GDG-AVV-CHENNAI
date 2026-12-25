import { Suspense } from "react";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listAudit } from "@/lib/db/audit";
import { site } from "@/lib/site";

export const metadata = { title: `Activity · ${site.chapter}` };

export default function LogPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireAdmin();
  const entries = await listAudit();
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="log" />
        <h1 className="text-3xl font-semibold tracking-tight">Activity</h1>
        <p className="mt-1 text-sm text-ink/60">The last 200 changes made by admins.</p>
        <ul className="mt-6 divide-y divide-ink/5 rounded-3xl bg-surface px-6 py-2 text-sm ring-1 ring-ink/5">
          {entries.length === 0 && <li className="py-4 text-ink/50">Nothing yet.</li>}
          {entries.map((e) => (
            <li key={e.id} className="py-3">
              <span className="font-medium">{e.actorName}</span> · {e.action}
              <span className="block text-xs text-ink/50">{e.at.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</span>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
