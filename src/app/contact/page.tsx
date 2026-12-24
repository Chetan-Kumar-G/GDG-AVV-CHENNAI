import { Suspense } from "react";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";
import Organisers from "./Organisers";

export const metadata = { title: `Contact us · ${site.chapter}` };

export default function ContactPage() {
  return (
    <LegalPage title="Contact us" updated="24 December 2026">
      <p>
        {site.chapter}, {site.college}, {site.city}.
      </p>
      <section>
        <h2>Email the organisers</h2>
        <Suspense fallback={<p>Loading…</p>}>
          <Organisers />
        </Suspense>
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
      {site.chapterUrl && (
        <section>
          <h2>Official chapter page</h2>
          <p>
            <a href={site.chapterUrl} target="_blank" rel="noopener noreferrer" className="text-g-blue hover:underline">
              Our page on Google Developer Groups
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
