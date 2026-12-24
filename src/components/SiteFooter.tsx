import Link from "next/link";
import { site } from "@/lib/site";
import { disabledFeatures } from "@/lib/features-cache";
import { visibleGroups } from "@/lib/features";

const ALWAYS = [
  { path: "/events", label: "Events" },
  { path: "/team", label: "Our team" },
  { path: "/calendar", label: "Calendar" },
  { path: "/verify", label: "Verify" },
  { path: "/contact", label: "Contact" },
];
const LEGAL = [
  { path: "/privacy", label: "Privacy" },
  { path: "/terms", label: "Terms" },
  { path: "/refunds", label: "Refunds" },
  { path: "/shipping", label: "Delivery" },
];

// Small footer for the member and info pages. The landing page has its own larger footer.
export default async function SiteFooter() {
  const groups = [{ title: "The club", items: ALWAYS }, ...visibleGroups(await disabledFeatures()), { title: "Legal", items: LEGAL }];
  return (
    <footer className="mt-16 border-t border-ink/5 px-4 py-8 text-sm text-ink/50 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <nav className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {groups.map((g) => (
            <div key={g.title} className="space-y-2">
              <p className="font-semibold text-ink/70">{g.title}</p>
              {g.items.map((i) => (
                <Link key={i.path} href={i.path} className="block hover:text-ink">
                  {i.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <p className="mt-6">
          {site.chapter} · {site.college}. Not an official Google website.
          {site.chapterUrl && (
            <>
              {" "}
              <a href={site.chapterUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">
                Official chapter page
              </a>
            </>
          )}
        </p>
      </div>
    </footer>
  );
}
