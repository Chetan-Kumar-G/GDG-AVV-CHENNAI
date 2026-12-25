"use client";

import { useState, useTransition } from "react";
import { uploadEventPhoto } from "@/app/actions/events";
import { FormMessage } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

const MAX_BYTES = 700 * 1024; // stays under the server's 1 MB limit for one upload

// Shrinks the photo until it fits, so pictures straight from a phone work.
export async function shrink(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[1600, 0.82], [1400, 0.75], [1100, 0.7], [800, 0.65]]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("too big");
}

export default function PhotoUploader({ eventId }: { eventId: string }) {
  const [state, setState] = useState<FormState>({});
  const [busy, start] = useTransition();
  return (
    <div className="space-y-2">
      <input
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        aria-label="Event photos"
        className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-surface"
        onChange={(e) => {
          const input = e.currentTarget;
          const files = [...(input.files ?? [])];
          if (!files.length) return;
          start(async () => {
            let result: FormState = {};
            for (const file of files) {
              try {
                const fd = new FormData();
                fd.set("photo", await shrink(file), "photo.jpg");
                result = await uploadEventPhoto(eventId, fd);
              } catch {
                result = { error: `Couldn't read ${file.name}. Try a JPG or PNG.` };
              }
              if (result.error) break;
            }
            setState(result);
            input.value = "";
          });
        }}
      />
      {busy && <p className="text-sm text-ink/60">Uploading…</p>}
      <FormMessage state={state} />
    </div>
  );
}
