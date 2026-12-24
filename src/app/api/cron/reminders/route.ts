import { createHash, timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { reportError } from "@/lib/alerts";
import { weeklyBackup } from "@/lib/backup-mail";
import { isDbConfigured } from "@/lib/db/firestore";
import { sendReminders } from "@/lib/notify";
import { sendSignupAlerts } from "@/lib/signup-alerts";

// Vercel calls this once a day (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
const digest = (s: string) => createHash("sha256").update(s).digest();

export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || !isDbConfigured()) return new Response(null, { status: 404 });
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }
  const reminded = await sendReminders();
  // A failed backup must not hide whether the reminders went out.
  const backup = await weeklyBackup().catch(async (err) => {
    await reportError("weekly backup", err);
    return "failed";
  });
  const signupAlerts = await sendSignupAlerts().catch(async (err) => {
    await reportError("sign-up alerts", err);
    return "failed";
  });
  return Response.json({ reminded, backup, signupAlerts });
}
