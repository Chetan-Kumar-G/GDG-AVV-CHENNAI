"use client";

import { useState, useTransition } from "react";
import { postLost } from "@/app/actions/lost";
import { shrink } from "@/app/admin/events/PhotoUploader";
import { useReady } from "@/components/portal/useReady";
import { FormMessage } from "@/components/portal/ui";
import type { FormState } from "@/lib/forms";

const input = "w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]";

export default function LostForm({ eventId }: { eventId: string }) {
  const [state, setState] = useState<FormState>({});
  const [busy, start] = useTransition();
  const ready = useReady();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        start(async () => {
          try {
            const file = fd.get("photo");
            if (file instanceof File && file.size > 0) fd.set("photo", await shrink(file), "photo.jpg");
            else fd.delete("photo");
            const result = await postLost(eventId, fd);
            setState(result);
            if (result.ok) form.reset();
          } catch {
            setState({ error: "Couldn't read that picture. Try a JPG or PNG." });
          }
        });
      }}
    >
      <select name="kind" aria-label="Lost or found" className={input}>
        <option value="lost">I lost something</option>
        <option value="found">I found something</option>
      </select>
      <input name="text" required maxLength={200} aria-label="What and where" placeholder="What is it, and where?" className={input} />
      <label className="block text-sm text-ink/70">
        Photo (optional)
        <input type="file" name="photo" accept="image/*" className="mt-1 block w-full text-sm" />
      </label>
      <FormMessage state={state} />
      <button type="submit" disabled={busy || !ready} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface disabled:opacity-60">
        {busy ? "Posting…" : "Post"}
      </button>
    </form>
  );
}
