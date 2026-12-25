import { Suspense } from "react";
import Link from "next/link";
import { handOverOrder } from "@/app/actions/swag";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import TicketScanner from "@/components/portal/TicketScanner";
import { requireAdmin } from "@/lib/auth/dal";
import { site } from "@/lib/site";

export const metadata = { title: `Scan pickups · ${site.chapter}` };

export default function ScanPickupsPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading scanner…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireAdmin();
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-md px-4 py-10">
        <Link href="/admin/store" className="text-sm text-ink/60 hover:text-ink">
          ← Store
        </Link>
        <h1 className="mb-2 mt-3 text-2xl font-semibold tracking-tight">Scan pickups</h1>
        <p className="mb-5 text-sm text-ink/60">Scanning a buyer&apos;s code marks the order collected, so have the items ready.</p>
        <TicketScanner check={handOverOrder} kind="pickup" />
      </main>
      <SiteFooter />
    </>
  );
}
