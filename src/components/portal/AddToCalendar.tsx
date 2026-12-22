import { googleCalendarUrl } from "@/lib/calendar";
import type { ClubEvent } from "@/lib/events";
import { siteUrl } from "@/lib/links";

const button = "rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5";

export default function AddToCalendar({ event }: { event: ClubEvent }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={googleCalendarUrl(event, siteUrl)} target="_blank" rel="noopener noreferrer" className={button}>
        Add to Google Calendar
      </a>
      <a href={`/events/${event.slug}/calendar.ics`} download className={button}>
        Apple / Outlook (.ics)
      </a>
    </div>
  );
}
