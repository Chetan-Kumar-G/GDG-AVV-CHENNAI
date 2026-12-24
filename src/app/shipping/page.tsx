import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";

export const metadata = { title: `Delivery · ${site.chapter}` };

export default function ShippingPage() {
  return (
    <LegalPage title="Delivery" updated="24 December 2026">
      <section>
        <h2>Store orders</h2>
        <p>We don&apos;t ship. Collect your order on the {site.college} campus, {site.city}, by showing your pickup code from the store page.</p>
      </section>
      <section>
        <h2>Event tickets</h2>
        <p>Tickets appear on the event page and your profile as soon as payment goes through. Nothing is posted.</p>
      </section>
      <p>
        Questions?{" "}
        <Link href="/contact" className="text-g-blue hover:underline">
          Contact us
        </Link>
        .
      </p>
    </LegalPage>
  );
}
