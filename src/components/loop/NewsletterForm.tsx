"use client";

import { useActionState } from "react";
import { subscribeNewsletter } from "@/app/actions/loop";
import type { FormState } from "@/lib/forms";

export default function NewsletterForm() {
  const [state, run, pending] = useActionState<FormState, FormData>(subscribeNewsletter, {});
  if (state.ok)
    return (
      <p role="status" className="rounded-2xl bg-g-green/20 px-4 py-3 text-sm text-white">
        ✉️ {state.ok}
      </p>
    );
  return (
    <form action={run}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          name="email"
          required
          maxLength={254}
          autoComplete="email"
          aria-label="Your email address"
          placeholder="you@college.edu"
          className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-[15px] text-white ring-1 ring-white/20 placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-g-blue"
        />
        <button type="submit" disabled={pending} className="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-night hover:bg-white/90 disabled:opacity-60">
          {pending ? "Sending…" : "Subscribe"}
        </button>
      </div>
      <p role="alert" className="mt-1.5 text-xs text-g-yellow empty:hidden">
        {state.fieldErrors?.email ?? state.error}
      </p>
    </form>
  );
}
