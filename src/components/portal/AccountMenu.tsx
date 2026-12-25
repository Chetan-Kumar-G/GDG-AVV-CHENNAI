"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";

/** Your picture in the header, opening your own pages and sign out. */
export default function AccountMenu({ avatar, links, signOut }: { avatar: ReactNode; links: { path: string; label: string }[]; signOut: ReactNode }) {
  const id = useId();
  return (
    <>
      <button type="button" popoverTarget={id} aria-label="Your account" className="ml-1 rounded-full p-0.5 ring-1 ring-ink/10 hover:ring-ink/30">
        {avatar}
      </button>
      <div id={id} popover="auto" className="fixed inset-auto right-3 top-20 m-0 w-52 rounded-3xl bg-surface p-3 text-sm font-normal text-ink shadow-2xl ring-1 ring-ink/10">
        {links.map((l) => (
          <Link key={l.path} href={l.path} onClick={() => document.getElementById(id)?.hidePopover()} className="block rounded-xl px-2 py-1.5 hover:bg-ink/5">
            {l.label}
          </Link>
        ))}
        {signOut}
      </div>
    </>
  );
}
