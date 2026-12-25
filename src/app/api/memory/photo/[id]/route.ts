import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { isId } from "@/lib/db/ids";
import { getPhoto } from "@/lib/db/memories";

export async function GET(_req: Request, { params }: RouteContext<"/api/memory/photo/[id]">) {
  const { id } = await params;
  const user = await optionalUser();
  const data = user && isDbConfigured() && isId(id) ? await getPhoto(user.id, id) : null;
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
