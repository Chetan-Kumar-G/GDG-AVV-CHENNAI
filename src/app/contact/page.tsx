import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";

export const metadata = { title: `Contact us · ${site.chapter}` };

export default function ContactPage() {
  return (
    <LegalPage title="Contact us" updated="24 December 2026">
      <p>
        {site.chapter}, {site.college}, {site.city}.
      </p>
      <section>
        <h2>Email</h2>
        <p>
          <a href={`mailto:${site.contactEmail}`} className="text-g-blue hover:underline">
            {site.contactEmail}
          </a>
        </p>
      </section>
      {site.contactPhone && (
        <section>
          <h2>Phone</h2>
          <p>
            <a href={`tel:${site.contactPhone.replace(/\s/g, "")}`} className="text-g-blue hover:underline">
              {site.contactPhone}
            </a>
          </p>
        </section>
      )}
      <section>
        <h2>About payments</h2>
        <p>Send your payment reference so we can find it. We usually reply within 3 working days.</p>
      </section>
    </LegalPage>
  );
}
