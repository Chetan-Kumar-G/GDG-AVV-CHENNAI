import { connection } from "next/server";
import { getEvent } from "@/lib/db/events";
import { isDbConfigured } from "@/lib/db/firestore";
import { isId } from "@/lib/db/ids";
import { sharedLookup } from "@/lib/shared-lookup";
import { teamHeld } from "@/lib/venues";

const SHARE_SECONDS = 5;

// Public numbers only, so one answer serves everyone. Booking itself checks the seat again.
const snapshot = sharedLookup(async (id) => {
  const event = await getEvent(id);
  if (!event || event.status !== "published") return null;
  const held = Object.keys(event.price ? {} : teamHeld(event.teamSeats, event.startsAt.getTime()));
  return {
    going: event.goingCount ?? 0,
    held: held.length,
    capacity: event.capacity ?? null,
    taken: [...Object.keys(event.seatMap ?? {}), ...(event.reservedSeats ?? []), ...held],
  };
}, SHARE_SECONDS * 1000);

// Polled while someone books. Says which seats are gone, never who has them.
export async function GET(_req: Request, { params }: RouteContext<"/api/events/[id]/seats">) {
  await connection();
  const { id } = await params;
  const seats = isDbConfigured() && isId(id) ? await snapshot(id) : null;
  if (!seats) return new Response(null, { status: 404 });
  // s-maxage lets the host's CDN answer most polls without running this at all.
  return Response.json(seats, { headers: { "Cache-Control": `public, max-age=0, s-maxage=${SHARE_SECONDS}` } });
}
