import Link from "next/link";
import Logo from "@/components/Logo";
import { site } from "@/lib/site";
import LoginForm from "./LoginForm";
import GoogleButton from "./GoogleButton";
import { googleSignInEnabled } from "@/lib/firebase-client";
import { isEmailConfigured } from "@/lib/email";
import { siteUrl } from "@/lib/links";

export const metadata = { title: `Sign in · ${site.chapter}` };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="w-16" />
          <span className="text-sm font-semibold">{site.chapter}</span>
        </Link>
        <div className="rounded-3xl bg-surface p-6 shadow-[0_20px_60px_-30px_rgb(66_133_244/0.5)] ring-1 ring-ink/5 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mb-6 mt-1 text-sm text-ink/60">
            {googleSignInEnabled ? "New here? Continue with Google to create your account." : "Use the email and password your club admin gave you."}
          </p>
          {googleSignInEnabled && (
            <>
              <GoogleButton />
              <p className="my-5 text-center text-xs text-ink/50">or use the email and password from your club admin</p>
            </>
          )}
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-ink/50">
          {isEmailConfigured() && siteUrl ? (
            <Link href="/forgot-password" className="underline hover:text-ink">
              Forgot your password?
            </Link>
          ) : (
            "Forgot your password? Ask a club admin to reset it."
          )}
          <br />
          By signing in you agree to the{" "}
          <Link href="/terms" className="underline hover:text-ink">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-ink">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
