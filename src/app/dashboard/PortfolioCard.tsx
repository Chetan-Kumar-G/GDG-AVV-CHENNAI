import Link from "next/link";
import { sharePortfolio } from "@/app/actions/portfolio";
import ActionButton from "@/components/portal/ActionButton";
import { getPortfolio } from "@/lib/db/portfolio";

export default async function PortfolioCard({ userId }: { userId: string }) {
  const page = await getPortfolio(userId);
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
      <h2 className="text-lg font-semibold">Portfolio page</h2>
      <p className="mb-3 mt-1 text-sm text-ink/60">
        One link for your résumé: your name, photo, bio, skills and links, the events you attended, certificates, projects and results. Never your
        email, phone or roll number. Anyone with the link can see it.
      </p>
      {page?.on && (
        <p className="mb-3 text-sm">
          Your link:{" "}
          <Link href={`/m/${page.slug}`} className="text-g-blue underline">
            /m/{page.slug}
          </Link>
        </p>
      )}
      <ActionButton action={sharePortfolio.bind(null, !page?.on)} variant={page?.on ? "light" : "dark"}>
        {page?.on ? "Hide my page" : "Make my page public"}
      </ActionButton>
    </section>
  );
}
