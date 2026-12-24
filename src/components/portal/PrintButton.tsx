"use client";

export default function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
      Print or save as PDF
    </button>
  );
}
