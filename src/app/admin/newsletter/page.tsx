import { Suspense } from "react";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { activeReaders, listMailings } from "@/lib/db/newsletter";
import { newsletterReady } from "@/lib/newsletter";
import { site } from "@/lib/site";
import { formatDateTime } from "@/lib/time";
import NewsletterWriter from "./NewsletterWriter";

export const metadata = { title: `Newsletter · ${site.chapter}` };

export default function NewsletterAdminPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

async function Content() {
  const me = await requireAdmin();
  const [readers, mailings] = await Promise.all([activeReaders(), listMailings()]);
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="newsletter" />
        <h1 className="text-3xl font-semibold tracking-tight">Newsletter</h1>
        <p className="mt-1 text-sm text-ink/60">{readers.length} confirmed subscriber{readers.length === 1 ? "" : "s"}.</p>
        <section className={card}>
          {newsletterReady() ? (
            <NewsletterWriter readers={readers.length} />
          ) : (
            <p className="text-sm">Email isn&apos;t set up. Add BREVO_API_KEY, EMAIL_FROM and NEXT_PUBLIC_SITE_URL to turn the newsletter on.</p>
          )}
        </section>
        {mailings.length > 0 && (
          <section className={card}>
            <h2 className="mb-2 text-lg font-semibold">Sent</h2>
            <ul className="divide-y divide-ink/5 text-sm">
              {mailings.slice(0, 20).map((m) => (
                <li key={m.id} className="py-2">
                  {m.subject}
                  <span className="text-ink/50">
                    {" "}
                    · {formatDateTime(m.createdAt.toISOString())} · {m.sent} sent{m.done ? "" : ", still going"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
