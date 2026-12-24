import { createHash, timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/db/firestore";
import { sendReminders } from "@/lib/notify";

// Vercel calls this once a day (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
const digest = (s: string) => createHash("sha256").update(s).digest();

export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || !isDbConfigured()) return new Response(null, { status: 404 });
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }
  return Response.json({ reminded: await sendReminders() });
}
