import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { User } from "@/lib/db/user.model";
import { toMember, type Member } from "@/lib/members";
import { readSession } from "./session";

// Data Access Layer: every page and server action checks auth through here.
// The cookie only says who you claim to be. The database decides if you are still allowed in,
// so removing a member or changing their role takes effect on their very next request.

export const getCurrentUser = cache(async (): Promise<Member | null> => {
  const session = await readSession();
  if (!session || !isValidObjectId(session.uid)) return null;

  await connectDB();
  const doc = await User.findById(session.uid).lean();
  if (!doc || doc.status !== "active" || doc.sessionVersion !== session.sv) return null;
  return toMember(doc);
});

export async function requireUser(opts: { allowPendingPasswordChange?: boolean } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowPendingPasswordChange) redirect("/change-password");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
