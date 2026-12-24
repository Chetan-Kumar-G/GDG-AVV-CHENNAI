"use client";

import Link from "next/link";

type Group = { title: string; items: readonly { path: string; label: string }[] };

// The browser's own popover: closes on Escape or a click outside, with no state to keep.
export default function MoreMenu({ groups }: { groups: Group[] }) {
  const close = () => document.getElementById("more-menu")?.hidePopover();
  return (
    <>
      <button type="button" popoverTarget="more-menu" className="rounded-full px-3 py-1.5 hover:bg-ink/5">
        More ▾
      </button>
      <div id="more-menu" popover="auto" className="fixed inset-auto right-3 top-16 m-0 max-h-[75vh] w-60 overflow-y-auto rounded-3xl bg-surface p-4 text-sm text-ink shadow-xl ring-1 ring-ink/10">
        {[...groups, { title: "Also", items: [{ path: "/team", label: "Our team" }, { path: "/calendar", label: "Calendar" }, { path: "/verify", label: "Verify a certificate" }] }].map((g) => (
          <div key={g.title} className="mb-3 last:mb-0">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-ink/50">{g.title}</p>
            {g.items.map((i) => (
              <Link key={i.path} href={i.path} onClick={close} className="block rounded-xl px-2 py-1.5 hover:bg-ink/5">
                {i.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
