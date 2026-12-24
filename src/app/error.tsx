"use client";

import Link from "next/link";
import { useEffect } from "react";

// Shown when a page fails. The details stay in the server log; visitors get a way forward.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-ink/60">That&apos;s on us, not you. Try again in a moment.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={() => retry()} className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
          Try again
        </button>
        <Link href="/" className="rounded-full px-6 py-3 text-sm font-medium ring-1 ring-ink/10">
          Home
        </Link>
      </div>
    </main>
  );
}
