"use client";

import { useEffect, useRef, useState } from "react";
import { scratchGift } from "@/app/actions/gifts";

/** A gift under a silver layer the winner rubs off. */
export default function ScratchCard({ eventId, prize, scratched }: { eventId: string; prize: string; scratched: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(scratched);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!el || !c) return;
    const silver = c.createLinearGradient(0, 0, el.width, el.height);
    ["#c9ced6", "#eef1f4", "#aeb4bf", "#dfe3e8"].forEach((color, i) => silver.addColorStop(i / 3, color));
    c.fillStyle = silver;
    c.fillRect(0, 0, el.width, el.height);
    c.fillStyle = "#3c4252";
    c.font = "600 34px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("Scratch here", el.width / 2, el.height / 2 + 12);
    c.globalCompositeOperation = "destination-out";
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = 64;
  }, []);

  const reveal = () => {
    setOpen(true);
    scratchGift(eventId).catch(() => {});
  };

  const rub = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = e.currentTarget;
    const c = el.getContext("2d");
    if (!drawing.current || !c) return;
    const box = el.getBoundingClientRect();
    const point = { x: ((e.clientX - box.left) / box.width) * el.width, y: ((e.clientY - box.top) / box.height) * el.height };
    const from = last.current ?? point;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(point.x, point.y + 0.1);
    c.stroke();
    last.current = point;
  };

  const lift = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawing.current = false;
    last.current = null;
    const el = e.currentTarget;
    const data = el.getContext("2d")?.getImageData(0, 0, el.width, el.height).data;
    if (!data) return;
    let clear = 0;
    let seen = 0;
    // Every 25th pixel is plenty to tell how much is gone.
    for (let i = 3; i < data.length; i += 100) {
      seen++;
      if (data[i] === 0) clear++;
    }
    if (clear / seen > 0.45) reveal();
  };

  return (
    <div className="space-y-2">
      <p className="font-medium">You&apos;ve got a gift!</p>
      <div className="relative w-full max-w-xs select-none overflow-hidden rounded-2xl">
        <div className="flex aspect-[2/1] flex-col items-center justify-center gap-1 bg-[#fff4cc] p-4 text-center text-[#1f2533]" aria-hidden={!open}>
          <span className="text-3xl" aria-hidden="true">🎁</span>
          <span className="break-words text-xl font-bold">{open ? prize : "?"}</span>
        </div>
        <canvas
          ref={canvas}
          width={640}
          height={320}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full cursor-grab touch-none transition-opacity duration-500 motion-reduce:transition-none ${open ? "pointer-events-none opacity-0" : ""}`}
          onPointerDown={(e) => {
            drawing.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            rub(e);
          }}
          onPointerMove={rub}
          onPointerUp={lift}
          onPointerCancel={lift}
        />
      </div>
      <p className="text-sm text-ink/60" aria-live="polite">
        {open ? (
          "Show this to an organiser to collect it."
        ) : (
          <button type="button" onClick={reveal} className="text-g-blue hover:underline">
            Reveal without scratching
          </button>
        )}
      </p>
    </div>
  );
}
