import { Suspense } from "react";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import AnswerButton from "./AnswerButton";

type Search = Promise<Record<string, string | string[] | undefined>>;

async function Ask({ search, join }: { search: Search; join: boolean }) {
  const { token } = await search;
  return <AnswerButton token={typeof token === "string" ? token : ""} join={join} />;
}

export default function NewsletterAnswer({ search, join }: { search: Search; join: boolean }) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{join ? "Confirm your subscription" : "Unsubscribe"}</h1>
        <p className="mt-3 text-ink/60">{join ? "One click and you're on the list." : "Stop receiving the club newsletter at your address."}</p>
        <Suspense fallback={null}>
          <Ask search={search} join={join} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
