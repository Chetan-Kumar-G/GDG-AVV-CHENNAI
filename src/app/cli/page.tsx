import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { disconnectTerminals } from "@/app/actions/cli";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { optionalUser } from "@/lib/auth/dal";
import { countTerminals, TOKEN_DAYS } from "@/lib/db/cli";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import ApproveForm from "./ApproveForm";

export const metadata = { title: `Terminal app · ${site.chapter}`, description: "Your events and contests, in your terminal." };

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";
const INSTALL = `npm install -g ${siteUrl || "https://gdg-avv-chennai.vercel.app"}/gdg-cli.tgz`;
const COMMANDS = [
  ["gdg login", "Connect this computer to your account"],
  ["gdg", "Your events, then a menu of everything"],
  ["gdg events", "Sign up, cancel, pick seats"],
  ["gdg tickets", "Your entry codes and certificates"],
  ["gdg rivals", "Who else is competing"],
  ["gdg ctf --watch", "A live capture-the-flag scoreboard"],
  ["gdg logout", "Disconnect"],
];

export default function CliPage() {
  return (
    <>
      <PortalHeader />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <p className="font-mono text-sm text-g-green">{"$ gdg"}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">The club in your terminal</h1>
        <p className="mt-3 text-ink/60">Sign up for events, show your ticket, play capture the flag and more. It needs Node.js 18 or newer.</p>

        <pre className="mt-6 overflow-x-auto rounded-3xl bg-night p-5 text-sm text-white">
          <code className="select-all">{INSTALL}</code>
        </pre>
        <section className={card}>
          <dl className="space-y-3 text-sm">
            {COMMANDS.map(([command, what]) => (
              <div key={command} className="flex flex-wrap gap-x-4">
                <dt className="w-40 font-mono font-semibold">{command}</dt>
                <dd className="text-ink/60">{what}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={card}>
          <Suspense fallback={null}>
            <Connect />
          </Suspense>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function Connect() {
  await connection();
  const user = await optionalUser();
  if (!user) {
    return (
      <p>
        <Link href="/login" className="text-g-blue underline">
          Sign in
        </Link>
        , then come back here to connect your terminal.
      </p>
    );
  }
  const count = await countTerminals(user.id);
  return (
    <>
      <ApproveForm />
      {count > 0 && (
        <div className="mt-6 border-t border-ink/10 pt-4">
          <p className="mb-2 text-sm text-ink/60">
            {count} terminal{count === 1 ? " is" : "s are"} connected. Each signs out by itself after {TOKEN_DAYS} days.
          </p>
          <ActionButton action={disconnectTerminals} variant="light" confirmText="Sign out every connected terminal?">
            Disconnect all
          </ActionButton>
        </div>
      )}
    </>
  );
}
