"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser.
const SeatPicker = dynamic(() => import("./SeatPicker"), {
  ssr: false,
  loading: () => <div className="grid h-svh place-items-center text-ink/50">Loading auditorium…</div>,
});

export default function SeatPickerClient() {
  return <SeatPicker />;
}
