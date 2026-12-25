import { bearer, reply } from "@/lib/cli-auth";
import { revokeToken } from "@/lib/db/cli";
import { isDbConfigured } from "@/lib/db/firestore";

export async function POST(req: Request) {
  const token = bearer(req);
  if (token && isDbConfigured()) await revokeToken(token);
  return reply({ ok: true });
}
