import "server-only";
import { listChallenges, listSolves, listTeams, listUnlocks } from "@/lib/db/ctf";
import { sharedLookup } from "@/lib/shared-lookup";

/** Everything the scoreboard is worked out from. Shared for a few seconds, so a room full of
    players refreshing doesn't read the whole contest from the database each time. */
export const board = sharedLookup(async (ctfId: string) => {
  const [teams, challenges, solves, unlocks] = await Promise.all([listTeams(ctfId), listChallenges(ctfId), listSolves(ctfId), listUnlocks(ctfId)]);
  return { teams, challenges, solves, unlocks };
}, 15_000);
