import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { actingUser } from "@/lib/acting";
import { isId } from "@/lib/db/ids";
import { getUser } from "@/lib/db/users";
import { toMember, type Member } from "@/lib/members";
import { readSession } from "./session";

// Data Access Layer: every page and server action checks auth through here.
// The cookie only says who you claim to be. The database decides if you are still allowed in,
// so removing a member or changing their role takes effect on their very next request.

const fromCookie = cache(async (): Promise<Member | null> => {
  const session = await readSession();
  if (!session || !isId(session.uid)) return null;

  const doc = await getUser(session.uid);
  if (!doc || doc.status !== "active" || doc.sessionVersion !== session.sv) return null;
  return toMember(doc);
});

// A terminal request has been checked already (lib/cli-auth.ts) and says who it is for.
const getCurrentUser = async () => actingUser() ?? fromCookie();

/** The signed-in person, or null. For public pages that offer more when you're signed in. */
export async function optionalUser() {
  const user = await getCurrentUser();
  return user && !user.mustChangePassword ? user : null;
}

export async function requireUser(opts: { allowPendingPasswordChange?: boolean } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowPendingPasswordChange) redirect("/change-password");
  return user;
}

// Club members and admins only. Google sign-ups ("guest") stay out of the team area.
export async function requireMember() {
  const user = await requireUser();
  if (user.role === "guest") redirect("/dashboard");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
