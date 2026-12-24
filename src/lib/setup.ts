// What a new club still has to set up. Pure, so it can be tested; it only says set or not set.
type Facts = { contactEmail: string; teamSize: number; upcoming: number; lastBackup: Date | undefined; alerts: boolean; autoBackup: boolean };

export function checklist(env: Record<string, string | undefined>, f: Facts, now = new Date()) {
  const has = (...names: string[]) => names.every((n) => Boolean(env[n]));
  const add = "Add in the hosting settings: ";
  return [
    { title: "Contact email", done: !f.contactEmail.endsWith("yourcollege.edu"), fix: "Show an admin on the team page (Admin > Members), or change contactEmail in src/lib/site.ts." },
    { title: "Website address", done: has("NEXT_PUBLIC_SITE_URL"), fix: `${add}NEXT_PUBLIC_SITE_URL.` },
    { title: "Google sign-in", done: has("NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"), fix: `${add}the Firebase web config.` },
    { title: "Online payments", done: has("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"), fix: `${add}the Razorpay keys.` },
    { title: "Payment confirmations (webhook)", done: has("RAZORPAY_WEBHOOK_SECRET"), fix: `${add}RAZORPAY_WEBHOOK_SECRET.` },
    { title: "Email", done: has("BREVO_API_KEY", "EMAIL_FROM"), fix: `${add}BREVO_API_KEY and EMAIL_FROM. Needed for password reset and messages.` },
    { title: "Daily reminders", done: has("CRON_SECRET"), fix: `${add}CRON_SECRET.` },
    { title: "AI assistant", done: has("GEMINI_API_KEY"), fix: `${add}GEMINI_API_KEY.` },
    { title: "Error alerts", done: f.alerts, fix: `${add}ALERT_WEBHOOK_URL (a private Discord or Slack channel), or ALERT_EMAIL.` },
    { title: "Team page", done: f.teamSize > 0, fix: "Turn on “Show on team page” for members under Admin > Members." },
    { title: "An upcoming event", done: f.upcoming > 0, fix: "Publish one under Admin > Events." },
    { title: "Weekly backup by email", done: f.autoBackup, fix: `${add}BACKUP_EMAIL and BACKUP_PASSWORD (12 characters or more). Needs email and daily reminders set up.` },
    { title: "Backup in the last 30 days", done: Boolean(f.lastBackup && now.getTime() - f.lastBackup.getTime() < 30 * 86_400_000), fix: "Download one below." },
  ];
}
