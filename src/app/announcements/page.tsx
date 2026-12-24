import { connection } from "next/server";
import Page from "@/components/portal/Page";
import { listAnnouncements } from "@/lib/db/community";
import { isDbConfigured } from "@/lib/db/firestore";
import { site } from "@/lib/site";

export const metadata = { title: `Announcements · ${site.chapter}` };

export default function AnnouncementsPage() {
  return (
    <Page title="Announcements">
      <List />
    </Page>
  );
}

async function List() {
  await connection();
  const all = isDbConfigured() ? await listAnnouncements() : [];
  if (!all.length) return <p className="mt-8 text-sm text-ink/50">Nothing yet.</p>;
  return (
    <ul className="mt-8 space-y-4">
      {all.map((a) => (
        <li key={a.id} className="rounded-3xl bg-surface p-5 ring-1 ring-ink/5">
          <h2 className="font-semibold">{a.title}</h2>
          <p className="text-xs text-ink/50">{a.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })}</p>
          <p className="mt-2 whitespace-pre-line text-sm text-ink/80">{a.body}</p>
        </li>
      ))}
    </ul>
  );
}
