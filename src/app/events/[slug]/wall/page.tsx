import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { approvePhoto, removePhoto } from "@/app/actions/wall";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { optionalUser } from "@/lib/auth/dal";
import { getExtras } from "@/lib/db/extras";
import { isDbConfigured } from "@/lib/db/firestore";
import { listWall, wallPath, type WallPhoto } from "@/lib/db/wall";
import { getPublicEvent } from "@/lib/events-data";
import { site } from "@/lib/site";
import { wallRole } from "@/lib/wall-access";
import WallUpload from "./WallUpload";

export const metadata = { title: `Photo wall · ${site.chapter}` };

export default function WallPage(props: PageProps<"/events/[slug]/wall">) {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
          <Content params={props.params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

function Grid({ photos, title, children }: { photos: WallPhoto[]; title: string; children?: (p: WallPhoto) => React.ReactNode }) {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
      {photos.map((p, i) => (
        <li key={p.id} className="space-y-2">
          <a href={wallPath(p.id)} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by this site */}
            <img src={wallPath(p.id)} alt={`${title}, photo ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
          </a>
          {children?.(p)}
        </li>
      ))}
    </ul>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/wall">["params"] }) {
  await connection();
  if (!isDbConfigured()) notFound();
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  if (!event || !(await getExtras(event.id)).wall) notFound();
  const user = await optionalUser();
  const [role, all] = await Promise.all([user ? wallRole(event, user) : null, listWall(event.id)]);
  const approved = all.filter((p) => p.status === "approved").reverse();
  const pending = all.filter((p) => p.status === "pending");
  const waiting = role?.organiser ? pending : [];
  const mine = pending.filter((p) => p.userId === user?.id && !role?.organiser);
  return (
    <>
      <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
        ← {event.title}
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Photo wall</h1>
      <div className="mt-5">
        {role?.canAdd ? (
          <WallUpload eventId={event.id} />
        ) : (
          <p className="text-sm text-ink/60">
            {!user ? (
              <Link href="/login" className="text-g-blue underline">
                Sign in to add photos
              </Link>
            ) : !role?.attending ? (
              "Only people with a place at this event can add photos."
            ) : (
              "The wall takes photos from a day before the event until three days after."
            )}
          </p>
        )}
      </div>
      {waiting.length > 0 && (
        <section className="mt-8 rounded-3xl bg-g-yellow/10 p-5 ring-1 ring-g-yellow/40">
          <h2 className="font-semibold">Waiting for approval ({waiting.length})</h2>
          <Grid photos={waiting} title={event.title}>
            {(p) => (
              <div className="flex flex-wrap gap-2 text-sm">
                <ActionButton action={approvePhoto.bind(null, p.id)}>Approve</ActionButton>
                <ActionButton action={removePhoto.bind(null, p.id)} variant="light">
                  Reject
                </ActionButton>
              </div>
            )}
          </Grid>
        </section>
      )}
      {mine.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">Yours, waiting for approval</h2>
          <Grid photos={mine} title={event.title}>
            {(p) => (
              <ActionButton action={removePhoto.bind(null, p.id)} variant="light">
                Remove
              </ActionButton>
            )}
          </Grid>
        </section>
      )}
      <section className="mt-8">
        {approved.length ? (
          <Grid photos={approved} title={event.title}>
            {(p) =>
              user && (role?.organiser || p.userId === user.id) ? (
                <ActionButton action={removePhoto.bind(null, p.id)} variant="light" confirmText="Remove this photo?">
                  Remove
                </ActionButton>
              ) : null
            }
          </Grid>
        ) : (
          <p className="text-sm text-ink/50">No photos yet.</p>
        )}
      </section>
    </>
  );
}
