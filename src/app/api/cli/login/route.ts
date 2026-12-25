import { cliOpen, reply } from "@/lib/cli-auth";
import { LOGIN_MINUTES, startLogin } from "@/lib/db/cli";
import { siteUrl } from "@/lib/links";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!(await cliOpen())) return reply({ error: "The terminal app is switched off." }, 404);
  if (!(await rateLimit("cli-login", await clientIp(), 10, 10 * 60))) return reply({ error: "Too many tries. Wait a few minutes." }, 429);
  const login = await startLogin();
  return reply({ ...login, url: `${siteUrl || new URL(req.url).origin}/cli`, expiresIn: LOGIN_MINUTES * 60, interval: 3 });
}
