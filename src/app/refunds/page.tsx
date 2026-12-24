import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";

export const metadata = { title: `Refunds and cancellations · ${site.chapter}` };

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds and Cancellations" updated="24 December 2026">
      <p>This applies to paid events and store orders of the {site.chapter} at {site.college}. Free events have no charges.</p>
      <section>
        <h2>If we cancel an event</h2>
        <p>Everyone who paid gets the full amount back.</p>
      </section>
      <section>
        <h2>If you can&apos;t attend</h2>
        <p>Email an organiser (see our <Link href="/contact" className="text-g-blue hover:underline">Contact page</Link>) at least 48 hours before the event starts for a full refund. After that, and for no-shows, we don&apos;t refund.</p>
      </section>
      <section>
        <h2>Store orders</h2>
        <p>If an item is faulty, the wrong size was handed over, or we can&apos;t supply it, email an organiser for a replacement or a full refund. Orders are collected on campus; we don&apos;t ship.</p>
      </section>
      <section>
        <h2>Payment problems</h2>
        <p>If money left your account but you have no ticket or order, or you were charged twice, email an organiser with the payment reference.</p>
      </section>
      <section>
        <h2>How refunds arrive</h2>
        <p>Refunds go back to the way you paid, through Razorpay, usually within 5 to 7 working days.</p>
      </section>
    </LegalPage>
  );
}
