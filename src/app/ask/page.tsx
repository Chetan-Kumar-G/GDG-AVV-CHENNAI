import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";
import AskBox from "./AskBox";

export const metadata = { title: `Ask · ${site.chapter}`, description: `Ask about events at ${site.chapter}.` };

export default function AskPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <p className="font-mono text-sm text-g-green">{"<ask />"}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Ask about our events</h1>
        <AskBox />
      </main>
      <SiteFooter />
    </>
  );
}
