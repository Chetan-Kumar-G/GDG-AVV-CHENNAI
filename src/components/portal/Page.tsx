import { Suspense, type ReactNode } from "react";
import PortalHeader from "./PortalHeader";
import SiteFooter from "@/components/SiteFooter";

/** The frame shared by the simple club pages. */
export default function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
        {intro && <p className="mt-2 text-sm text-ink/60">{intro}</p>}
        <Suspense fallback={<p className="mt-8 text-sm text-ink/50">Loading…</p>}>{children}</Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
