import Link from "next/link";
import QRCode from "qrcode";
import { wifiCode } from "@/lib/wifi";
import { deleteNews, postNews } from "@/app/actions/live";
import { optionalUser } from "@/lib/auth/dal";
import { listNews } from "@/lib/db/live";
import { getWifi } from "@/lib/db/access";
import { getRsvp } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import type { ClubEvent } from "@/lib/events";
import { canManageBoard } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { formatDateTime } from "@/lib/time";
import ActionButton from "./ActionButton";
import HelpButton from "./HelpButton";
import AutoRefresh from "./AutoRefresh";
import SimpleForm from "./SimpleForm";

async function WifiQr({ name, password }: { name: string; password: string }) {
  const src = await QRCode.toDataURL(wifiCode(name, password), { width: 320, margin: 2 });
  // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimise
  return <img src={src} alt="Wi-Fi QR code" width={160} height={160} className="rounded-xl" />;
}

/** Announcements, and the ways into the help queue and snack pickup. */
export default async function EventLive({ event, started, over }: { event: ClubEvent; started: boolean; over: boolean }) {
  const [user, news] = await Promise.all([optionalUser(), listNews(event.id)]);
  const organiser = user ? canManageBoard(user, event) : false;
  const helper = user && !over ? await isHelper(user, event) : false;
  // Who to find, and the Wi-Fi: only for people who are coming or running it.
  const inside = helper || (user && !over ? (await getRsvp(event.id, user.id))?.status === "going" : false);
  const wifi = inside ? await getWifi(event.id) : null;
  // The help button is for attendees, from half a day before the start.
  const attending = user && !over ? (await getRsvp(event.id, user.id))?.status === "going" : false;
  const soon = started || new Date(event.startsAt).getTime() - new Date().getTime() < 12 * 3600_000;
  const coordinators = inside ? [...(await getUsersByIds(event.coordinatorIds)).values()].map((u) => u.name) : [];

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
      {inside && (wifi?.name || wifi?.password || coordinators.length > 0) && (
        <dl className="mt-6 grid gap-3 rounded-3xl bg-surface p-6 text-sm ring-1 ring-ink/5 sm:grid-cols-2">
          {(wifi?.name || wifi?.password) && (
            <div>
              <dt className="text-ink/50">Wi-Fi</dt>
              <dd className="font-medium">{wifi.name || "Ask at the venue"}</dd>
              {wifi.password && <dd className="font-mono">{wifi.password}</dd>}
              {wifi.name && (
                <dd className="mt-3">
                  <WifiQr name={wifi.name} password={wifi.password} />
                  <span className="mt-1 block text-xs text-ink/50">Scan with another phone&apos;s camera to join</span>
                </dd>
              )}
            </div>
          )}
          {coordinators.length > 0 && (
            <div>
              <dt className="text-ink/50">Your coordinators</dt>
              <dd className="font-medium">{coordinators.join(", ")}</dd>
            </div>
          )}
        </dl>
      )}
      {user && attending && soon && <HelpButton eventId={event.id} userId={user.id} />}
      {user && !over && (attending || helper) && (
        <p className="mt-4 text-sm">
          <Link href={`/events/${event.slug}/lost`} className="text-g-blue hover:underline">
            Lost and found →
          </Link>
        </p>
      )}
      {!over && (event.helpOn || helper || organiser) && (
        <p className="mt-6 flex flex-wrap gap-4 text-sm">
          {(event.helpOn || helper) && (
            <Link href={`/events/${event.slug}/help`} className="rounded-full bg-ink px-5 py-2.5 font-medium text-surface">
              {helper ? "Help requests" : "Ask a mentor for help"}
            </Link>
          )}
          {organiser && (
            <Link href={`/events/${event.slug}/manage`} className="rounded-full px-5 py-2.5 font-medium ring-1 ring-ink/10">
              Run this event
            </Link>
          )}
          {helper && event.snackMenu && (
            <Link href={`/events/${event.slug}/pickup`} className="rounded-full px-5 py-2.5 font-medium ring-1 ring-ink/10">
              Snack counter
            </Link>
          )}
        </p>
      )}
    </>
  );
}
