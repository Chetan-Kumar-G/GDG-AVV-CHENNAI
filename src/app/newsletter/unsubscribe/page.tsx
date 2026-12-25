import NewsletterAnswer from "@/components/loop/NewsletterAnswer";
import { site } from "@/lib/site";

export const metadata = { title: `Unsubscribe · ${site.chapter}`, robots: { index: false }, referrer: "no-referrer" as const };

export default function UnsubscribePage({ searchParams }: PageProps<"/newsletter/unsubscribe">) {
  return <NewsletterAnswer search={searchParams} join={false} />;
}
