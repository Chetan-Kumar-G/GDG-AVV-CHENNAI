import { backupLines } from "@/lib/db/backup";
import { lastBackup, markBackup } from "@/lib/db/settings";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { seal } from "@/lib/sealed";

const WEEK = 7 * 86400_000;
const LIMIT = 4_000_000; // Brevo's limit for one attachment
const IMAGES = ["avatars", "eventPhotos", "eventWall", "lostFound"]; // too big to email; the Setup page download has them

export const isBackupMailSet = () =>
  Boolean(process.env.BACKUP_EMAIL && (process.env.BACKUP_PASSWORD?.length ?? 0) >= 12 && isEmailConfigured());

/** Run daily; sends once a week has passed since the last backup. */
export async function weeklyBackup() {
  if (!isBackupMailSet()) return "off";
  const last = await lastBackup();
  // An hour's slack, so a run that starts a little early doesn't push it to the eighth day.
  if (last && Date.now() - last.getTime() < WEEK - 3600_000) return "not due";

  let text = "";
  for await (const line of backupLines(IMAGES)) text += line;
  const file = seal(text, process.env.BACKUP_PASSWORD!);
  const to = { email: process.env.BACKUP_EMAIL!, name: "Admin" };
  if (file.length > LIMIT) {
    await sendEmail(to, "Backup too large to email", "Download it from Admin > Setup instead.");
    return "too large";
  }
  const day = new Date().toISOString().slice(0, 10);
  const sent = await sendEmail(to, `Website backup ${day}`, "This week's backup is attached. It opens only with your backup password. Pictures are not included.", "", {
    name: `club-backup-${day}.txt`,
    content: Buffer.from(file).toString("base64"),
  });
  if (!sent) return "failed";
  await markBackup();
  return "sent";
}
