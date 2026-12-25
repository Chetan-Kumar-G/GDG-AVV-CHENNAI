import "server-only";
import { readToken } from "@/lib/db/cli";
import { isDbConfigured } from "@/lib/db/firestore";
import { getUser } from "@/lib/db/users";
import { featureOn } from "@/lib/features-cache";
import { toMember } from "@/lib/members";

export const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const bearer = (req: Request) => req.headers.get("authorization")?.match(/^Bearer ([\w-]{20,100})$/)?.[1] ?? "";
export const cliOpen = async () => isDbConfigured() && (await featureOn("cli"));

/** Whose terminal this is. Removing someone or resetting their password signs it out too. */
export async function cliUser(req: Request) {
  const session = await readToken(bearer(req));
  if (!session) return null;
  const doc = await getUser(session.userId);
  if (!doc || doc.status !== "active" || doc.sessionVersion !== session.sv || doc.mustChangePassword) return null;
  return { user: toMember(doc), write: session.write };
}
