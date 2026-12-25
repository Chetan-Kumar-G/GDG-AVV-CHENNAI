import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/auth/dal";
import { canManageBoard, getEventBySlug, getEventTasks, listActiveMembers } from "@/lib/events-data";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import StatusBadge from "@/components/portal/StatusBadge";
import { formatDateTime } from "@/lib/time";
import { site } from "@/lib/site";
import TaskBoard from "./TaskBoard";

export const metadata = { title: `Task board · ${site.chapter}` };

export default function BoardPage(props: PageProps<"/events/[slug]/board">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading the board…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/board">["params"] }) {
  const me = await requireMember(); // any active member can see the board
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const canManage = canManageBoard(me, event);
  const [tasks, members] = await Promise.all([getEventTasks(event.id), canManage ? listActiveMembers() : Promise.resolve([])]);
  const done = tasks.filter((t) => t.status === "done").length;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link href={me.role === "admin" ? "/admin/events" : "/dashboard"} className="text-sm text-ink/60 hover:text-ink">
          ← {me.role === "admin" ? "All events" : "My profile"}
        </Link>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <StatusBadge status={event.status} />
              <span className="text-ink/50">{event.kind}</span>
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{event.title}</h1>
            <p className="mt-1 text-sm text-ink/60">
              {formatDateTime(event.startsAt)}
              {event.venue ? ` · ${event.venue}` : ""} · Lead: {event.lead?.name ?? "not set"}
            </p>
          </div>
          <div className="min-w-48">
            <div className="flex justify-between text-xs text-ink/60">
              <span>Progress</span>
              <span>
                {done}/{tasks.length} done
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink/5">
              <div className="h-full rounded-full bg-g-green transition-all" style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
            </div>
          </div>
        </div>
        {canManage && (
          <Link href={`/events/${event.slug}/attendees`} className="mr-4 mt-3 inline-block text-sm text-g-blue hover:underline">
            Attendees and feedback
          </Link>
        )}
        {me.role === "admin" && (
          <Link href={`/admin/events/${event.id}`} className="mt-3 inline-block text-sm text-g-blue hover:underline">
            Edit event details
          </Link>
        )}

        <TaskBoard eventId={event.id} tasks={tasks} members={members} canManage={canManage} meId={me.id} />
      </main>
      <SiteFooter />
    </>
  );
}
