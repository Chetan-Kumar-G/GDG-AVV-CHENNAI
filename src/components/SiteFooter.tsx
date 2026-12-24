import Link from "next/link";
import { site } from "@/lib/site";

// Small footer for the member and info pages. The landing page has its own larger footer.
export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-ink/5 px-4 py-8 text-sm text-ink/50 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {site.chapter} · {site.college}. Not an official Google website.
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/projects" className="hover:text-ink">
            Projects
          </Link>
          <Link href="/leaderboard" className="hover:text-ink">
            Leaderboard
          </Link>
          <Link href="/calendar" className="hover:text-ink">
            Calendar
          </Link>
          <Link href="/announcements" className="hover:text-ink">
            News
          </Link>
          <Link href="/gallery" className="hover:text-ink">
            Gallery
          </Link>
          <Link href="/polls" className="hover:text-ink">
            Polls
          </Link>
          <Link href="/propose" className="hover:text-ink">
            Propose a talk
          </Link>
          <Link href="/teams" className="hover:text-ink">
            Find a team
          </Link>
          <Link href="/learn" className="hover:text-ink">
            Study tracks
          </Link>
          <Link href="/resources" className="hover:text-ink">
            Resources
          </Link>
          <Link href="/sponsors" className="hover:text-ink">
            Sponsors
          </Link>
          <Link href="/apply" className="hover:text-ink">
            Join a team
          </Link>
          <Link href="/verify" className="hover:text-ink">
            Verify
          </Link>
          <Link href="/privacy" className="hover:text-ink">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-ink">
            Terms
          </Link>
          <Link href="/refunds" className="hover:text-ink">
            Refunds
          </Link>
          <Link href="/shipping" className="hover:text-ink">
            Delivery
          </Link>
          <Link href="/contact" className="hover:text-ink">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
