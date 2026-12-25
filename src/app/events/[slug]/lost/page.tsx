import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { closeLost } from "@/app/actions/lost";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listLost } from "@/lib/db/lost";
import { getUsersByIds } from "@/lib/db/users";
import { getEventBySlug } from "@/lib/events-data";
import { lostRole } from "@/lib/lost-access";
import { site } from "@/lib/site";
import LostForm from "./LostForm";

export const metadata = { title: `Lost and found · ${site.chapter}` };

export default function LostPage(props: PageProps<"/events/[slug]/lost">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/lost">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const role = await lostRole(event, me);
  if (!role.canSee) redirect(`/events/${slug}`);
  const posts = await listLost(event.id);
  const people = await getUsersByIds(posts.map((p) => p.userId));

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-xl px-4 py-10">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Lost and found</h1>
        {role.canPost && (
          <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
            <LostForm eventId={event.id} />
          </section>
        )}
        <ul className="mt-6 space-y-3">
          {posts.length === 0 && <li className="text-sm text-ink/50">Nothing posted.</li>}
          {posts.map((p) => (
            <li key={p.id} className={`rounded-3xl bg-surface p-5 ring-1 ring-ink/5 ${p.returned ? "opacity-60" : ""}`}>
              <p className="font-medium">
                {p.returned ? "Returned" : p.kind === "lost" ? "Lost" : "Found"}: {p.text}
              </p>
              <p className="text-sm text-ink/60">{people.get(p.userId)?.name ?? "Deleted account"}</p>
              {p.hasPhoto && (
                // eslint-disable-next-line @next/next/no-img-element -- private, served by our own route
                <img src={`/api/lost/${p.id}`} alt={p.text} loading="lazy" className="mt-3 max-h-64 rounded-2xl" />
              )}
              <div className="mt-3 flex gap-2">
                {!p.returned && (role.helper || p.userId === me.id) && (
                  <ActionButton action={closeLost.bind(null, p.id, false)} variant="light">
                    Returned
                  </ActionButton>
                )}
                {(role.organiser || p.userId === me.id) && (
                  <ActionButton action={closeLost.bind(null, p.id, true)} variant="light" confirmText="Remove this post?">
                    Remove
                  </ActionButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
