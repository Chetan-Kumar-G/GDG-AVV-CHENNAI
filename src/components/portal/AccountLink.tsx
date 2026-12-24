import Link from "next/link";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";

/** The home page menu's last item: your profile if you're signed in, otherwise the way in. */
export default async function AccountLink() {
  const user = isDbConfigured() ? await optionalUser() : null;
  return (
    <Link href={user ? "/dashboard" : "/login"} className="btn-glass hidden md:inline-flex">
      {user ? "Profile" : "Sign in"}
    </Link>
  );
}
