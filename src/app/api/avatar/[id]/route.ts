import { isId } from "@/lib/db/ids";
import { getAvatar } from "@/lib/db/avatars";

// Public, because the team page shows these. The ?v= in the link changes on every upload.
export async function GET(_req: Request, { params }: RouteContext<"/api/avatar/[id]">) {
  const { id } = await params;
  if (!isId(id)) return new Response(null, { status: 404 });
  const doc = await getAvatar(id);
  if (!doc) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(doc.data), {
    headers: { "Content-Type": doc.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
