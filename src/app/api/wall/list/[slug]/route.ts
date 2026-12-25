import { connection } from "next/server";
import { getExtras } from "@/lib/db/extras";
import { isDbConfigured } from "@/lib/db/firestore";
import { listWall, wallPath } from "@/lib/db/wall";
import { getPublicEvent } from "@/lib/events-data";
import { sharedLookup } from "@/lib/shared-lookup";

// Stage screens ask every few seconds, so one look serves them all.
const approved = sharedLookup(async (slug: string) => {
  const event = await getPublicEvent(slug);
  if (!event || !(await getExtras(event.id)).wall) return [];
  return (await listWall(event.id)).filter((p) => p.status === "approved").map((p) => wallPath(p.id));
}, 10_000);

export async function GET(_req: Request, { params }: RouteContext<"/api/wall/list/[slug]">) {
  await connection();
  const { slug } = await params;
  return Response.json({ photos: isDbConfigured() && /^[\w-]{1,120}$/.test(slug) ? await approved(slug) : [] });
}
