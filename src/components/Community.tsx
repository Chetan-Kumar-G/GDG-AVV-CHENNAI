import Link from "next/link";
import { links } from "@/lib/links";
import { site } from "@/lib/site";
import { featureOn } from "@/lib/features-cache";

const button = "rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-ink/10 hover:bg-ink/5";

export default async function Community({ wide }: { wide?: boolean }) {
  const ai = await featureOn("ask");
  return (
    <section aria-labelledby="community" className={wide ? "mx-auto max-w-6xl px-5 py-24" : "mt-16"}>
      <div className="rounded-3xl bg-surface p-7 ring-1 ring-ink/5 sm:p-10">
        <h2 id="community" className="text-3xl font-semibold tracking-tight">
          Stay in the loop
        </h2>
        <p className="mt-2 max-w-xl text-ink/65">
          {links.discord ? "Join our Discord to chat, find teammates and get event news." : "Get event news here."}
          {links.telegram && " Or ask our Telegram bot about upcoming events."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {links.discord && (
            <a href={links.discord} target="_blank" rel="noopener noreferrer" className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface">
              Join our Discord
            </a>
          )}
          {links.telegram && (
            <a href={links.telegram} target="_blank" rel="noopener noreferrer" className={button}>
              Ask the Telegram bot
            </a>
          )}
          {site.chapterUrl && (
            <a href={site.chapterUrl} target="_blank" rel="noopener noreferrer" className={button}>
              Official chapter page
            </a>
          )}
          <Link href="/calendar" className={button}>
            Event calendar
          </Link>
          {ai && (
            <Link href="/ask" className={button}>
              Ask AI
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
