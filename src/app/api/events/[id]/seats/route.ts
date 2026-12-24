import { connection } from "next/server";
import { optionalUser } from "@/lib/auth/dal";
import { getEvent } from "@/lib/db/events";
import { isDbConfigured } from "@/lib/db/firestore";
import { isId } from "@/lib/db/ids";
import { getRsvp } from "@/lib/db/rsvps";

// Polled while someone books. Says which seats are gone, never who has them.
export async function GET(_req: Request, { params }: RouteContext<"/api/events/[id]/seats">) {
  await connection();
  const { id } = await params;
  const event = isDbConfigured() && isId(id) ? await getEvent(id) : null;
  if (!event || event.status !== "published") return new Response(null, { status: 404 });
  const user = await optionalUser();
  const mine = user ? await getRsvp(id, user.id) : null;
  return Response.json(
    { going: event.goingCount ?? 0, capacity: event.capacity ?? null, taken: Object.keys(event.seatMap ?? {}), mine: mine?.seat ?? "" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
