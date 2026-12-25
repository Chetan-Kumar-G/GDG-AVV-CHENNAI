import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { isId } from "@/lib/db/ids";
import { getWallPhoto } from "@/lib/db/wall";
import { getEventById } from "@/lib/events-data";
import { wallRole } from "@/lib/wall-access";

// Approved photos are public. Until then only the person who sent it and the organisers see it.
export async function GET(_req: Request, { params }: RouteContext<"/api/wall/[id]">) {
  const { id } = await params;
  const photo = isDbConfigured() && isId(id) ? await getWallPhoto(id) : undefined;
  if (!photo) return new Response(null, { status: 404 });
  if (photo.status !== "approved") {
    const user = await optionalUser();
    const event = user && (await getEventById(photo.eventId));
    if (!user || !event || (photo.userId !== user.id && !(await wallRole(event, user)).organiser)) return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(photo.data), {
    // Short, so a removed photo goes away everywhere soon.
    headers: { "Content-Type": photo.type, "Cache-Control": photo.status === "approved" ? "public, max-age=300" : "private, no-store" },
  });
}
