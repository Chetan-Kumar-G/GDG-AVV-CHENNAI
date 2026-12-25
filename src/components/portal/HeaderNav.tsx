"use client";

import { usePathname } from "next/navigation";
import { Suspense, useId, type ReactNode } from "react";
import { isCurrent, type Group } from "@/lib/nav";
import NavLink from "./NavLink";
import Link from "next/link";

type Props = { primary: Group["items"]; more: Group[]; account: ReactNode };

/** The header's links. Highlights the page you're on once the address is known. */
export default function HeaderNav(props: Props) {
  return (
    <Suspense fallback={<Links {...props} path="" />}>
      <CurrentLinks {...props} />
    </Suspense>
  );
}

function CurrentLinks(props: Props) {
  return <Links {...props} path={usePathname()} />;
}

const pill = "rounded-full px-3.5 py-2 transition-colors";
const state = (on: boolean) => (on ? "bg-ink text-surface" : "text-ink/75 hover:bg-ink/5 hover:text-ink");

function Links({ primary, more, account, path }: Props & { path: string }) {
  // Next keeps earlier pages alive but hidden, so each header needs its own ids.
  const id = useId();
  const moreOn = more.some((g) => g.items.some((i) => isCurrent(path, i.path)));
  return (
    <nav aria-label="Main" className="flex items-center gap-1 text-sm font-medium">
      <ul className="hidden items-center gap-1 lg:flex">
        {primary.map((i) => (
          <li key={i.path}>
            <Link href={i.path} aria-current={isCurrent(path, i.path) ? "page" : undefined} className={`block ${pill} ${state(isCurrent(path, i.path))}`}>
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" popoverTarget={`${id}more`} className={`hidden lg:block ${pill} ${state(moreOn)}`}>
        More ▾
      </button>
      <Menu id={`${id}more`} groups={more} path={path} />
      {account}
      <button type="button" popoverTarget={`${id}all`} className={`flex items-center gap-2 lg:hidden ${pill} ${state(false)}`}>
        <span aria-hidden="true">☰</span> Menu
      </button>
      <Menu id={`${id}all`} groups={[{ title: "Main", items: primary }, ...more]} path={path} />
    </nav>
  );
}

// The browser's own popover: closes on Escape or a click outside, with no state to keep.
function Menu({ id, groups, path }: { id: string; groups: Group[]; path: string }) {
  return (
    <div
      id={id}
      popover="auto"
      className="fixed inset-auto right-3 top-20 m-0 max-h-[75vh] w-[min(30rem,calc(100vw-1.5rem))] grid-cols-2 gap-4 overflow-y-auto rounded-3xl bg-surface p-4 text-sm font-normal text-ink shadow-2xl ring-1 ring-ink/10 open:grid"
    >
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-ink/50">{g.title}</p>
          <ul>
            {g.items.map((i) => (
              <li key={i.path}>
                <NavLink
                  href={i.path}
                  onClick={() => document.getElementById(id)?.hidePopover()}
                  aria-current={isCurrent(path, i.path) ? "page" : undefined}
                  className={`block rounded-xl px-2 py-1.5 ${isCurrent(path, i.path) ? "bg-ink/10 font-semibold" : "hover:bg-ink/5"}`}
                >
                  {i.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
