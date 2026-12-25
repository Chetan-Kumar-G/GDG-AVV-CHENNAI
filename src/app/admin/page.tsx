import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { listByRole } from "@/lib/db/users";
import { toMember } from "@/lib/members";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";
import AddMemberForm from "./AddMemberForm";
import AdminTabs from "@/components/portal/AdminTabs";

export const metadata = { title: `Admin · ${site.chapter}` };

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading members…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const status = sp.status === "removed" || sp.status === "all" ? sp.status : "active";

  // Sign-ups have their own tab. A club's member list is small, so filter it here.
  const everyone = (await listByRole("member", "admin")).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const needle = q.toLowerCase();
  const members = everyone
    .filter((u) => status === "all" || u.status === status)
    .filter((u) => !needle || [u.name, u.email, u.team, u.designation].some((v) => v.toLowerCase().includes(needle)))
    .slice(0, 500)
    .map(toMember);
  const active = everyone.filter((u) => u.status === "active");
  const pending = active.filter((u) => u.mustChangePassword).length;
  const admins = active.filter((u) => u.role === "admin").length;
  const count = (s: string) => everyone.filter((u) => u.status === s).length;

  const tab = (value: string, label: string, n?: number) => (
    <Link
      href={{ pathname: "/admin", query: { ...(q ? { q } : {}), status: value } }}
      className={`rounded-full px-3 py-1.5 text-sm ${status === value ? "bg-ink text-surface" : "hover:bg-ink/5"}`}
    >
      {label}
      {n !== undefined && <span className="ml-1 opacity-60">{n}</span>}
    </Link>
  );

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <AdminTabs active="members" />
        {sp.deleted === "1" && (
          <p className="mb-6 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">Member deleted permanently.</p>
        )}
        {sp.pw === "changed" && (
          <p className="mb-6 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">Your password has been updated.</p>
        )}
        <h1 className="text-3xl font-semibold tracking-tight">Club admin</h1>
        <p className="mt-1 text-sm text-ink/60">Add members, set designations and teams, reset passwords and remove people from the website.</p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Active members", value: count("active"), color: "#4285F4" },
            { label: "Removed", value: count("removed"), color: "#EA4335" },
            { label: "Haven't set password", value: pending, color: "#F9AB00" },
            { label: "Admins", value: admins, color: "#34A853" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-surface p-4 ring-1 ring-ink/5">
              <div className="text-2xl font-semibold" style={{ color: s.color }}>
                {s.value}
              </div>
              <div className="text-xs text-ink/60">{s.label}</div>
            </div>
          ))}
        </div>

        <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Add a member</h2>
          <p className="mb-5 mt-1 text-sm text-ink/60">
            You get a random first password to pass on. They must change it the first time they sign in, or they can use
            Google sign-in with the same email.
          </p>
          <AddMemberForm />
        </section>

        <section className="mt-8 rounded-3xl bg-surface p-4 ring-1 ring-ink/5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1">
              {tab("active", "Active", count("active"))}
              {tab("removed", "Removed", count("removed"))}
              {tab("all", "All")}
            </div>
            <form className="flex gap-2" action="/admin">
              <input type="hidden" name="status" value={status} />
              <input
                name="q"
                defaultValue={q}
                placeholder="Search name, email, team…"
                className="w-full rounded-full border border-ink/10 px-4 py-2 text-sm outline-none focus:border-g-blue sm:w-64"
              />
              <button className="rounded-full bg-ink px-4 py-2 text-sm text-surface">Search</button>
            </form>
          </div>

          <ul className="mt-4 divide-y divide-ink/5">
            {members.length === 0 && <li className="py-10 text-center text-sm text-ink/50">No members found.</li>}
            {members.map((m) => (
              <li key={m.id}>
                <Link href={`/admin/members/${m.id}`} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-ink/[0.03]">
                  <Avatar name={m.name} url={m.avatarUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{m.name}</span>
                      {m.role === "admin" && <Badge color="#34A853">Admin</Badge>}
                      {m.status === "removed" && <Badge color="#EA4335">Removed</Badge>}
                      {m.mustChangePassword && m.status === "active" && <Badge color="#F9AB00">Password not set</Badge>}
                      {!m.showOnTeamPage && m.status === "active" && <Badge color="#888">Hidden</Badge>}
                    </div>
                    <div className="truncate text-xs text-ink/55">{m.email}</div>
                  </div>
                  <div className="hidden text-right text-sm sm:block">
                    <div>{m.designation}</div>
                    <div className="text-xs text-ink/55">{m.team || "—"}</div>
                  </div>
                  <span aria-hidden className="text-ink/30">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Badge({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: `${color}1a`, color }}>
      {children}
    </span>
  );
}
