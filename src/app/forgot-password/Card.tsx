import type { ReactNode } from "react";
import Link from "next/link";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";

export default function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
    <PortalHeader />
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
        <h1 className="mb-5 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
        <Link href="/login" className="mt-5 block text-center text-sm text-ink/60 hover:text-ink">
          Back to sign in
        </Link>
      </div>
    </main>
    <SiteFooter />
    </>
  );
}
