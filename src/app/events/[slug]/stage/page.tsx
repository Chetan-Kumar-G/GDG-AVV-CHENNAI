import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import Stage from "@/components/stage/Stage";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { listEventRsvps } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getPublicEvent } from "@/lib/events-data";
import { site } from "@/lib/site";

export const metadata = { title: `Stage screen · ${site.chapter}`, robots: { index: false } };

export default function StagePage(props: PageProps<"/events/[slug]/stage">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/stage">["params"] }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  if (!event) notFound();

  // Anyone can use the tools. Only the people running the event get the list of who's coming:
  // those checked in, or everyone signed up before check-in starts.
  const me = await optionalUser();
  let attendees: string[] = [];
  if (me && canManageBoard(me, event)) {
    const going = (await listEventRsvps(event.id)).filter((r) => r.status === "going");
    const present = going.filter((r) => r.checkedInAt);
    const rows = present.length ? present : going;
    const people = await getUsersByIds(rows.map((r) => r.userId));
    attendees = rows.flatMap((r) => people.get(r.userId)?.name ?? []).sort();
  }

  return <Stage slug={event.slug} title={event.title} photos={event.photoUrls} attendees={attendees} />;
}
