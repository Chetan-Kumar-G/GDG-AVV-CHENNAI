import { isDbConfigured } from "@/lib/db/firestore";
import { getSub } from "@/lib/db/push";
import { allowedEndpoint } from "@/lib/push-core";
import { site } from "@/lib/site";

// The service worker asks what to show. The push address is long and random, known only to that
// browser, and what comes back is public news anyway.
export async function POST(req: Request) {
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: unknown };
  const sub = isDbConfigured() && allowedEndpoint(endpoint) ? await getSub(endpoint) : null;
  return Response.json(sub?.pending ?? { title: site.chapter, body: "There's news from the club.", url: "/events" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
