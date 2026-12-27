import Link from "next/link";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import Sticker from "@/components/brand/Sticker";
import { site } from "@/lib/site";

export const metadata = { title: `Page not found · ${site.chapter}` };

export default function NotFound() {
  return (
    <>
    <PortalHeader />
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <Sticker name="brackets" className="mx-auto mb-4 w-56" />
      <p className="font-mono text-sm text-g-red">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">We can&apos;t find that page</h1>
      <p className="mt-3 text-ink/60">The link may be old, or the page may have been switched off.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/events" className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
          See events
        </Link>
        <Link href="/" className="rounded-full px-6 py-3 text-sm font-medium ring-1 ring-ink/10">
          Home
        </Link>
      </div>
    </main>
    <SiteFooter />
    </>
  );
}
