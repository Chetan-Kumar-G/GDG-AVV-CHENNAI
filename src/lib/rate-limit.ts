import "server-only";
import mongoose, { Schema, type Model } from "mongoose";
import { headers } from "next/headers";
import { connectDB } from "@/lib/db/mongoose";

// Fixed-window counters stored in MongoDB, so limits hold across restarts and multiple servers.
// MongoDB deletes each counter by itself once its window has passed (TTL index on expiresAt).

type Counter = { key: string; count: number; expiresAt: Date };

const counterSchema = new Schema<Counter>({
  key: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
counterSchema.index({ key: 1 }, { unique: true });
counterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit: Model<Counter> =
  (mongoose.models.RateLimit as Model<Counter>) || mongoose.model<Counter>("RateLimit", counterSchema);

/** Counts one hit. Returns false once `limit` hits happen within `windowSeconds`. */
export async function rateLimit(name: string, id: string, limit: number, windowSeconds: number) {
  await connectDB();
  const windowMs = windowSeconds * 1000;
  const bucket = Math.floor(Date.now() / windowMs);
  const key = `${name}:${id}:${bucket}`;
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * windowMs) } };
  try {
    const doc = await RateLimit.findOneAndUpdate({ key }, update, { upsert: true, new: true }).lean();
    return (doc?.count ?? 0) <= limit;
  } catch (err) {
    // Two requests created the same counter at once: the other one won, so count against it.
    if ((err as { code?: number }).code !== 11000) throw err;
    const doc = await RateLimit.findOneAndUpdate({ key }, { $inc: { count: 1 } }, { new: true }).lean();
    return (doc?.count ?? 0) <= limit;
  }
}

/** The visitor's IP as reported by the hosting proxy (Vercel and most hosts set x-forwarded-for). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
