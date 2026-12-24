import { StepsForm } from "@/components/portal/ActivityForms";
import Page from "@/components/portal/Page";
import { requireUser } from "@/lib/auth/dal";
import { listProgress, listTracks } from "@/lib/db/activities";
import { site } from "@/lib/site";

export const metadata = { title: `Study tracks · ${site.chapter}` };

export default function LearnPage() {
  return (
    <Page title="Study tracks" intro="Tick off each step as you finish it. Only you see your own ticks.">
      <Content />
    </Page>
  );
}

async function Content() {
  const me = await requireUser();
  const [tracks, progress] = await Promise.all([listTracks(), listProgress(me.id)]);
  if (!tracks.length) return <p className="mt-8 text-sm text-ink/50">No tracks yet.</p>;
  return (
    <ul className="mt-8 space-y-4">
      {tracks.map((t) => {
        const done = progress.get(t.id) ?? [];
        return (
          <li key={t.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
            <h2 className="font-semibold">{t.title}</h2>
            <p className="mb-3 text-xs text-ink/50">
              {done.length} of {t.steps.length} done
            </p>
            <StepsForm trackId={t.id} steps={t.steps} done={done} />
          </li>
        );
      })}
    </ul>
  );
}
