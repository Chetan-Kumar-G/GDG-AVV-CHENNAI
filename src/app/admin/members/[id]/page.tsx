import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isObjectId } from "@/lib/db/ids";
import { requireAdmin } from "@/lib/auth/dal";
import { User } from "@/lib/db/user.model";
import { toMember } from "@/lib/members";
import PortalHeader from "@/components/portal/PortalHeader";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";
import { DeleteForm, EditMemberForm, ResetPasswordForm, StatusForm } from "./MemberControls";

export const metadata = { title: `Edit member · ${site.chapter}` };

export default function MemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading member…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "Never";

async function Content({ params }: { params: PageProps<"/admin/members/[id]">["params"] }) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) notFound();
  const doc = await User.findById(id).lean();
  if (!doc) notFound();
  const m = toMember(doc);
  const isSelf = m.id === me.id;

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Link href="/admin" className="text-sm text-ink/60 hover:text-ink">
          ← All members
        </Link>

        <section className="mt-4 flex flex-col gap-5 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:flex-row sm:items-center sm:p-8">
          <Avatar name={m.name} url={m.avatarUrl} size={80} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {m.name} {isSelf && <span className="text-base font-normal text-ink/50">(you)</span>}
            </h1>
            <p className="mt-1 text-sm text-ink/60">
              {m.designation}
              {m.team ? ` · ${m.team}` : ""} · {m.role === "admin" ? "Admin" : "Member"} ·{" "}
              <span className={m.status === "active" ? "text-g-green" : "text-g-red"}>{m.status === "active" ? "Active" : "Removed"}</span>
            </p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-ink/60">
              <dt>Email</dt>
              <dd className="break-all text-ink">{m.email}</dd>
              {m.phone && (
                <>
                  <dt>Phone</dt>
                  <dd className="text-ink">{m.phone}</dd>
                </>
              )}
              <dt>Password</dt>
              <dd className="text-ink">{m.mustChangePassword ? "Still using the initial password" : "Set by member"}</dd>
              <dt>Last sign in</dt>
              <dd className="text-ink">{fmt(m.lastLoginAt)}</dd>
              <dt>Added</dt>
              <dd className="text-ink">{fmt(m.createdAt)}</dd>
            </dl>
          </div>
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold">Designation, team and role</h2>
          <EditMemberForm member={m} isSelf={isSelf} />
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Password</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">
            Sets their password back to the initial one (their email before the @) and signs them out. They must choose a new one on next sign in.
          </p>
          <ResetPasswordForm id={m.id} />
        </section>

        <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-g-red/20 sm:p-8">
          <h2 className="text-lg font-semibold">Remove from website</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">
            {isSelf
              ? "You can't remove your own account. Ask another admin."
              : m.status === "active"
                ? "Hides them from the team page and blocks sign in. You can restore them later."
                : "This member is removed. Restore them, or delete their account for good."}
          </p>
          <div className="flex flex-wrap items-start gap-3">
            <StatusForm member={m} isSelf={isSelf} />
            {m.status === "removed" && !isSelf && <DeleteForm member={m} />}
          </div>
        </section>
      </main>
    </>
  );
}
