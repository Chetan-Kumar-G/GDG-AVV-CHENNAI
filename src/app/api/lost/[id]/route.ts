import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { isId } from "@/lib/db/ids";
import { getLost } from "@/lib/db/lost";
import { getEventById } from "@/lib/events-data";
import { lostRole } from "@/lib/lost-access";

// Pictures are only for people at that event.
export async function GET(_req: Request, { params }: RouteContext<"/api/lost/[id]">) {
  const { id } = await params;
  const user = await optionalUser();
  const post = user && isDbConfigured() && isId(id) ? await getLost(id) : undefined;
  const event = post?.photo && (await getEventById(post.eventId));
  if (!user || !post?.photo || !event || !(await lostRole(event, user)).canSee) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(post.photo), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300" } });
}
