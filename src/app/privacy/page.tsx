import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";

export const metadata = { title: `Privacy Policy · ${site.chapter}` };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="25 December 2026">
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
        <h2>Newsletter and notifications</h2>
        <ul>
          <li>If you subscribe to the newsletter we keep your email address until you unsubscribe. Every issue has an unsubscribe link.</li>
          <li>
            If you turn on browser notifications we keep the address your browser gives us for sending them, and which events you
            chose. No name or account is stored with it. Turning every alert off deletes it.
          </li>
        </ul>
      </section>

      <section>
        <h2>Accounts</h2>
        <p>When you sign up with Google, when a club admin creates your account, and when you edit your profile, we store:</p>
        <ul>
          <li>Your name, email address, designation, team and role in the club.</li>
          <li>If you use Google sign-in: your Google account ID and profile photo link. We never see your Google password.</li>
          <li>Profile details you choose to add: photo, bio, branch, year, phone number, skills and social links.</li>
          <li>Your password, stored only as a one-way hash. Nobody, including admins, can read it.</li>
          <li>When you last signed in, and tasks you are assigned on event boards.</li>
          <li>Events you sign up for, whether you checked in, and any rating or comment you leave.</li>
          <li>Your answers to an event&apos;s sign-up questions, your team for team events, and whether you asked not to have photos of you posted.</li>
          <li>Projects you share.</li>
          <li>If you apply to join a team: the team and what you wrote.</li>
          <li>A record of changes admins make, which can include your name.</li>
          <li>Your poll votes, talk proposals and volunteer shifts. Other members see the names on a shift.</li>
          <li>Your roll number, if you add it. It goes on attendance lists for events you attended, which may be given to faculty.</li>
          <li>Looking-for-team posts (signed-in users see your name and the contact you type), questions you ask at events (organisers see your name) and your study track ticks.</li>
          <li>Certificates given to you for volunteering or speaking, and any club equipment lent to you. If an AI summary of event feedback is made, ratings and comments are sent to Google Gemini without your name.</li>
          <li>For events that run late: whether you are a day scholar or hosteller, your bus route, when you must leave and whether you need a room. Organisers and your own team see this.</li>
          <li>At events: help requests you raise (seen by you and the event&apos;s helpers) and announcements you post. If you switch it on, your name is shown to others on your bus route.</li>
          <li>If you are made a coordinator of an event, your name is shown to the people signed up for it.</li>
          <li>Lost and found posts and their photos, seen by people at that event. Pressing the help button shares your name, seat and where you say you are with the event&apos;s helpers.</li>
          <li>Your memory book: the notes, drawings and photos you put in it. Only you see it on the site, the camera is used only when you open it, and it is left out of club backups.</li>
          <li>Hackathon entries: your project, links and team name, which become public with the results. Judges&apos; marks are seen only by judges and organisers.</li>
          <li>Photos you add to an event&apos;s photo wall. They are public only once an organiser approves them, and you can remove them. Location and camera details are stripped.</li>
          <li>If you switch on your portfolio page: anyone with its link sees your name, photo, bio, skills, links, attendance, certificates, projects and results. You can hide it at any time.</li>
          <li>Store orders: the items, sizes, amounts, pickup code and Razorpay reference numbers. Kept even if you delete your account.</li>
          <li>
            For paid events: the amount, date and Razorpay reference numbers. Razorpay takes your card, UPI or bank details
            directly; we never see them. Payment records are kept even if you delete your account.
          </li>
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
            <strong>Admins and the event lead:</strong> who signed up for and attended that event, and feedback comments
            (shown without names). They also see sign-up answers and team names.
          </li>
          <li>
            <strong>Others signed up to the same event:</strong> how many are going and, for team events, each team&apos;s name
            and size. Never your own name or details.
          </li>
          <li>
            <strong>Anyone with the link:</strong> your attendance certificate, showing your name and the event.
          </li>
          <li>
            <strong>Signed-in people:</strong> your name, photo, points and badges on the leaderboard, only if you turn that on.
          </li>
          <li>
            <strong>Everyone:</strong> projects you share, with your name.
          </li>
          <li>
            <strong>Club admins shown on the team page:</strong> your name, role and email address are also on the Contact page, so people
            can write to you.
          </li>
          <li>
            <strong>Club admins only</strong> (apart from the above): your email address, phone number and sign-in history, and everything in the
            profile of someone who signed up but is not a member.
          </li>
        </ul>
      </section>

      <section>
        <h2>Google services</h2>
        <p>
          Google sign-in uses Firebase Authentication, which keeps its own record of your Google account and loads scripts from
          Google. The &quot;Ask AI&quot; page sends your question, together with public event and team information, to Google&apos;s
          Gemini API. Google handles that data under its own terms, so don&apos;t type personal details there. Our Telegram bot works the same way: your
          messages pass through Telegram, and questions are sent to Gemini. We don&apos;t keep them. If you send /subscribe, we keep
          your chat number so announcements can reach you, until you send /unsubscribe. If you link the bot to your account, we keep that chat&apos;s number with your account until you disconnect, and any Wi-Fi details and alerts it sends you pass through Telegram.
        </p>
      </section>

      <section>
        <h2>Stage screen</h2>
        <p>
          The big-screen page for events can show players from Spotify, YouTube, Apple Music, SoundCloud or Google Slides when an
          organiser pastes a link. Those services then receive what they normally would from a visitor. Names and scores typed
          there stay in that browser.
        </p>
      </section>

      <section>
        <h2>Videos</h2>
        <p>
          The home page, the Team page and some event pages show YouTube videos, using YouTube&apos;s privacy-enhanced player. YouTube then receives what it
          normally would when a video is shown, such as your IP address.
        </p>
      </section>

      <section>
        <h2>Email and camera</h2>
        <p>
          If the club has turned on email, we send confirmations and reminders for events you sign up for through Brevo, which
          receives your name and email address to deliver them. The ticket scanner used by organisers reads QR codes on their own
          device; no pictures are sent or saved.
        </p>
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
          Data is stored in a Google Cloud Firestore database run by the club, and the site is hosted by a cloud provider. Connections are
          encrypted. We limit sign-in attempts to protect accounts from password guessing.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          We keep your account while you are part of the club. When you leave, an admin removes you from the website and can
          delete your account completely on request. You can also delete it yourself from your profile page.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Edit or remove your own profile details at any time from your profile page.</li>
          <li>Download a copy of your data, or delete your account, from your profile page.</li>
          <li>Ask us to correct something, or for help with either: use the addresses on our <Link href="/contact" className="text-g-blue hover:underline">Contact page</Link>.</li>
        </ul>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </section>
    </LegalPage>
  );
}
