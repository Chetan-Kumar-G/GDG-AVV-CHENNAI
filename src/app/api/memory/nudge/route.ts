import { connection } from "next/server";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { getRsvp } from "@/lib/db/rsvps";
import { happeningNow } from "@/lib/events";
import { listPublicEvents } from "@/lib/events-data";

/** The event you're at right now, if any, so the page can suggest saving a memory of it. */
export async function GET() {
  await connection();
  const user = isDbConfigured() ? await optionalUser() : null;
  if (!user) return Response.json({});
  for (const e of happeningNow((await listPublicEvents()).upcoming)) {
    if ((await getRsvp(e.id, user.id))?.status === "going") return Response.json({ event: e.title });
  }
  return Response.json({});
}
