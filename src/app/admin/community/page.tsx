import { Suspense } from "react";
import { deleteTrack } from "@/app/actions/activities";
import { answerProposal, deleteAnnouncement, endPoll } from "@/app/actions/club";
import { TrackForm } from "@/components/portal/ActivityForms";
import { listTracks, trackCounts } from "@/lib/db/activities";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import { AnnouncementForm, PollForm } from "@/components/portal/ClubForms";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listAnnouncements, listPolls, listProposals } from "@/lib/db/community";
import { getUsersByIds } from "@/lib/db/users";
import { site } from "@/lib/site";

export const metadata = { title: `Community · ${site.chapter}` };

export default function CommunityAdminPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

async function Content() {
  const me = await requireAdmin();
  const [announcements, polls, proposals] = await Promise.all([listAnnouncements(), listPolls(), listProposals()]);
  const people = await getUsersByIds(proposals.map((p) => p.userId));
  const tracks = await listTracks();
  const counts = await Promise.all(tracks.map(trackCounts));
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="community" />
        <h1 className="text-3xl font-semibold tracking-tight">Community</h1>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Talk proposals</h2>
          {proposals.length === 0 && <p className="text-sm text-ink/50">None yet.</p>}
          <ul className="divide-y divide-ink/5 text-sm">
            {proposals.map((p) => (
              <li key={p.id} className="py-3">
                <p className="font-medium">
                  {p.title} · {people.get(p.userId)?.name ?? "Deleted account"}
                </p>
                <p className="mt-1 whitespace-pre-line text-ink/70">{p.about}</p>
                {p.status === "pending" ? (
                  <div className="mt-2 flex gap-3">
                    <ActionButton action={answerProposal.bind(null, p.id, true)}>Accept</ActionButton>
                    <ActionButton action={answerProposal.bind(null, p.id, false)} variant="light">
                      Reject
                    </ActionButton>
                  </div>
                ) : (
                  <p className="mt-1 text-ink/50">{p.status === "accepted" ? "Accepted" : "Rejected"}</p>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Announcements</h2>
          <AnnouncementForm />
          <ul className="mt-4 divide-y divide-ink/5 text-sm">
            {announcements.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                <span>{a.title}</span>
                <ActionButton action={deleteAnnouncement.bind(null, a.id)} variant="light" confirmText="Remove this announcement?">
                  Remove
                </ActionButton>
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Polls</h2>
          <PollForm />
          <ul className="mt-4 divide-y divide-ink/5 text-sm">
            {polls.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span>{p.question}</span>
                {p.open ? (
                  <ActionButton action={endPoll.bind(null, p.id)} variant="light" confirmText="Close this poll?">
                    Close
                  </ActionButton>
                ) : (
                  <span className="text-ink/50">Closed</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Study tracks</h2>
          <TrackForm />
          <ul className="mt-4 divide-y divide-ink/5 text-sm">
            {tracks.map((t, i) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {t.title}
                  <span className="block text-xs text-ink/50">
                    {counts[i].started} started · {counts[i].finished} finished
                  </span>
                </span>
                <ActionButton action={deleteTrack.bind(null, t.id)} variant="light" confirmText="Remove this track and everyone's progress on it?">
                  Remove
                </ActionButton>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
