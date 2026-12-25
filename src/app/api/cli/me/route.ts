import { connection } from "next/server";
import { cliOpen, cliUser, reply } from "@/lib/cli-auth";
import { terminalData } from "@/lib/cli-data";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  await connection();
  if (!(await cliOpen())) return reply({ error: "The terminal app is switched off." }, 404);
  const user = (await cliUser(req))?.user;
  if (!user) return reply({ error: "Signed out. Run: gdg login" }, 401);
  if (!(await rateLimit("cli-read", user.id, 40, 60))) return reply({ error: "Too many requests. Wait a minute." }, 429);
  return reply(await terminalData(user));
}
