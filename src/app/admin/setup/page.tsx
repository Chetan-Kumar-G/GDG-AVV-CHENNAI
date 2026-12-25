import { isBackupMailSet } from "@/lib/backup-mail";
import { Suspense } from "react";
import { dismissErrors, sendTestEmail } from "@/app/actions/setup";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import FeatureForm from "@/components/portal/FeatureForm";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { alertChannel } from "@/lib/alerts";
import { requireAdmin } from "@/lib/auth/dal";
import { listErrors } from "@/lib/db/errors";
import { lastBackup, readOff } from "@/lib/db/settings";
import { listTeam } from "@/lib/db/users";
import { listPublicEvents } from "@/lib/events-data";
import { checklist } from "@/lib/setup";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `Setup · ${site.chapter}` };

export default function SetupPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

async function Content() {
  const me = await requireAdmin();
  const [off, errors, backup, team, events] = await Promise.all([readOff(), listErrors(), lastBackup(), listTeam(), listPublicEvents()]);
  const items = checklist(process.env, {
    contactEmail: team.find((u) => u.role === "admin")?.email ?? site.contactEmail,
    teamSize: team.length,
    upcoming: events.upcoming.length,
    lastBackup: backup,
    alerts: alertChannel() !== null,
    autoBackup: isBackupMailSet() && Boolean(process.env.CRON_SECRET),
  });
  const todo = items.filter((i) => !i.done).length;
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="setup" />
        <h1 className="text-3xl font-semibold tracking-tight">Setup</h1>

        <section className={card}>
          <h2 className="text-lg font-semibold">{todo ? `${todo} still to set up` : "Everything is set up"}</h2>
          <ul className="mt-3 divide-y divide-ink/5">
            {items.map((i) => (
              <li key={i.title} className="flex gap-3 py-2.5 text-sm">
                <span aria-hidden className={i.done ? "text-success" : "text-g-red"}>
                  {i.done ? "✓" : "✗"}
                </span>
                <div>
                  <p className="font-medium">
                    {i.title}
                    <span className="sr-only">{i.done ? ": done" : ": not done"}</span>
                  </p>
                  {!i.done && <p className="text-ink/60">{i.fix}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Email</h2>
          <p className="mb-4 text-sm text-ink/60">Sends one message to your own address.</p>
          <ActionButton action={sendTestEmail} variant="light">
            Send test email
          </ActionButton>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Pages</h2>
          <p className="mb-4 text-sm text-ink/60">Untick a page to take it out of the menu and close it. Nothing is deleted.</p>
          <FeatureForm off={off} />
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Backup</h2>
          <p className="mb-4 text-sm text-ink/60">
            {backup ? `Last downloaded ${formatDateTime(backup.toISOString())}.` : "Never downloaded."} The file holds members&apos; personal details, so keep it private. Passwords are left out.
          </p>
          <a href="/api/backup" download className="inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface">
            Download backup
          </a>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Recent errors</h2>
          {errors.length === 0 ? (
            <p className="text-sm text-ink/50">None recorded.</p>
          ) : (
            <>
              <ul className="mb-4 divide-y divide-ink/5">
                {errors.map((e) => (
                  <li key={e.id} className="py-2.5 text-sm">
                    <p className="font-medium">
                      {e.where} <span className="font-normal text-ink/50">· {e.count}× · last {formatDateTime(e.at.toISOString())}</span>
                    </p>
                    <p className="break-words text-ink/60">{e.message}</p>
                  </li>
                ))}
              </ul>
              <ActionButton action={dismissErrors} variant="light">
                Clear list
              </ActionButton>
            </>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
