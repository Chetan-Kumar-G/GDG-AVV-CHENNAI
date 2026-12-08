"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/forms";

export function SubmitButton({
  children,
  pending,
  variant = "dark",
  className = "",
  ...rest
}: ComponentProps<"button"> & { pending?: ReactNode; variant?: "dark" | "light" | "danger" }) {
  const { pending: busy } = useFormStatus();
  const styles = {
    dark: "bg-ink text-surface hover:bg-ink/90",
    light: "bg-surface text-ink ring-1 ring-ink/10 hover:bg-ink/5",
    danger: "bg-g-red text-white hover:brightness-95",
  }[variant];
  return (
    <button
      type="submit"
      disabled={busy || rest.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${styles} ${className}`}
      {...rest}
    >
      {busy ? (pending ?? "Working…") : children}
    </button>
  );
}

export function Field({
  label,
  name,
  error,
  hint,
  className = "",
  ...input
}: ComponentProps<"input"> & { label: string; name: string; error?: string; hint?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-ink/80">{label}</span>
      <input
        name={name}
        aria-invalid={Boolean(error)}
        className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px] outline-none transition focus:border-g-blue focus:ring-4 focus:ring-g-blue/15 aria-[invalid=true]:border-g-red"
        {...input}
      />
      {error ? (
        <span className="mt-1 block text-xs text-g-red">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-ink/50">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextArea({
  label,
  name,
  error,
  hint,
  ...rest
}: ComponentProps<"textarea"> & { label: string; name: string; error?: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink/80">{label}</span>
      <textarea
        name={name}
        aria-invalid={Boolean(error)}
        className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px] outline-none transition focus:border-g-blue focus:ring-4 focus:ring-g-blue/15 aria-[invalid=true]:border-g-red"
        {...rest}
      />
      {error ? (
        <span className="mt-1 block text-xs text-g-red">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-ink/50">{hint}</span>
      ) : null}
    </label>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-xl bg-g-red/10 px-4 py-3 text-sm text-g-red">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="rounded-xl bg-g-green/10 px-4 py-3 text-sm text-success">
        {state.ok}
      </p>
    );
  return null;
}

// Shown once after creating a member or resetting a password. It is never stored in plain text.
export function TempPassword({ value }: { value: { email: string; password: string } }) {
  const [copied, setCopied] = useState(false);
  const text = `Email: ${value.email}\nFirst password: ${value.password}\nSign in and set your own password.`;
  return (
    <div className="rounded-2xl border border-g-yellow/40 bg-g-yellow/10 p-4 text-sm">
      <p className="font-medium">Login details for the member. Ask them to sign in soon and set their own password.</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-[13px]">
        <dt className="text-ink/60">Email</dt>
        <dd className="break-all">{value.email}</dd>
        <dt className="text-ink/60">Password</dt>
        <dd className="select-all font-semibold">{value.password}</dd>
      </dl>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="mt-3 rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-surface"
      >
        {copied ? "Copied" : "Copy login details"}
      </button>
    </div>
  );
}
