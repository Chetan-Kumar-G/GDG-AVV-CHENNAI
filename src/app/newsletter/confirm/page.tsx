import NewsletterAnswer from "@/components/loop/NewsletterAnswer";
import { site } from "@/lib/site";

export const metadata = { title: `Confirm your subscription · ${site.chapter}`, robots: { index: false }, referrer: "no-referrer" as const };

export default function ConfirmPage({ searchParams }: PageProps<"/newsletter/confirm">) {
  return <NewsletterAnswer search={searchParams} join />;
}
