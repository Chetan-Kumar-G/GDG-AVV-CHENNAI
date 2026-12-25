import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { site } from "@/lib/site";
import ChangePasswordForm from "./ChangePasswordForm";

export const metadata = { title: `Change password · ${site.chapter}` };

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser({ allowPendingPasswordChange: true });
  if (!user.hasPassword) redirect("/dashboard"); // Google-only account
  const firstTime = user.mustChangePassword;
  return (
    <>
      <PortalHeader user={user} />
      <main className="flex justify-center px-4 py-12">
        <div className="w-full max-w-sm rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            {firstTime ? `Welcome, ${user.name.split(" ")[0]}` : "Change password"}
          </h1>
          <p className="mb-6 mt-1 text-sm text-ink/60">
            {firstTime
              ? "Before you continue, replace your initial password with one only you know."
              : "You'll be signed out on your other devices."}
          </p>
          <ChangePasswordForm firstTime={firstTime} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
