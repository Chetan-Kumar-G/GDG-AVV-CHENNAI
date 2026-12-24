import { connection } from "next/server";
import { isDbConfigured } from "@/lib/db/firestore";
import { listTeam } from "@/lib/db/users";
import { site } from "@/lib/site";

const link = "break-all text-g-blue hover:underline";

/** Admins shown on the team page, read on each visit. Unticking "Show on team page" hides one. */
export default async function Organisers() {
  await connection();
  let organisers: { id: string; name: string; designation: string; email: string }[] = [];
  if (isDbConfigured()) {
    try {
      organisers = (await listTeam()).filter((u) => u.role === "admin");
    } catch (err) {
      console.error("[contact]", err);
    }
  }
  // The club's own address too, once site.ts has a real one.
  const club = site.contactEmail.endsWith("yourcollege.edu") ? "" : site.contactEmail;

  if (!club && organisers.length === 0) {
    return <p>No email address to show right now. Please reach us through the links below.</p>;
  }
  return (
    <ul>
      {club && (
        <li>
          <a href={`mailto:${club}`} className={link}>{club}</a>
        </li>
      )}
      {organisers.map((o) => (
        <li key={o.id}>
          {o.name}, {o.designation === "Member" ? "Organiser" : o.designation}: <a href={`mailto:${o.email}`} className={link}>{o.email}</a>
        </li>
      ))}
    </ul>
  );
}
