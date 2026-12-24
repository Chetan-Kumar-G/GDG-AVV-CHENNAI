"use client";

import { setPhotoChoice } from "@/app/actions/rsvp";
import ActionButton from "./ActionButton";

/** Lets someone with a place change their answer about photos. */
export default function PhotoChoice({ eventId, noPhotos }: { eventId: string; noPhotos: boolean }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink/60">{noPhotos ? "You've asked not to have photos of you posted." : "Photos from this event may include you."}</p>
      <ActionButton action={setPhotoChoice.bind(null, eventId, !noPhotos)} variant="light">
        {noPhotos ? "Photos of me are OK" : "Don't post photos of me"}
      </ActionButton>
    </div>
  );
}
