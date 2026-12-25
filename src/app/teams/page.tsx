import { deleteTeam } from "@/app/actions/activities";
import ActionButton from "@/components/portal/ActionButton";
import { TeamPostForm } from "@/components/portal/ActivityForms";
import Page from "@/components/portal/Page";
import { requireUser } from "@/lib/auth/dal";
import { listTeamPosts } from "@/lib/db/activities";
import { getUsersByIds } from "@/lib/db/users";
import { site } from "@/lib/site";

export const metadata = { title: `Find a team · ${site.chapter}` };

export default function TeamsPage() {
  return (
    <Page title="Find a team" intro="Looking for hackathon teammates? Post what you can do, or message someone who has.">
      <Content />
    </Page>
  );
}

async function Content() {
  const me = await requireUser();
  const posts = await listTeamPosts();
  const people = await getUsersByIds(posts.map((p) => p.id));
  return (
    <div className="mt-8 space-y-8">
      <TeamPostForm mine={posts.find((p) => p.id === me.id)} />
      <ul className="space-y-3">
        {posts.length === 0 && <li className="text-sm text-ink/50">No posts yet.</li>}
        {posts.map((p) => (
          <li key={p.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
            <h2 className="font-semibold">{p.looking}</h2>
            <p className="text-xs text-ink/50">{people.get(p.id)?.name ?? "Deleted account"}</p>
            <p className="mt-2 text-sm text-ink/80">{p.skills}</p>
            {p.staying && <p className="mt-1 text-sm text-ink/60">🚌 {p.staying}</p>}
            <p className="mt-2 break-all text-sm font-medium">{p.contact}</p>
            {(p.id === me.id || me.role === "admin") && (
              <div className="mt-3">
                <ActionButton action={deleteTeam.bind(null, p.id)} variant="light" confirmText="Remove this post?">
                  Remove
                </ActionButton>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
