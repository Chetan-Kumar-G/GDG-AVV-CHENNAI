"use client";

import { toggleSignupAlert } from "@/app/actions/rsvp";
import ActionButton from "./ActionButton";

export default function NotifyButton({ eventId, watching }: { eventId: string; watching: boolean }) {
  return (
    <div className="space-y-2">
      {watching && <p className="text-sm text-success">We&apos;ll email you when sign-up opens, within a day of it.</p>}
      <ActionButton action={toggleSignupAlert.bind(null, eventId, !watching)} variant={watching ? "light" : undefined}>
        {watching ? "Don't email me" : "Tell me when it opens"}
      </ActionButton>
    </div>
  );
}
