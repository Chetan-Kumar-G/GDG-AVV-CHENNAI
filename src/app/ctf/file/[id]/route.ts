import { requireUser } from "@/lib/auth/dal";
import { phaseOf } from "@/lib/ctf";
import { getChallenge, getContest, getFile, teamOf } from "@/lib/db/ctf";
import { isId } from "@/lib/db/ids";
import { featureOn } from "@/lib/features-cache";

// A challenge's file, for people who may see the challenge. Always a download, never shown in the
// browser, so an uploaded page or script can't run as part of this site.
export async function GET(_req: Request, { params }: RouteContext<"/ctf/file/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const missing = new Response(null, { status: 404 });
  const challenge = isId(id) ? await getChallenge(id) : null;
  if (!challenge || !(await featureOn("ctf"))) return missing;
  if (me.role !== "admin") {
    const contest = await getContest(challenge.ctfId);
    if (!contest?.published || !challenge.visible) return missing;
    const phase = phaseOf(contest);
    if (phase === "upcoming") return missing;
    if (phase !== "ended") {
      const team = await teamOf(contest.id, me.id);
      if (!team || team.banned) return missing;
    }
  }
  const file = await getFile(id);
  if (!file) return missing;
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${file.name}"`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
