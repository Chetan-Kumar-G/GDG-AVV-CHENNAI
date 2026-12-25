import { newsletterReady } from "@/lib/newsletter";
import { pushPublicKey } from "@/lib/push";
import NewsletterForm from "./NewsletterForm";
import NotifyToggle from "./NotifyToggle";

/** The sign-up band above the footer links. Shows only what is set up. */
export default function StayInLoop() {
  const key = pushPublicKey();
  const email = newsletterReady();
  if (!key && !email) return null;
  const card = "rounded-3xl bg-white/5 p-5 ring-1 ring-white/10 sm:p-6";
  return (
    <section aria-label="Stay in the loop" className="grid gap-4 border-b border-white/10 py-8 md:grid-cols-2">
      {email && (
        <div className={card}>
          <h2 className="text-lg font-semibold text-white">The club newsletter</h2>
          <p className="mb-4 mt-1">Events, results and opportunities, now and then. Unsubscribe any time.</p>
          <NewsletterForm />
        </div>
      )}
      {key && (
        <div className={card}>
          <h2 className="text-lg font-semibold text-white">Browser notifications</h2>
          <p className="mb-4 mt-1">Hear about new events the moment they&apos;re announced. No account needed.</p>
          <NotifyToggle publicKey={key} label="Notify me about club news" dark />
        </div>
      )}
    </section>
  );
}
