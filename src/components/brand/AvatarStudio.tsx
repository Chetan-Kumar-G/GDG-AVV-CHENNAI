"use client";

// Puts someone's photo into the brand's round avatar frame, ready to use on social media.
import { useState } from "react";
import { INK, mark, PALETTES, shapes, sharpPhoto, type Tone } from "@/lib/brand";
import { initials } from "@/lib/members";

const SIZE = 800;

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

async function draw(name: string, photo: string, tone: Tone) {
  const { core, halftone, pastel } = PALETTES[tone];
  const frame =
    `<path d="M0 0H330V70Q330 260 130 260H0z" fill="${halftone}" stroke="${INK}" stroke-width="3"/>` +
    `<path d="M800 470V800H410Q430 690 560 690Q700 670 700 560Q710 480 800 470z" fill="${pastel}" stroke="${INK}" stroke-width="3"/>` +
    shapes.globe(150, 150, 46) +
    shapes.dots(735, 340, 44, 2, core, true) +
    shapes.pill(470, 610, 220, 120, "#ffffff") +
    mark(505, 632, 150);
  const [picture, art] = await Promise.all([
    photo ? load(sharpPhoto(photo, 800)) : null,
    load(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${frame}</svg>`)}`),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext("2d")!;
  c.beginPath();
  c.arc(400, 400, 396, 0, Math.PI * 2);
  c.save();
  c.clip();
  c.fillStyle = pastel;
  c.fillRect(0, 0, SIZE, SIZE);
  if (picture) {
    const side = Math.min(picture.width, picture.height);
    c.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  } else {
    c.fillStyle = INK;
    c.font = `700 260px ${getComputedStyle(document.body).fontFamily}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(initials(name), 400, 415);
  }
  if (art) c.drawImage(art, 0, 0);
  c.restore();
  c.lineWidth = 6;
  c.strokeStyle = INK;
  c.stroke();
  return { url: canvas.toDataURL("image/png"), missed: Boolean(photo) && !picture };
}

export default function AvatarStudio({ name, photo }: { name: string; photo: string }) {
  const [result, setResult] = useState<{ url: string; missed: boolean }>();
  const [picked, setPicked] = useState(""); // a photo from this device, which never leaves it
  const [tone, setTone] = useState<Tone>("blue");
  const make = async (next: Tone, source = picked || photo) => {
    setTone(next);
    setResult(await draw(name, source, next));
  };
  const pick = (file?: File) => {
    if (!file) return;
    if (picked) URL.revokeObjectURL(picked);
    const url = URL.createObjectURL(file);
    setPicked(url);
    void make(tone, url);
  };
  return (
    <div className="flex flex-wrap items-center gap-5">
      {result && (
        // eslint-disable-next-line @next/next/no-img-element -- drawn in the browser
        <img src={result.url} alt="Your GDG avatar" width={160} height={160} />
      )}
      <div>
        <p className="text-sm text-ink/60">Pick a colour.</p>
        <div className="mt-2 flex gap-2">
          {(Object.keys(PALETTES) as Tone[]).map((colour) => (
            <button
              key={colour}
              type="button"
              aria-label={`Make a ${colour} avatar`}
              onClick={() => make(colour)}
              className="size-11 rounded-full ring-1 ring-ink/20 hover:scale-110"
              style={{ background: PALETTES[colour].core }}
            />
          ))}
        </div>
        <label className="mt-3 block text-sm text-ink/70">
          Or use a photo from this device
          <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} className="mt-1 block text-sm" />
        </label>
        {result && (
          <a href={result.url} download="gdg-avatar.png" className="mt-3 inline-block rounded-full bg-ink px-5 py-2 text-sm font-medium text-surface">
            Download avatar
          </a>
        )}
        {result?.missed && <p className="mt-2 max-w-xs text-xs text-g-red">Your profile photo couldn&apos;t be copied, so initials were used. Pick a photo from your device instead.</p>}
      </div>
    </div>
  );
}
