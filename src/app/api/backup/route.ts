import { optionalUser } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import { backupLines } from "@/lib/db/backup";
import { isDbConfigured } from "@/lib/db/firestore";
import { markBackup } from "@/lib/db/settings";

export async function GET() {
  const me = isDbConfigured() ? await optionalUser() : null;
  if (me?.role !== "admin" || me.mustChangePassword) return new Response(null, { status: 404 });
  await logAction(me, "Downloaded a database backup");
  const lines = backupLines();
  const body = new ReadableStream({
    async pull(controller) {
      const next = await lines.next();
      if (next.done) {
        await markBackup(); // only once the whole file has gone out
        controller.close();
      } else controller.enqueue(new TextEncoder().encode(next.value));
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Content-Disposition": `attachment; filename="club-backup-${new Date().toISOString().slice(0, 10)}.ndjson"`,
      "Cache-Control": "no-store",
    },
  });
}
