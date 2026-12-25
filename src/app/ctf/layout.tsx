import Link from "next/link";
import FeatureGate from "@/components/FeatureGate";
import Logo from "@/components/Logo";

// The contest area stands apart from the rest of the site: its own header, no site menu or
// decorations, and a stricter security policy (next.config.ts). Leaving it is a full page load,
// so the policy of one side never carries over to the other. That's why "Exit" is a plain link.
export default function CtfLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-ctf className="min-h-dvh">
      <header className="pr-lamp-lane border-b border-g-green/30 bg-night py-3 pl-4 text-white sm:pl-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Link href="/ctf" className="flex items-center gap-2.5 font-mono text-sm font-semibold">
            <Logo className="w-8" stroke="#000" />
            <span>
              capture<span className="text-g-green">_</span>the<span className="text-g-green">_</span>flag
            </span>
          </Link>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="rounded-full px-3 py-1.5 text-sm ring-1 ring-white/25 hover:bg-white/10">
            Exit to site
          </a>
        </div>
      </header>
      <FeatureGate feature="ctf">
        <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">{children}</main>
      </FeatureGate>
    </div>
  );
}
