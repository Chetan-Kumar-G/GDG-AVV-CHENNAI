import { connection } from "next/server";
import { requireUser } from "@/lib/auth/dal";
import { collectMyData } from "@/lib/db/my-data";
import { rateLimit } from "@/lib/rate-limit";

// Only ever the signed-in person's own data: there is no id to pass in.
export async function GET() {
  await connection();
  const me = await requireUser();
  if (!(await rateLimit("my-data", me.id, 5, 60 * 60))) return new Response("Try again in an hour.", { status: 429 });
  return new Response(JSON.stringify(await collectMyData(me.id), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
