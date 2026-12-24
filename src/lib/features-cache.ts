import { cacheLife, cacheTag } from "next/cache";
import { isDbConfigured } from "@/lib/db/firestore";
import { readOff } from "@/lib/db/settings";
import type { FeatureKey } from "@/lib/features";

/** The switched-off pages. Cached, because every page's menu asks. */
export async function disabledFeatures(): Promise<string[]> {
  "use cache";
  cacheTag("features");
  cacheLife("minutes");
  if (!isDbConfigured()) return [];
  // If the database can't be reached, show everything rather than nothing.
  return readOff().catch(() => []);
}

export const featureOn = async (key: FeatureKey) => !(await disabledFeatures()).includes(key);
