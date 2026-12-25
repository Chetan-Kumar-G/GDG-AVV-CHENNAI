import { cliOpen, reply } from "@/lib/cli-auth";
import { claimLogin } from "@/lib/db/cli";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const { deviceCode } = (await req.json().catch(() => ({}))) as { deviceCode?: unknown };
  if (!(await cliOpen()) || typeof deviceCode !== "string" || !/^[a-f0-9]{64}$/.test(deviceCode)) return reply({ status: "expired" }, 400);
  if (!(await rateLimit("cli-token", await clientIp(), 300, 10 * 60))) return reply({ error: "Slow down." }, 429);
  return reply(await claimLogin(deviceCode));
}
