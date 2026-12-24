import { Suspense } from "react";
import { redirect } from "next/navigation";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";

export const metadata = { title: `Verify a certificate · ${site.chapter}` };

export default function VerifyPage(props: PageProps<"/verify">) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Verify a certificate</h1>
        <p className="mt-2 text-sm text-ink/60">Type the certificate ID printed at the bottom, or paste its web address.</p>
        <Suspense>
          <Lookup searchParams={props.searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Lookup({ searchParams }: { searchParams: PageProps<"/verify">["searchParams"] }) {
  const { id } = await searchParams;
  const typed = typeof id === "string" ? id.trim() : "";
  const found = typed.match(/(?:^|\/certificate\/)([\w-]{22})\/?$/)?.[1];
  if (found) redirect(`/certificate/${found}`);
  return (
    <form action="/verify" className="mt-6 space-y-3">
      <input name="id" required defaultValue={typed} aria-label="Certificate ID" className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 font-mono text-sm" />
      {typed && <p className="text-sm text-g-red">That doesn&apos;t look like a certificate ID. It is 22 characters long.</p>}
      <button className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">Check</button>
    </form>
  );
}
