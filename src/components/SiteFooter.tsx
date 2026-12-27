import NavLink from "@/components/portal/NavLink";
import Logo from "@/components/Logo";
import Sticker from "@/components/brand/Sticker";
import StayInLoop from "@/components/loop/StayInLoop";
import { disabledFeatures } from "@/lib/features-cache";
import { links } from "@/lib/links";
import { footerGroups } from "@/lib/nav";
import { site } from "@/lib/site";

const OUTSIDE = [
  { href: site.chapterUrl, label: "Official chapter page" },
  { href: links.discord, label: "Discord" },
  { href: links.telegram, label: "Telegram" },
].filter((l) => l.href);

// The one footer every page uses, the home page included.
export default async function SiteFooter() {
  const groups = footerGroups(await disabledFeatures());
  return (
    <footer className="mt-16 bg-night px-5 pb-20 pt-12 text-sm text-white/70 dark:border-t dark:border-white/10 print:hidden">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <Logo className="w-12" stroke="#000" />
            <div>
              <p className="text-base font-semibold text-white">{site.chapter}</p>
              <p>
                {site.college}, {site.city}
              </p>
            </div>
          </div>
          <Sticker name="slider" className="w-40" />
          {OUTSIDE.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {OUTSIDE.map((l) => (
                <li key={l.label}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="block rounded-full px-4 py-2 ring-1 ring-white/20 hover:bg-white/10 hover:text-white">
                    {l.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <StayInLoop />
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 py-8 sm:grid-cols-3 lg:grid-cols-5">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="mb-3 font-semibold text-white">{g.title}</p>
              <ul className="space-y-2">
                {g.items.map((i) => (
                  <li key={i.path}>
                    <NavLink href={i.path} className="hover:text-white hover:underline">
                      {i.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="border-t border-white/10 pt-6 text-white/50">Made by students, for students. Not an official Google website.</p>
      </div>
    </footer>
  );
}
