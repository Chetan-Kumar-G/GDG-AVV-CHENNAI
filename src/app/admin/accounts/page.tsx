import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { listByRole } from "@/lib/db/users";
import { toMember } from "@/lib/members";
import { formatDate } from "@/lib/time";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import AdminTabs from "@/components/portal/AdminTabs";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";

export const metadata = { title: `Sign-ups · ${site.chapter}` };

const PAGE = 50;

export default function AccountsPage(props: PageProps<"/admin/accounts">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading sign-ups…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/accounts">["searchParams"] }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const needle = q.toLowerCase();
  const matching = (await listByRole("guest"))
    .filter((u) => !needle || [u.name, u.email, u.branch, u.year, ...u.skills].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const total = matching.length;
  const accounts = matching.slice((page - 1) * PAGE, page * PAGE).map(toMember);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (n: number) => ({ pathname: "/admin/accounts", query: { ...(q ? { q } : {}), page: n } });

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <AdminTabs active="accounts" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Sign-ups</h1>
            <p className="mt-1 text-sm text-ink/60">
              {total} {q ? "matching " : ""}Google account{total === 1 ? "" : "s"}. They aren&apos;t members until you make them one.
            </p>
          </div>
          <a href="/admin/accounts/export" download className="rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5">
            Download CSV
          </a>
        </div>

        <form className="mt-6 flex gap-2" action="/admin/accounts">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name, email, branch, skill…"
            className="w-full rounded-full border border-ink/10 bg-surface px-4 py-2 text-sm outline-none focus:border-g-blue sm:w-80"
          />
          <button className="rounded-full bg-ink px-4 py-2 text-sm text-surface">Search</button>
        </form>

        <div className="mt-4 overflow-x-auto rounded-3xl bg-surface p-2 ring-1 ring-ink/5">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs text-ink/50">
              <tr>
                {["Person", "Phone", "Branch / year", "Skills", "Signed up", "Last sign in"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {accounts.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-3">
                    <Link href={`/admin/members/${m.id}`} className="flex items-center gap-3 hover:underline">
                      <Avatar name={m.name} url={m.avatarUrl} size={36} />
                      <span>
                        <span className="block font-medium">
                          {m.name}
                          {m.status === "removed" && <span className="ml-2 text-xs text-g-red">Removed</span>}
                        </span>
                        <span className="block text-xs text-ink/55">{m.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">{m.phone || "—"}</td>
                  <td className="px-3 py-3">{[m.branch, m.year].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="max-w-56 truncate px-3 py-3">{m.skills.join(", ") || "—"}</td>
                  <td className="px-3 py-3">{m.createdAt ? formatDate(m.createdAt) : "—"}</td>
                  <td className="px-3 py-3">{m.lastLoginAt ? formatDate(m.lastLoginAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {accounts.length === 0 && <p className="py-10 text-center text-sm text-ink/50">No sign-ups found.</p>}
        </div>

        {pages > 1 && (
          <nav className="mt-4 flex items-center justify-center gap-4 text-sm">
            {page > 1 && <Link href={link(page - 1)}>← Newer</Link>}
            <span className="text-ink/50">Page {page} of {pages}</span>
            {page < pages && <Link href={link(page + 1)}>Older →</Link>}
          </nav>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
