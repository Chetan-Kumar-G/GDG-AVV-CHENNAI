import Link from "next/link";
import { Suspense } from "react";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import Logo from "@/components/Logo";
import Avatar from "./Avatar";
import { logout } from "@/app/actions/auth";
import { site } from "@/lib/site";
import type { Member } from "@/lib/members";

/** Pages that already know the user pass it in. On the rest, the header looks it up itself. */
export default function PortalHeader({ user }: { user?: Member | null }) {
  if (user !== undefined) return <Header user={user} />;
  return (
    <Suspense fallback={<Header user={undefined} />}>
      <SignedInHeader />
    </Suspense>
  );
}

async function SignedInHeader() {
  return <Header user={isDbConfigured() ? await optionalUser() : null} />;
}

// undefined = not known yet, so neither "Sign in" nor "Sign out" is shown.
function Header({ user }: { user: Member | null | undefined }) {
  return (
    <header className="border-b border-ink/5 bg-paper/80 backdrop-blur">
      <div className="pr-lamp-lane mx-auto flex max-w-6xl items-center justify-between gap-3 py-3 pl-4 sm:pl-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo className="w-9" />
          <span className="hidden text-sm font-semibold sm:inline">{site.chapter}</span>
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-1 text-sm">
          <Link href="/events" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
            Events
          </Link>
          <Link href="/projects" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
            Projects
          </Link>
          <Link href="/store" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
            Store
          </Link>
          <Link href="/ask" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
            Ask AI
          </Link>
          <Link href="/team" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 sm:inline">
            Team
          </Link>
          {user && !user.mustChangePassword && (
            <>
              <Link href="/dashboard" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
                Profile
              </Link>
              {user.role === "admin" && (
                <Link href="/admin" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
                  Admin
                </Link>
              )}
            </>
          )}
          {user ? (
            <form action={logout} className="ml-1 flex items-center gap-2">
              <Avatar name={user.name} url={user.avatarUrl} size={30} />
              <button className="rounded-full px-3 py-1.5 text-ink/70 hover:bg-ink/5">Sign out</button>
            </form>
          ) : user === null ? (
            <Link href="/login" className="ml-1 rounded-full bg-ink px-4 py-1.5 font-medium text-surface">
              Sign in
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
