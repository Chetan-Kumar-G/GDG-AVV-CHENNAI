"use client";

import { useEffect, useRef, useState } from "react";

/** The laptop or phone camera, with a three-second timer for group shots. */
export default function Camera({ onPhoto, onClose }: { onPhoto: (file: File) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    dialog.current?.showModal();
    let stream: MediaStream | undefined;
    let gone = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false });
        if (gone) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play();
        setReady(true);
      } catch {
        setError("Couldn't open the camera. Allow it in your browser, or add a photo from your files instead.");
      }
    })();
    return () => {
      gone = true;
      clearTimeout(timer.current);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function snap() {
    const v = video.current!;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    canvas.toBlob((blob) => blob && onPhoto(new File([blob], "camera.jpg", { type: "image/jpeg" })), "image/jpeg", 0.92);
  }
  function countdown(n: number) {
    setCount(n);
    if (n === 0) return snap();
    timer.current = setTimeout(() => countdown(n - 1), 1000);
  }

  const button = "rounded-full px-5 py-2.5 text-sm font-medium disabled:opacity-50";
  return (
    <dialog ref={dialog} onClose={onClose} className="m-auto w-[min(92vw,40rem)] rounded-3xl bg-surface p-4 text-ink backdrop:bg-black/70">
      {error ? (
        <p role="alert" className="p-6 text-sm">
          {error}
        </p>
      ) : (
        <div className="relative">
          <video ref={video} playsInline muted className="aspect-video w-full -scale-x-100 rounded-2xl bg-black object-cover" />
          {count > 0 && <span className="absolute inset-0 grid place-items-center text-8xl font-bold text-white drop-shadow-lg">{count}</span>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => dialog.current?.close()} className={`${button} ring-1 ring-ink/15`}>
          Close
        </button>
        <button type="button" disabled={!ready || count > 0} onClick={() => countdown(3)} className={`${button} ring-1 ring-ink/15`}>
          3 second timer
        </button>
        <button type="button" disabled={!ready || count > 0} onClick={snap} className={`${button} bg-ink text-surface`}>
          Capture
        </button>
      </div>
    </dialog>
  );
}
