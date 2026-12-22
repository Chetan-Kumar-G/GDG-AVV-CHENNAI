import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db/firestore";
import { pickClientIp } from "@/lib/client-ip";

// Fixed-window counters in Firestore, so limits hold across restarts and multiple servers.
// Each key reuses one document, so no paid auto-expiry is needed. The id is hashed: no IPs or
// emails are stored.

/** Counts one hit. Returns false once `limit` hits happen within `windowSeconds`. */
export async function rateLimit(name: string, id: string, limit: number, windowSeconds: number) {
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const ref = db().collection("rateLimits").doc(createHash("sha256").update(`${name}:${id}`).digest("hex"));
  return db().runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    const count = data?.bucket === bucket ? (data.count as number) + 1 : 1;
    tx.set(ref, { bucket, count });
    return count <= limit;
  });
}

export async function clientIp() {
  const h = await headers();
  return pickClientIp((name) => h.get(name), Boolean(process.env.VERCEL));
}
