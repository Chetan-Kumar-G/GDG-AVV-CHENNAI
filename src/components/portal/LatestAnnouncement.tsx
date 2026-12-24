import Link from "next/link";
import { connection } from "next/server";
import { latestAnnouncement } from "@/lib/db/community";
import { isDbConfigured } from "@/lib/db/firestore";
import { featureOn } from "@/lib/features-cache";

/** The newest announcement, for a week after it is posted. Never breaks the page it sits on. */
export default async function LatestAnnouncement() {
  await connection();
  if (!isDbConfigured() || !(await featureOn("announcements"))) return null;
  const latest = await latestAnnouncement().catch(() => null);
  if (!latest) return null;
  return (
    <Link href="/announcements" className="mt-6 block rounded-2xl bg-g-blue/10 px-4 py-3 text-sm ring-1 ring-g-blue/20">
      <span className="font-semibold">{latest.title}</span> · <span className="text-ink/70">{latest.body.slice(0, 120)}</span>
    </Link>
  );
}
