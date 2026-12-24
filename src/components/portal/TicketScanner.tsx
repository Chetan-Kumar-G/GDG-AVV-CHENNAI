"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { checkInByCode } from "@/app/actions/rsvp";
import type { FormState } from "@/lib/forms";
import { FormMessage } from "./ui";

/** Reads ticket QR codes from the camera and checks people in one after another. */
export default function TicketScanner({ eventId }: { eventId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [state, setState] = useState<FormState>({});

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let stopped = false;
    let last = "";
    const canvas = document.createElement("canvas");

    const look = async () => {
      const v = video.current;
      if (v && v.videoWidth) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(v, 0, 0);
        const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        const code = found?.data.match(/\/checkin\/([\w-]{22})$/)?.[1];
        // The same ticket stays in view for a moment: only send it once.
        if (code && code !== last) {
          last = code;
          setState(await checkInByCode(eventId, code).catch(() => ({ error: "Couldn't reach the server. Scan again." })));
          navigator.vibrate?.(80);
        } else if (found && !code) setState({ error: "That isn't a ticket from this site." });
      }
      if (!stopped) timer = window.setTimeout(look, 250);
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current!.srcObject = s;
        look();
      })
      .catch(() => {
        setState({ error: "Couldn't open the camera. Allow camera access for this site and try again." });
        setOn(false);
      });

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on, eventId]);

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setOn(!on)} className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
        {on ? "Stop camera" : "Start camera"}
      </button>
      {on && <video ref={video} autoPlay muted playsInline className="aspect-square w-full rounded-3xl bg-black object-cover" />}
      <div aria-live="polite">
        <FormMessage state={state} />
      </div>
    </div>
  );
}
