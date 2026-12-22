import { connection } from "next/server";
import { toIcs } from "@/lib/calendar";
import { isDbConfigured } from "@/lib/db/firestore";
import { getPublicEvent } from "@/lib/events-data";
import { icsResponse } from "@/lib/ics-response";
import { siteUrl } from "@/lib/links";

export async function GET(_req: Request, { params }: RouteContext<"/events/[slug]/calendar.ics">) {
  await connection();
  const { slug } = await params;
  const event = isDbConfigured() ? await getPublicEvent(slug) : null;
  if (!event) return new Response(null, { status: 404 });
  return icsResponse(toIcs([event], event.title, siteUrl), `${event.slug}.ics`);
}
