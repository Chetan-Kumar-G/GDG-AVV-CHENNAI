import PortfolioCard from "./PortfolioCard";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";
import MyEvents from "./MyEvents";
import Running from "./Running";
import TelegramCard from "./TelegramCard";
import ProfileForm from "./ProfileForm";
import MyTasks from "./MyTasks";
import { getMyOpenTasks, listPublicEvents, listUpcomingForTeam } from "@/lib/events-data";
import PhotoUpload from "./PhotoUpload";
import AvatarStudio from "@/components/brand/AvatarStudio";
import YourData from "./YourData";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: `My profile · ${site.chapter}` };

export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading your profile…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const user = await requireUser();
  const { pw } = await searchParams;
  // Google sign-ups see public events only: no tasks, drafts or boards.
  const guest = user.role === "guest";
  const [tasks, events] = await Promise.all([
    guest ? [] : getMyOpenTasks(user.id),
    guest ? listPublicEvents().then((e) => e.upcoming.filter((x) => x.status === "published").slice(0, 6)) : listUpcomingForTeam(),
  ]);

  return (
    <>
      <PortalHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {pw === "changed" && (
          <p className="mb-6 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">Your password has been updated.</p>
        )}

        <section className="flex flex-col gap-5 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:flex-row sm:items-center sm:p-8">
          <Avatar name={user.name} url={user.avatarUrl} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
            <p className="mt-1 text-sm text-ink/60">
              {guest ? "Not a club member yet" : user.designation}
              {user.team ? ` · ${user.team}` : ""}
              {user.role === "admin" ? " · Admin" : ""}
            </p>
            <p className="mt-1 break-all text-sm text-ink/50">{user.email}</p>
          </div>
          {user.hasPassword && (
            <Link
              href="/change-password"
              className="self-start rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5 sm:self-center"
            >
              Change password
            </Link>
          )}
        </section>

        <Link href="/memories" className="mt-6 block rounded-3xl bg-surface p-6 ring-1 ring-ink/5 hover:bg-ink/[0.03] sm:p-8">
          <span className="text-lg font-semibold">📔 My memory book</span>
          <span className="mt-1 block text-sm text-ink/60">Private notes, doodles and photos from your events.</span>
        </Link>

        <Suspense fallback={null}>
          <MyEvents userId={user.id} />
        </Suspense>

        {!guest && (
          <Suspense fallback={null}>
            <Running userId={user.id} />
          </Suspense>
        )}

        <div className={`mt-6 grid gap-6 ${guest ? "" : "lg:grid-cols-[3fr_2fr]"}`}>
          {!guest && (
          <section className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
            <h2 className="text-lg font-semibold">
              My tasks <span className="font-normal text-ink/50">{tasks.length}</span>
            </h2>
            <p className="mb-2 mt-1 text-sm text-ink/60">Work assigned to you across all events.</p>
            <MyTasks tasks={tasks} />
          </section>
          )}
          <section className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
            <h2 className="text-lg font-semibold">Upcoming events</h2>
            <p className="mb-3 mt-1 text-sm text-ink/60">{guest ? "Open an event for details and registration." : "Open a board to see who's doing what."}</p>
            {events.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink/50">No upcoming events.</p>
            ) : (
              <ul className="space-y-2">
                {events.map((e) => (
                  <li key={e.id}>
                    <Link href={guest ? `/events/${e.slug}` : `/events/${e.slug}/board`} className="block rounded-2xl px-3 py-2.5 ring-1 ring-ink/5 hover:bg-ink/[0.03]">
                      <span className="font-medium">{e.title}</span>
                      {e.lead?.id === user.id && (
                        <span className="ml-2 rounded-full bg-g-blue/10 px-2 py-0.5 text-[11px] font-medium text-g-blue">You lead</span>
                      )}
                      <span className="block text-xs text-ink/60">{formatDateTime(e.startsAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Edit profile</h2>
          <p className="mb-6 mt-1 text-sm text-ink/60">
            {guest
              ? "Club admins can see these details."
              : "This shows on the public team page. Your designation, team and email are set by a club admin."}
          </p>
          <PhotoUpload />
          <ProfileForm user={user} />
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Your GDG avatar</h2>
          <p className="mb-5 mt-1 text-sm text-ink/60">Your photo in the official round frame, for LinkedIn and other profiles.</p>
          <AvatarStudio name={user.name} photo={user.avatarUrl} />
        </section>

        <Suspense fallback={null}>
          <PortfolioCard userId={user.id} />
        </Suspense>

        <Suspense fallback={null}>
          <TelegramCard userId={user.id} />
        </Suspense>

        <YourData usePassword={user.hasPassword} isAdmin={user.role === "admin"} />
      </main>
      <SiteFooter />
    </>
  );
}
