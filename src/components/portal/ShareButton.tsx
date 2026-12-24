"use client";

import { useState } from "react";

const pill = "rounded-full px-4 py-2 text-sm font-medium ring-1 ring-ink/10 hover:bg-ink/5";

/** The phone's own share sheet where there is one; otherwise WhatsApp or a copied link. */
export default function ShareButton({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const message = () => `${text}\n${location.href.split("?")[0]}`;
  const share = async () => {
    if (navigator.share) await navigator.share({ title, text: message() }).catch(() => {}); // closing the sheet throws
    else window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, "_blank", "noopener");
  };
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" onClick={share} className={pill}>
        Share
      </button>
      <button type="button" onClick={() => navigator.clipboard?.writeText(message()).then(() => setCopied(true))} className={pill}>
        {copied ? "Copied" : "Copy invite"}
      </button>
    </div>
  );
}
