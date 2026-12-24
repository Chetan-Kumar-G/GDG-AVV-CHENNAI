"use client";

import { useState, useTransition } from "react";
import { askAssistant } from "@/app/actions/ask";
import { useReady } from "@/components/portal/useReady";

const EXAMPLES = ["What events are coming up?", "Is there anything about AI?", "Who runs the club?"];

type Turn = { q: string; a: string; failed?: boolean };

export default function AskBox() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [asking, setAsking] = useState("");
  const [busy, start] = useTransition();
  const ready = useReady();

  const send = (q: string) => {
    if (busy || q.trim().length < 2) return;
    setText("");
    setAsking(q);
    start(async () => {
      const r = await askAssistant(q).catch(() => ({ answer: undefined, error: "Couldn't reach the site. Try again." }));
      setTurns((t) => [...t, { q, a: r.answer ?? r.error ?? "", failed: !r.answer }]);
      setAsking("");
    });
  };

  return (
    <div className="mt-8 space-y-4">
      <ul className="space-y-4" aria-live="polite">
        {turns.map((t, i) => (
          <li key={i} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] rounded-3xl bg-ink px-4 py-2 text-sm text-surface">{t.q}</p>
            <p className={`w-fit max-w-[85%] whitespace-pre-line rounded-3xl bg-surface px-4 py-3 text-sm ring-1 ring-ink/5 ${t.failed ? "text-g-red" : ""}`}>{t.a}</p>
          </li>
        ))}
        {busy && asking && <li className="text-sm text-ink/50">Looking that up…</li>}
      </ul>
      {turns.length === 0 && !busy && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((x) => (
            <button key={x} type="button" onClick={() => send(x)} className="rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5">
              {x}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex gap-2"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          aria-label="Your question"
          placeholder="Ask about events or the club…"
          className="w-full rounded-full border border-ink/10 bg-surface px-4 py-2.5 text-[15px] outline-none focus:border-g-blue"
        />
        <button disabled={busy || !ready} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface disabled:opacity-60">
          Ask
        </button>
      </form>
      <p className="text-xs text-ink/50">
        Each question is answered on its own by Google&apos;s Gemini AI and can be wrong, so check the event page. Don&apos;t type personal details.
      </p>
    </div>
  );
}
