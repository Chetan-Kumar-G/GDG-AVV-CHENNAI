import { requireAdmin } from "@/lib/auth/dal";
import { listByRole } from "@/lib/db/users";
import { toMember } from "@/lib/members";
import { toCsv } from "@/lib/csv";

export async function GET() {
  await requireAdmin();
  const docs = (await listByRole("guest")).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const rows = docs.map(toMember).map((m) => [
    m.name, m.email, m.phone, m.branch, m.year, m.skills.join("; "), m.bio,
    m.social.github, m.social.linkedin, m.social.website,
    m.status, m.createdAt ?? "", m.lastLoginAt ?? "",
  ]);
  const header = ["Name", "Email", "Phone", "Branch", "Year", "Skills", "Bio", "GitHub", "LinkedIn", "Website", "Status", "Signed up", "Last sign in"];
  return new Response("\uFEFF" + toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="signups.csv"',
      "Cache-Control": "no-store",
    },
  });
}
