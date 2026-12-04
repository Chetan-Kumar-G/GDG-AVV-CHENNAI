import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";

export const metadata = { title: `Privacy Policy · ${site.chapter}` };

export default function PrivacyPage() {
  const mail = <a href={`mailto:${site.contactEmail}`} className="text-g-blue hover:underline">{site.contactEmail}</a>;
  return (
    <LegalPage title="Privacy Policy" updated="4 December 2026">
      <p>
        This policy explains what information the {site.chapter} website at {site.college} keeps about you, why, and what you
        can ask us to do with it. We are a student club, not a company, and we keep as little as we can.
      </p>

      <section>
        <h2>Visitors</h2>
        <p>
          You can read the public pages (home, events, team) without an account. We don&apos;t use analytics, advertising or
          tracking cookies, and we don&apos;t sell or share any data.
        </p>
      </section>

      <section>
        <h2>Members</h2>
        <p>When a club admin creates your account, and when you edit your profile, we store:</p>
        <ul>
          <li>Your name, college email address, designation, team and role in the club.</li>
          <li>Profile details you choose to add: photo link, bio, branch, year, phone number, skills and social links.</li>
          <li>Your password, stored only as a one-way hash. Nobody, including admins, can read it.</li>
          <li>When you last signed in, and tasks you are assigned on event boards.</li>
        </ul>
      </section>

      <section>
        <h2>Who can see it</h2>
        <ul>
          <li>
            <strong>Everyone:</strong> if an admin shows you on the team page, your name, photo, designation, team, bio, skills
            and social links.
          </li>
          <li>
            <strong>Club members:</strong> event task boards, including who is assigned to each task.
          </li>
          <li>
            <strong>Club admins only:</strong> your email address, phone number and sign-in history.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          We set one cookie, and only when you sign in. It keeps you signed in for up to 7 days and can&apos;t be read by
          scripts on the page. It is needed for the site to work, so there is nothing to opt out of.
        </p>
      </section>

      <section>
        <h2>Where it is stored</h2>
        <p>
          Data is stored in a MongoDB database run by the club, and the site is hosted by a cloud provider. Connections are
          encrypted. We limit sign-in attempts to protect accounts from password guessing.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          We keep your account while you are part of the club. When you leave, an admin removes you from the website and can
          delete your account completely on request.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Edit or remove your own profile details at any time from your profile page.</li>
          <li>Ask us for a copy of your data, to correct it, or to delete your account: email {mail}.</li>
        </ul>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </section>
    </LegalPage>
  );
}
