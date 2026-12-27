"use client";

import { useEffect, useRef, useState } from "react";
import type { Slide } from "@/lib/deck";
import { drawSlide, savePptx } from "./drawSlide";

const pill = "rounded-full px-4 py-2 text-sm font-medium ring-1 ring-ink/15 hover:bg-ink/5";

function Canvas({ slide, className }: { slide: Slide; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) void drawSlide(ref.current, slide);
  }, [slide]);
  return <canvas ref={ref} role="img" aria-label={[slide.name, ...slide.words.map((w) => w.text)].join(". ")} className={className} />;
}

async function savePng(slide: Slide, fileName: string) {
  const canvas = document.createElement("canvas");
  await drawSlide(canvas, slide);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${fileName}-${slide.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  link.click();
}

function Grid({ slides, fileName, onOpen }: { slides: Slide[]; fileName: string; onOpen?: (i: number) => void }) {
  return (
    <ul className="mt-4 grid gap-4 sm:grid-cols-2">
      {slides.map((slide, i) => (
        <li key={`${slide.name}-${i}`}>
          <Canvas slide={slide} className="w-full rounded-2xl ring-1 ring-ink/10" />
          <p className="mt-1 flex items-center justify-between gap-3 text-sm text-ink/60">
            <span className="truncate">{slide.name}</span>
            <span className="flex shrink-0 gap-3">
              {onOpen && (
                <button type="button" onClick={() => onOpen(i)} className="hover:underline">
                  Present from here
                </button>
              )}
              <button type="button" onClick={() => savePng(slide, fileName)} className="text-g-blue hover:underline">
                PNG
              </button>
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function DeckViewer({ talk, posters, fileName }: { talk: Slide[]; posters: Slide[]; fileName: string }) {
  const stage = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const [saving, setSaving] = useState<"" | "busy" | "failed">("");
  const move = (by: number) => setAt((i) => (i === null ? i : Math.min(talk.length - 1, Math.max(0, i + by))));
  const present = (i: number) => {
    setAt(i);
    stage.current?.showModal();
    void stage.current?.requestFullscreen?.().catch(() => {});
  };
  const download = async () => {
    setSaving("busy");
    try {
      await savePptx(talk, fileName);
      setSaving("");
    } catch (err) {
      console.error(err);
      setSaving("failed");
    }
  };
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => present(0)} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface">
          Present
        </button>
        <button type="button" onClick={download} disabled={saving === "busy"} className={pill}>
          {saving === "busy" ? "Preparing…" : "Download PowerPoint"}
        </button>
        {saving === "failed" && <span className="text-sm text-g-red">That didn&apos;t work. Try again.</span>}
      </div>
      <h2 className="mt-8 text-lg font-semibold">Presentation · {talk.length} slides</h2>
      <Grid slides={talk} fileName={fileName} onOpen={present} />
      <h2 className="mt-10 text-lg font-semibold">Posters for social media</h2>
      <Grid slides={posters} fileName={fileName} />

      <dialog
        ref={stage}
        aria-label="Presentation"
        onClose={() => {
          setAt(null);
          if (document.fullscreenElement) void document.exitFullscreen();
        }}
        onKeyDown={(e) => {
          if (["ArrowRight", "PageDown", " "].includes(e.key)) move(1);
          else if (["ArrowLeft", "PageUp"].includes(e.key)) move(-1);
          else return;
          e.preventDefault();
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 backdrop:bg-black"
      >
        {at !== null && talk[at] && (
          <div className="relative flex h-full items-center justify-center" onClick={() => move(1)}>
            <Canvas slide={talk[at]} className="max-h-full w-full object-contain" />
            <div className="absolute bottom-3 right-3 flex gap-2 text-sm text-white opacity-50 hover:opacity-100 focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => move(-1)} className="rounded-full bg-black/70 px-4 py-2">
                ← Back
              </button>
              <span className="rounded-full bg-black/70 px-4 py-2">
                {at + 1} / {talk.length}
              </span>
              <button type="button" onClick={() => move(1)} className="rounded-full bg-black/70 px-4 py-2">
                Next →
              </button>
              <button type="button" onClick={() => stage.current?.close()} className="rounded-full bg-black/70 px-4 py-2">
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
