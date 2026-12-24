"use client";

import { logout } from "@/app/actions/auth";
import { forgetAllTickets } from "./OfflineTickets";

/** Signing out also removes the entry codes saved on this device. */
export default function SignOutForm({ children }: { children: React.ReactNode }) {
  return (
    <form action={logout} onSubmit={forgetAllTickets} className="ml-1 flex items-center gap-2">
      {children}
    </form>
  );
}
