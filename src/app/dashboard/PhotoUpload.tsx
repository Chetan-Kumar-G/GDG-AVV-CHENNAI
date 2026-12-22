"use client";

import { useState, useTransition } from "react";
import { uploadAvatar } from "@/app/actions/profile";
import { FormMessage } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

const SIZE = 320;

// Crop to a square and shrink before uploading, so phone photos of any size work.
async function toSquareJpeg(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("empty"))), "image/jpeg", 0.85));
}

export default function PhotoUpload() {
  const [state, setState] = useState<FormState>({});
  const [busy, start] = useTransition();

  return (
    <div className="mb-6 space-y-2">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-ink/80">Profile picture</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-surface"
          onChange={(e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (!file) return;
            start(async () => {
              try {
                const fd = new FormData();
                fd.set("photo", await toSquareJpeg(file), "photo.jpg");
                setState(await uploadAvatar(fd));
              } catch {
                setState({ error: "Couldn't read that image. Try a JPG or PNG." });
              }
              input.value = "";
            });
          }}
        />
      </label>
      {busy && <p className="text-sm text-ink/60">Uploading…</p>}
      <FormMessage state={state} />
    </div>
  );
}
