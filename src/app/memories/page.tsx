import { Suspense } from "react";
import { Patrick_Hand } from "next/font/google";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listPages } from "@/lib/db/memories";
import { emptyBody, parseBody } from "@/lib/memory";
import { site } from "@/lib/site";
import MemoryBook from "./MemoryBook";

const hand = Patrick_Hand({ weight: "400", subsets: ["latin"], variable: "--font-hand" });

export const metadata = { title: `My memory book · ${site.chapter}` };

export default function MemoriesPage(props: PageProps<"/memories">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Opening your book…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/memories">["searchParams"] }) {
  const me = await requireUser();
  const { capture, event } = await searchParams;
  const pages = (await listPages(me.id)).map((p) => ({
    id: p.id,
    month: p.createdAt.toLocaleDateString("en-IN", { month: "long", timeZone: "Asia/Kolkata" }).toLowerCase(),
    body: parseBody(p.body) ?? emptyBody(),
  }));

  return (
    <>
      <PortalHeader user={me} />
      <main data-memory className={`mx-auto max-w-5xl px-3 py-8 sm:px-6 ${hand.variable}`}>
        <h1 className="text-2xl font-semibold tracking-tight">My memory book</h1>
        <p className="mt-1 mb-4 text-sm text-ink/60">Only you can see this. Draw, type, stick things in, and tape in your photos.</p>
        <MemoryBook initial={pages} capture={capture === "1"} eventName={typeof event === "string" ? event.slice(0, 80) : ""} />
      </main>
      <SiteFooter />
    </>
  );
}
