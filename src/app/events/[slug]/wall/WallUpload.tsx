"use client";

import { useState, useTransition } from "react";
import { uploadWallPhoto } from "@/app/actions/wall";
import { shrink } from "@/app/admin/events/PhotoUploader";
import { FormMessage } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

export default function WallUpload({ eventId }: { eventId: string }) {
  const [state, setState] = useState<FormState>({});
  const [busy, start] = useTransition();
  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-3xl border-2 border-dashed border-ink/20 p-8 text-center hover:border-g-blue focus-within:border-g-blue">
        <span className="text-3xl" aria-hidden>
          📸
        </span>
        <span className="font-medium">{busy ? "Uploading…" : "Add photos"}</span>
        <span className="text-xs text-ink/60">From your camera or gallery. Location details are removed.</span>
        <input
          type="file"
          multiple
          accept="image/*"
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            const input = e.currentTarget;
            const files = [...(input.files ?? [])].slice(0, 10);
            if (!files.length) return;
            start(async () => {
              let result: FormState = {};
              for (const file of files) {
                try {
                  const fd = new FormData();
                  fd.set("photo", await shrink(file), "photo.jpg");
                  result = await uploadWallPhoto(eventId, fd);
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
      </label>
      <FormMessage state={state} />
    </div>
  );
}
