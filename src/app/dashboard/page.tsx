import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import PortalHeader from "@/components/portal/PortalHeader";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";
import ProfileForm from "./ProfileForm";
import MyTasks from "./MyTasks";
import { getMyOpenTasks, listUpcomingForTeam } from "@/lib/events-data";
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
  const [tasks, events] = await Promise.all([getMyOpenTasks(user.id), listUpcomingForTeam()]);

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
              {user.designation}
              {user.team ? ` · ${user.team}` : ""}
              {user.role === "admin" ? " · Admin" : ""}
            </p>
            <p className="mt-1 break-all text-sm text-ink/50">{user.email}</p>
          </div>
          <Link
            href="/change-password"
            className="self-start rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5 sm:self-center"
          >
            Change password
          </Link>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
          <section className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
            <h2 className="text-lg font-semibold">
              My tasks <span className="font-normal text-ink/50">{tasks.length}</span>
            </h2>
            <p className="mb-2 mt-1 text-sm text-ink/60">Work assigned to you across all events.</p>
            <MyTasks tasks={tasks} />
          </section>
          <section className="rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
            <h2 className="text-lg font-semibold">Upcoming events</h2>
            <p className="mb-3 mt-1 text-sm text-ink/60">Open a board to see who&apos;s doing what.</p>
            {events.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink/50">No upcoming events.</p>
            ) : (
              <ul className="space-y-2">
                {events.map((e) => (
                  <li key={e.id}>
                    <Link href={`/events/${e.slug}/board`} className="block rounded-2xl px-3 py-2.5 ring-1 ring-ink/5 hover:bg-ink/[0.03]">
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
            This shows on the public team page. Your designation, team and email are set by a club admin.
          </p>
          <ProfileForm user={user} />
        </section>
      </main>
    </>
  );
}
