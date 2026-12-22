import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { links } from "@/lib/links";
import { site } from "@/lib/site";

export const metadata = { title: `Calendar · ${site.chapter}`, description: `Subscribe to ${site.chapter} events.` };

const button = "rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-ink/10 hover:bg-ink/5";

export default function CalendarPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-4xl font-semibold tracking-tight">Event calendar</h1>
        <p className="mt-3 max-w-xl text-ink/60">Subscribe once and new events show up in your own calendar.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {links.subscribeGoogle && (
            <a href={links.subscribeGoogle} target="_blank" rel="noopener noreferrer" className={button}>
              Subscribe in Google Calendar
            </a>
          )}
          {links.subscribeApple && (
            <a href={links.subscribeApple} className={button}>
              Subscribe in Apple / Outlook
            </a>
          )}
          <a href="/calendar.ics" download className={button}>
            Download all events (.ics)
          </a>
        </div>
        {links.googleCalendar && (
          <>
            <iframe
              src={links.googleCalendar}
              title={`${site.chapter} Google Calendar`}
              loading="lazy"
              className="mt-8 h-[600px] w-full rounded-3xl bg-white ring-1 ring-ink/5"
            />
            <a href={links.googleCalendar} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-g-blue hover:underline">
              Open the shared Google Calendar
            </a>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
