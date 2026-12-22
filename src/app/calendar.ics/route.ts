import { connection } from "next/server";
import { toIcs } from "@/lib/calendar";
import { isDbConfigured } from "@/lib/db/firestore";
import { listPublicEvents } from "@/lib/events-data";
import { icsResponse } from "@/lib/ics-response";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";

// The whole public calendar. Calendar apps subscribe to this and re-read it now and then.
export async function GET() {
  await connection();
  if (!isDbConfigured()) return new Response(null, { status: 503 });
  const { upcoming, past } = await listPublicEvents();
  return icsResponse(toIcs([...past, ...upcoming], `${site.chapter} events`, siteUrl), "events.ics");
}
