import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";
import { EVENT_TERMS } from "@/lib/event-terms";

export const metadata = { title: `Terms of Use · ${site.chapter}` };

export default function TermsPage() {
  const mail = <a href={`mailto:${site.contactEmail}`} className="text-g-blue hover:underline">{site.contactEmail}</a>;
  return (
    <LegalPage title="Terms of Use" updated="24 December 2026">
      <p>
        These terms apply to everyone who uses the {site.chapter} website at {site.college}. By using the site, or signing in
        as a member, you agree to them.
      </p>

      <section>
        <h2>About us</h2>
        <p>
          {site.chapter} is a student-run community. This is not an official Google website, and Google does not run or
          endorse it.
        </p>
      </section>

      <section>
        <h2>Accounts</h2>
        <ul>
          <li>Anyone can create an account with Google. That alone does not make you a club member.</li>
          <li>Club admins create member accounts, or turn a sign-up into one.</li>
          <li>Change your initial password when you first sign in, and don&apos;t share your password with anyone.</li>
          <li>You are responsible for what is done with your account. Tell an admin straight away if you think someone else has used it.</li>
          <li>Admins can change your role, remove you from the website, or delete your account, for example when you leave the club.</li>
        </ul>
      </section>

      <section>
        <h2>Acceptable use</h2>
        <p>Don&apos;t:</p>
        <ul>
          <li>try to get into accounts or pages you haven&apos;t been given access to;</li>
          <li>attack, overload or scan the site, or try to get around its security;</li>
          <li>post content in your profile or on task boards that is offensive, misleading, or someone else&apos;s private information;</li>
          <li>link to anything harmful, or pretend to be someone else.</li>
        </ul>
        <p>Breaking these rules can lead to your account being removed and, where it applies, the matter being reported to the college.</p>
      </section>

      <section>
        <h2>Your content</h2>
        <p>
          You keep ownership of what you add to your profile. You allow the club to show it on this website as described in
          the <Link href="/privacy" className="text-g-blue hover:underline">Privacy Policy</Link>. Admins may edit or remove content that breaks these terms.
        </p>
      </section>

      <section>
        <h2>Events</h2>
        <p>
          Event details can change or events can be cancelled. Registration for an event may happen on another website,
          whose own terms apply. Some events are paid: payments go through Razorpay, and our{" "}
          <Link href="/refunds" className="text-g-blue hover:underline">refund policy</Link> applies. Attendees must follow the college&apos;s rules at every event.
        </p>
        <p>When you join an event you also agree to these, and to any rules shown for that event:</p>
        <ul>
          {EVENT_TERMS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2>No guarantees</h2>
        <p>
          The site is run by student volunteers and is provided as it is. We try to keep it working and accurate but
          can&apos;t promise it will always be available or free of errors.
        </p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>
          We may update these terms; the date at the top shows the latest version. Questions: {mail}.
        </p>
      </section>
    </LegalPage>
  );
}
