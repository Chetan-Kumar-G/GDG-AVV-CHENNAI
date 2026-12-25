import Link from "next/link";
import { optionalUser } from "@/lib/auth/dal";
import { getExtras } from "@/lib/db/extras";
import type { ClubEvent } from "@/lib/events";
import { judgingRole, publicRanking } from "@/lib/judging-access";

const link = "rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-ink/10 hover:bg-ink/5";

/** Project judging and the photo wall on an event's page, when the organiser has switched them on. */
export default async function EventExtras({ event }: { event: ClubEvent }) {
  if (event.status !== "published") return null;
  const user = await optionalUser();
  const role = user ? await judgingRole(event, user) : null;
  const extras = role?.extras ?? (await getExtras(event.id));
  const judged = extras.criteria.length > 0;
  if (!judged && !extras.wall) return null;
  const ranking = judged ? await publicRanking(event) : [];
  return (
    <>
      {ranking.length > 0 && (
        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
          <h2 className="text-2xl font-semibold">Projects</h2>
          <ol className="mt-4 space-y-3">
            {ranking.map((p) => (
              <li key={p.teamKey} className="flex gap-4 rounded-2xl p-4 ring-1 ring-ink/5">
                <span className="text-2xl font-semibold text-ink/40">{p.place ?? "–"}</span>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {p.title} <span className="font-normal text-ink/50">· {p.teamName}</span>
                  </p>
                  <p className="mt-1 break-words text-sm text-ink/70">{p.about}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-4 text-sm">
                    {p.average !== null && <span className="text-ink/50">{p.average} points</span>}
                    {([["Demo", p.url], ["Code", p.repoUrl], ["Video", p.demoUrl]] as const).map(
                      ([name, href]) =>
                        href && (
                          <a key={name} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-g-blue hover:underline">
                            {name} →
                          </a>
                        )
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {role?.entrant && !role.published && (
          <Link href={`/events/${event.slug}/submit`} className={link}>
            {role.open ? "Submit your project" : "Your submission"}
          </Link>
        )}
        {role?.judge && (
          <Link href={`/events/${event.slug}/judge`} className={link}>
            Judge the projects
          </Link>
        )}
        {extras.wall && (
          <Link href={`/events/${event.slug}/wall`} className={link}>
            Photo wall
          </Link>
        )}
      </div>
    </>
  );
}
