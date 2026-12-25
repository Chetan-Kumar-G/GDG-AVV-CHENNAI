import { Suspense, type ReactNode } from "react";
import { removeContent } from "@/app/actions/content";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listCoupons, listResources, listSponsors, type Kind } from "@/lib/db/content";
import { site } from "@/lib/site";
import { CouponForm, ResourceForm, SponsorForm } from "./ContentForms";

export const metadata = { title: `Content · ${site.chapter}` };

export default function ContentPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

function Block({ title, kind, items, children }: { title: string; kind: Kind; items: { id: string; label: string }[]; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="my-3 divide-y divide-ink/5 text-sm">
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">{i.label}</span>
            <ActionButton action={removeContent.bind(null, kind, i.id, i.label)} variant="light" confirmText={`Remove ${i.label}?`}>
              Remove
            </ActionButton>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

async function Content() {
  const me = await requireAdmin();
  const [sponsors, resources, coupons] = await Promise.all([listSponsors(), listResources(), listCoupons()]);
  const day = (d: Date) => new Date(d.getTime() - 1).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="content" />
        <h1 className="text-3xl font-semibold tracking-tight">Content</h1>
        <Block title="Coupons" kind="coupons" items={coupons.map((c) => ({ id: c.id, label: `${c.id}: ${c.percent}% off${c.expires ? `, until ${day(c.expires)}` : ""}` }))}>
          <CouponForm />
        </Block>
        <Block title="Sponsors" kind="sponsors" items={sponsors.map((s) => ({ id: s.id, label: s.name }))}>
          <SponsorForm />
        </Block>
        <Block title="Resources" kind="resources" items={resources.map((r) => ({ id: r.id, label: r.title }))}>
          <ResourceForm />
        </Block>
      </main>
      <SiteFooter />
    </>
  );
}
