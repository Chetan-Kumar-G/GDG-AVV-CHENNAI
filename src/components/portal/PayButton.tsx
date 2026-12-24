"use client";

import { useState, useTransition } from "react";
import type { Checkout } from "@/app/actions/payments";
import type { FormState } from "@/lib/forms";
import { useReady } from "@/components/portal/useReady";
import { FormMessage } from "./ui";

type Reply = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (options: object) => {
      open: () => void;
      on: (event: "payment.failed", handler: (r: { error?: { description?: string } }) => void) => void;
    };
  }
}

// Razorpay's script is only fetched when someone actually presses Pay.
function loadCheckout() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => {
      s.remove();
      resolve(false);
    };
    document.body.appendChild(s);
  });
}

type Props = {
  /** Server actions: one opens an order, the other checks the payment. */
  start: (fields: Record<string, string>) => Promise<{ error: string } | { checkout: Checkout }>;
  confirm: (orderId: string, paymentId: string, signature: string) => Promise<FormState>;
  label: string;
  cancelled: string;
  children?: React.ReactNode;
};

export default function PayButton({ start: open, confirm, label, cancelled, children }: Props) {
  const [state, setState] = useState<FormState>({});
  const [busy, run] = useTransition();
  const ready = useReady();

  const pay = (fields: Record<string, string>) =>
    run(async () => {
      setState({});
      if (!(await loadCheckout())) return setState({ error: "Couldn't load the payment window. Check your connection." });
      const res = await open(fields);
      if ("error" in res) return setState({ error: res.error });
      let failure = "";
      const checkout = new window.Razorpay!({
        ...res.checkout,
        handler: (r: Reply) =>
          run(async () => setState(await confirm(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature))),
        // Closed without paying. The window lets them retry after a failure, so report that here.
        modal: {
          ondismiss: () =>
            setState({ error: failure || cancelled }),
        },
      });
      checkout.on("payment.failed", (r) => {
        failure = `Payment failed${r.error?.description ? `: ${r.error.description}` : "."}`;
        setState({ error: failure });
      });
      checkout.open();
    });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        pay(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
      }}
    >
      {children}
      <button type="submit" disabled={busy || !ready} className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface disabled:opacity-60">
        {busy ? "Working…" : label}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
