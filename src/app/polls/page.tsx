import { VoteForm } from "@/components/portal/ClubForms";
import Page from "@/components/portal/Page";
import { requireMember } from "@/lib/auth/dal";
import { listPolls, pollResults } from "@/lib/db/community";
import { site } from "@/lib/site";

export const metadata = { title: `Polls · ${site.chapter}` };

export default function PollsPage() {
  return (
    <Page title="Polls" intro="For club members. Results show once you've voted or the poll closes.">
      <List />
    </Page>
  );
}

async function List() {
  const me = await requireMember();
  const polls = await listPolls();
  const results = await Promise.all(polls.map((p) => pollResults(p, me.id)));
  if (!polls.length) return <p className="mt-8 text-sm text-ink/50">No polls yet.</p>;
  return (
    <ul className="mt-8 space-y-4">
      {polls.map((p, n) => {
        const r = results[n];
        return (
          <li key={p.id} className="space-y-4 rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
            <h2 className="font-semibold">
              {p.question} {!p.open && <span className="text-xs font-normal text-ink/50">Closed</span>}
            </h2>
            {(!p.open || r.mine !== undefined) && (
              <ul className="space-y-2 text-sm">
                {p.options.map((o, i) => (
                  <li key={o}>
                    <span className="flex justify-between gap-3">
                      <span>{o}</span>
                      <span className="text-ink/60">{r.counts[i]}</span>
                    </span>
                    <span className="mt-1 block h-2 rounded-full bg-ink/5">
                      <span className="block h-2 rounded-full bg-g-blue" style={{ width: `${r.total ? (100 * r.counts[i]) / r.total : 0}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {p.open && <VoteForm pollId={p.id} options={p.options} mine={r.mine} />}
          </li>
        );
      })}
    </ul>
  );
}
