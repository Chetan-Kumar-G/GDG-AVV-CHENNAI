import { connection } from "next/server";
import { cliOpen, cliUser, reply } from "@/lib/cli-auth";
import { screenFor } from "@/lib/cli-screens";
import { siteUrl } from "@/lib/links";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  await connection();
  if (!(await cliOpen())) return reply({ error: "The terminal app is switched off." }, 404);
  const who = await cliUser(req);
  if (!who) return reply({ error: "Signed out. Run: gdg login" }, 401);
  if (!(await rateLimit("cli-view", who.user.id, 90, 60))) return reply({ error: "Too many requests. Wait a minute." }, 429);
  const url = new URL(req.url);
  return reply(await screenFor(url.searchParams.get("page") ?? "home", { user: who.user, site: siteUrl || url.origin, arg: (url.searchParams.get("arg") ?? "").slice(0, 120) }));
}
