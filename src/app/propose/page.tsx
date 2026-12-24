import { ProposalForm } from "@/components/portal/ClubForms";
import Page from "@/components/portal/Page";
import { requireUser } from "@/lib/auth/dal";
import { listUserProposals } from "@/lib/db/community";
import { site } from "@/lib/site";

export const metadata = { title: `Propose a talk · ${site.chapter}` };

export default function ProposePage() {
  return (
    <Page title="Propose a talk" intro="Anyone with an account can suggest a talk or workshop to give.">
      <Content />
    </Page>
  );
}

async function Content() {
  const me = await requireUser();
  const mine = await listUserProposals(me.id);
  return (
    <div className="mt-8 space-y-8">
      <ProposalForm />
      {mine.length > 0 && (
        <ul className="divide-y divide-ink/5 text-sm">
          {mine.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-3">
              <span>{p.title}</span>
              <span className="text-ink/50">{p.status === "pending" ? "Waiting" : p.status === "accepted" ? "Accepted" : "Not this time"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
