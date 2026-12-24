"use client";

import { useActionState } from "react";
import { deleteMyAccount } from "@/app/actions/account";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";

export default function YourData({ usePassword, isAdmin }: { usePassword: boolean; isAdmin: boolean }) {
  const [state, action] = useActionState(deleteMyAccount, {});
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
      <h2 className="text-lg font-semibold">Your data</h2>
      <p className="mb-3 mt-1 text-sm text-ink/60">A copy of what the club keeps about you.</p>
      <a href="/api/my-data" download className="inline-flex rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-ink/10 hover:bg-ink/5">
        Download my data
      </a>

      <details className="mt-6">
        <summary className="cursor-pointer text-sm text-g-red">Delete my account</summary>
        {isAdmin ? (
          <p className="mt-3 text-sm text-ink/60">You&apos;re an admin. Ask another admin to change your role first.</p>
        ) : (
          <form action={action} className="mt-3 max-w-sm space-y-3">
            <p className="text-sm text-ink/70">
              This can&apos;t be undone. Your profile, sign-ups, tickets and certificates are removed. Paid tickets are lost and not
              refunded automatically. Payment and store records are kept.
            </p>
            {usePassword ? (
              <Field label="Your password" name="confirm" type="password" autoComplete="current-password" required />
            ) : (
              <Field label="Type your email to confirm" name="confirm" type="email" autoComplete="off" required />
            )}
            <FormMessage state={state} />
            <SubmitButton variant="danger" pending="Deleting…">
              Delete for good
            </SubmitButton>
          </form>
        )}
      </details>
    </section>
  );
}
