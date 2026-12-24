"use client";

import { useActionState } from "react";
import { addCoupon, addResource, addSponsor } from "@/app/actions/content";
import { Field, FormMessage, SubmitButton } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

function useForm(action: (prev: FormState, fd: FormData) => Promise<FormState>) {
  return useActionState(action, {});
}

export function SponsorForm() {
  const [state, action] = useForm(addSponsor);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <Field label="Sponsor name" name="name" required error={e.name} />
      <Field label="Website" name="url" type="url" placeholder="https://…" error={e.url} />
      <Field label="Logo URL" name="logoUrl" type="url" placeholder="https://…" error={e.logoUrl} />
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Add sponsor</SubmitButton>
    </form>
  );
}

export function ResourceForm() {
  const [state, action] = useForm(addResource);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <Field label="Title" name="title" required error={e.title} />
      <Field label="Link" name="url" type="url" required placeholder="https://…" error={e.url} />
      <Field label="Topic" name="topic" placeholder="Web, Android, AI…" error={e.topic} />
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Add resource</SubmitButton>
    </form>
  );
}

export function CouponForm() {
  const [state, action] = useForm(addCoupon);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <Field label="Code" name="code" required maxLength={20} placeholder="DEVFEST20" error={e.code} />
      <Field label="Percent off" name="percent" type="number" min={1} max={90} required error={e.percent} />
      <Field label="Last day (optional)" name="expires" type="date" error={e.expires} />
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save coupon</SubmitButton>
    </form>
  );
}
