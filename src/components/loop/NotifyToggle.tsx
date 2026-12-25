"use client";

import { useEffect, useState, useTransition } from "react";
import { alertState, setAlert } from "@/app/actions/loop";

const bytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function subscription(publicKey: string) {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
}

type Status = "checking" | "off" | "on" | "blocked" | "unsupported";

/** A switch for browser notifications: about one event, or all club news when there is no event. */
export default function NotifyToggle({ publicKey, eventId = null, label, dark }: { publicKey: string; eventId?: string | null; label: string; dark?: boolean }) {
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();

  useEffect(() => {
    let live = true;
    (async () => {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      // Only looks: nothing is registered or asked until the switch is pressed.
      const sub = await (await navigator.serviceWorker.getRegistration("/sw.js"))?.pushManager.getSubscription();
      return sub && (await alertState(sub.endpoint, eventId)) ? "on" : "off";
    })()
      .catch(() => "off" as const)
      .then((s) => live && setStatus(s as Status));
    return () => {
      live = false;
    };
  }, [eventId]);

  const toggle = () =>
    start(async () => {
      setMessage("");
      const turnOn = status !== "on";
      try {
        if (turnOn && (await Notification.requestPermission()) !== "granted") {
          setStatus(Notification.permission === "denied" ? "blocked" : "off");
          return;
        }
        const sub = await subscription(publicKey);
        const result = await setAlert(sub.endpoint, eventId, turnOn);
        if (result.error) setMessage(result.error);
        else setStatus(turnOn ? "on" : "off");
      } catch {
        setMessage("Couldn't change notifications in this browser.");
      }
    });

  const note =
    message ||
    (status === "blocked"
      ? "Notifications are blocked. Allow them in your browser's site settings."
      : status === "unsupported"
        ? "This browser can't show notifications. On iPhone, add the site to your Home Screen first."
        : "");
  const on = status === "on";

  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        disabled={busy || status === "checking" || status === "blocked" || status === "unsupported"}
        className={`flex w-full items-center justify-between gap-4 rounded-2xl px-4 py-3 text-left text-sm font-medium ring-1 transition disabled:opacity-60 ${
          dark ? "bg-white/5 text-white ring-white/15 hover:bg-white/10" : "bg-surface text-ink ring-ink/10 hover:bg-ink/5"
        }`}
      >
        <span>
          <span aria-hidden="true">{on ? "🔔" : "🔕"} </span>
          {label}
        </span>
        <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-g-green" : dark ? "bg-white/20" : "bg-ink/20"}`}>
          <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${on ? "translate-x-5" : ""}`} />
        </span>
      </button>
      <p role="status" className={`mt-1.5 text-xs empty:hidden ${dark ? "text-white/60" : "text-ink/60"}`}>
        {note}
      </p>
    </div>
  );
}
