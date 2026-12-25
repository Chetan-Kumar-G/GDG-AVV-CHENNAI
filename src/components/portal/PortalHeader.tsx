import Link from "next/link";
import { Suspense } from "react";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import Logo from "@/components/Logo";
import Avatar from "./Avatar";
import AccountMenu from "./AccountMenu";
import HeaderNav from "./HeaderNav";
import SignOutForm from "./SignOutForm";
import { disabledFeatures } from "@/lib/features-cache";
import { moreGroups, primaryLinks } from "@/lib/nav";
import { site } from "@/lib/site";
import type { Member } from "@/lib/members";

/**
 * The one header every page uses. Pages that already know the user pass it in; on the rest
 * it looks it up itself. `floating` is for the home page, which positions it over the hero.
 */
export default function PortalHeader({ user, floating }: { user?: Member | null; floating?: boolean }) {
  if (user !== undefined) return <Header user={user} floating={floating} />;
  return (
    <Suspense fallback={<Header user={undefined} floating={floating} />}>
      <SignedInHeader floating={floating} />
    </Suspense>
  );
}

async function SignedInHeader({ floating }: { floating?: boolean }) {
  return <Header user={isDbConfigured() ? await optionalUser() : null} floating={floating} />;
}

// undefined = not known yet, so neither "Sign in" nor your account is shown.
async function Header({ user, floating }: { user: Member | null | undefined; floating?: boolean }) {
  const off = await disabledFeatures();
  return (
    <header className={`${floating ? "" : "sticky top-0 z-40"} print:hidden`}>
      <div className="pr-lamp-lane py-3 pl-3 sm:pl-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full border border-ink/10 bg-surface/80 py-1.5 pl-3 pr-1.5 shadow-[0_10px_30px_-18px_rgb(66_133_244/0.6)] backdrop-blur-md">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${site.chapter} home`}>
            <Logo className="w-9" />
            <span className="hidden text-sm font-semibold tracking-tight sm:inline">{site.chapter}</span>
          </Link>
          <div className="flex items-center gap-1">
            <HeaderNav primary={primaryLinks(off)} more={moreGroups(off)} account={<Account user={user} />} />
            {site.ticketsOpen && (
              <Link href="/book" className="rounded-full bg-g-blue px-4 py-2 text-sm font-medium text-white">
                Book ticket
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Account({ user }: { user: Member | null | undefined }) {
  if (user === undefined) return <span className="w-9" />;
  if (user === null) {
    return (
      <Link href="/login" className="ml-1 rounded-full bg-ink px-4 py-2 text-surface">
        Sign in
      </Link>
    );
  }
  // Someone who still has to change their password can only sign out.
  const links = user.mustChangePassword
    ? []
    : [
        { path: "/dashboard", label: "My profile" },
        { path: "/memories", label: "Memory book" },
        ...(user.role === "admin" ? [{ path: "/admin", label: "Admin" }] : []),
        { path: "/change-password", label: "Change password" },
      ];
  return (
    <AccountMenu
      avatar={<Avatar name={user.name} url={user.avatarUrl} size={32} />}
      links={links}
      signOut={
        <SignOutForm>
          <button className="block w-full rounded-xl px-2 py-1.5 text-left text-g-red hover:bg-ink/5">Sign out</button>
        </SignOutForm>
      }
    />
  );
}
