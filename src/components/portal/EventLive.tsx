import Link from "next/link";
import { deleteNews, postNews } from "@/app/actions/live";
import { optionalUser } from "@/lib/auth/dal";
import { listNews } from "@/lib/db/live";
import type { ClubEvent } from "@/lib/events";
import { canManageBoard } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { formatDateTime } from "@/lib/time";
import ActionButton from "./ActionButton";
import AutoRefresh from "./AutoRefresh";
import SimpleForm from "./SimpleForm";

/** Announcements, and the ways into the help queue and snack pickup. */
export default async function EventLive({ event, started, over }: { event: ClubEvent; started: boolean; over: boolean }) {
  const [user, news] = await Promise.all([optionalUser(), listNews(event.id)]);
  const organiser = user ? canManageBoard(user, event) : false;
  const helper = user && event.snacksOn && !over ? await isHelper(user, event) : false;

  return (
    <>
      {started && !over && <AutoRefresh seconds={60} />}
      {(news.length > 0 || (organiser && !over)) && (
        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="text-2xl font-semibold">Announcements</h2>
          <ul className="mt-2 divide-y divide-ink/5">
            {news.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-3 py-3">
                <span>
                  <span className="block">{n.text}</span>
                  <span className="text-xs text-ink/50">{formatDateTime(n.createdAt.toISOString())}</span>
                </span>
                {organiser && (
                  <ActionButton action={deleteNews.bind(null, event.id, n.id)} variant="light" confirmText="Remove this announcement?">
                    Remove
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
          {organiser && !over && (
            <div className="mt-3">
              <SimpleForm action={postNews.bind(null, event.id)} label="Announce">
                <input name="text" required maxLength={200} aria-label="Announcement" placeholder="Lunch is ready in the lobby" className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]" />
              </SimpleForm>
            </div>
          )}
        </section>
      )}
      {!over && (event.helpOn || helper) && (
        <p className="mt-6 flex flex-wrap gap-4 text-sm">
          {event.helpOn && (
            <Link href={`/events/${event.slug}/help`} className="rounded-full bg-ink px-5 py-2.5 font-medium text-surface">
              Ask a mentor for help
            </Link>
          )}
          {helper && (
            <Link href={`/events/${event.slug}/pickup`} className="rounded-full px-5 py-2.5 font-medium ring-1 ring-ink/10">
              Hand out snacks
            </Link>
          )}
        </p>
      )}
    </>
  );
}
