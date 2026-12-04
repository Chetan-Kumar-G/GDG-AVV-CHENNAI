import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import PortalHeader from "@/components/portal/PortalHeader";
import Avatar from "@/components/portal/Avatar";
import { site } from "@/lib/site";
import ProfileForm from "./ProfileForm";

export const metadata = { title: `My profile · ${site.chapter}` };

export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading your profile…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const user = await requireUser();
  const { pw } = await searchParams;

  return (
    <>
      <PortalHeader user={user} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {pw === "changed" && (
          <p className="mb-6 rounded-xl bg-g-green/10 px-4 py-3 text-sm text-[#1e7e34]">Your password has been updated.</p>
        )}

        <section className="flex flex-col gap-5 rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:flex-row sm:items-center sm:p-8">
          <Avatar name={user.name} url={user.avatarUrl} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
            <p className="mt-1 text-sm text-ink/60">
              {user.designation}
              {user.team ? ` · ${user.team}` : ""}
              {user.role === "admin" ? " · Admin" : ""}
            </p>
            <p className="mt-1 break-all text-sm text-ink/50">{user.email}</p>
          </div>
          <Link
            href="/change-password"
            className="self-start rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5 sm:self-center"
          >
            Change password
          </Link>
        </section>

        <section className="mt-6 rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:p-8">
          <h2 className="text-lg font-semibold">Edit profile</h2>
          <p className="mb-6 mt-1 text-sm text-ink/60">
            This shows on the public team page. Your designation, team and email are set by a club admin.
          </p>
          <ProfileForm user={user} />
        </section>
      </main>
    </>
  );
}
