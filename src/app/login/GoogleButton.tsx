"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { googleSignIn } from "@/app/actions/auth";
import { loadGoogleSignIn } from "@/lib/firebase-client";

export default function GoogleButton() {
  const popup = useRef<(() => Promise<string>) | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  useEffect(() => {
    loadGoogleSignIn().then(
      (open) => {
        popup.current = open;
        setReady(true);
      },
      () => setError("Couldn't load Google sign-in. Check your connection and reload.")
    );
  }, []);

  const signIn = async () => {
    setError("");
    let token: string;
    try {
      token = await popup.current!();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError(code === "auth/popup-blocked" ? "Allow pop-ups for this site, then try again." : "Google sign-in didn't work. Please try again.");
      }
      return;
    }
    start(async () => {
      const r = await googleSignIn(token);
      if (r?.error) setError(r.error);
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={signIn}
        disabled={!ready || busy}
        className="w-full rounded-full bg-surface px-5 py-2.5 text-sm font-medium ring-1 ring-ink/15 transition hover:bg-ink/5 disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Continue with Google"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-g-red">{error}</p>}
    </div>
  );
}
