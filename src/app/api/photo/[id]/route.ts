import { isId } from "@/lib/db/ids";
import { getPhoto } from "@/lib/db/photos";

// Public, like the event pages that show them. A photo never changes once stored.
export async function GET(_req: Request, { params }: RouteContext<"/api/photo/[id]">) {
  const { id } = await params;
  const doc = isId(id) ? await getPhoto(id) : undefined;
  if (!doc) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(doc.data), {
    headers: { "Content-Type": doc.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
