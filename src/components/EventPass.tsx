"use client";

// Someone's ticket (with a stub they can tear off) and their name badge.
import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore } from "react";
import TearTicket from "./bits/TearTicket";
import { INK, mark, OFF_WHITE, PALETTES, shapes, sharpPhoto, toneFor } from "@/lib/brand";
import { site } from "@/lib/site";

const Lanyard = dynamic(() => import("./bits/Lanyard"), { ssr: false });

const NARROW = "(max-width: 700px)";
const watchWidth = (changed: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

const pill = "rounded-full px-4 py-2 text-sm font-medium ring-1 ring-ink/15 hover:bg-ink/5";
const Stripes = () => (
  <span className="flex h-1.5 w-full" aria-hidden="true">
    {["#4285F4", "#EA4335", "#F9AB00", "#34A853"].map((c) => (
      <span key={c} className="flex-1" style={{ background: c }} />
    ))}
  </span>
);

type TicketProps = { title: string; when: string; venue: string; seat: string; holder: string; qr?: string; used?: boolean };

/** The entry code stays on the main part, so tearing the stub never loses it. */
export function EventTicket({ title, when, venue, seat, holder, qr, used = false }: TicketProps) {
  const narrow = useSyncExternalStore(watchWidth, () => window.matchMedia(NARROW).matches, () => false);
  const [torn, setTorn] = useState(used);
  const [copy, setCopy] = useState(0); // a new ticket each time it's taped back
  const facts = [
    ["When", when],
    ["Where", venue || "To be announced"],
    ["Name", holder],
    ["Seat", seat || "Any"],
  ];
  return (
    <div>
      <div className="flex justify-center py-2">
        <TearTicket
          key={`${narrow}-${copy}`}
          orientation={narrow ? "vertical" : "horizontal"}
          width={narrow ? 320 : 640}
          height={narrow ? 520 : 280}
          stubSize={narrow ? 110 : 160}
          rotate={0}
          tilt={false}
          parallax={0}
          radius={18}
          defaultTorn={torn}
          onTear={() => setTorn(true)}
          background="#faf7ee"
          color="#1f2533"
          stubBackground="#1a73e8"
          ariaLabel="Tear off the stub. Your entry code stays on the ticket."
          // The component fades a used ticket; this one has to stay readable.
          className="[&_[class*=opacity-55]]:opacity-100!"
          stub={
            <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] opacity-80">{seat ? "Seat" : "Admit"}</p>
              <p className="text-4xl font-bold">{seat || "ONE"}</p>
              <p className="mt-1 text-[11px] opacity-80">{narrow ? "Drag down to tear" : "Drag to tear →"}</p>
            </div>
          }
        >
          <div className="flex h-full flex-col text-left">
            <Stripes />
            <div className={`flex min-h-0 flex-1 gap-4 p-5 ${narrow ? "flex-col" : "items-center justify-between"}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1a73e8]">GDG on Campus</p>
                <p className="mt-1 line-clamp-2 text-2xl font-bold leading-tight">{title}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
                  {facts.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-[10px] uppercase tracking-wider text-[#1f2533]/55">{label}</dt>
                      <dd className="line-clamp-2 font-semibold leading-snug">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex shrink-0 justify-center">
                {qr && !used ? (
                  // eslint-disable-next-line @next/next/no-img-element -- generated on the server
                  <img src={qr} alt="Your entry QR code" width={170} height={170} className="rounded-xl bg-white" draggable={false} />
                ) : (
                  <span className="flex size-[140px] -rotate-12 items-center justify-center rounded-full border-4 border-double border-[#188038] text-center text-sm font-bold uppercase leading-tight text-[#188038]">
                    Checked
                    <br />
                    in ✓
                  </span>
                )}
              </div>
            </div>
          </div>
        </TearTicket>
      </div>
      <p className="flex min-h-10 flex-wrap items-center justify-center gap-3 text-sm text-ink/60">
        {torn ? (
          <>
            Stub torn off.
            <button
              type="button"
              className={pill}
              onClick={() => {
                setTorn(false);
                setCopy((n) => n + 1);
              }}
            >
              Tape it back
            </button>
          </>
        ) : (
          "Drag the stub to tear it off. Your entry code stays on the ticket."
        )}
      </p>
    </div>
  );
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    if (!src) return done(null);
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.crossOrigin = "anonymous"; // a photo without this would stop the badge being saved
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

type BadgeProps = { name: string; role: string; event: string; when: string; photo: string };

async function drawBadge({ name, role, event, when, photo }: BadgeProps) {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 1125;
  const c = canvas.getContext("2d")!;
  const { core, halftone, pastel } = PALETTES[toneFor(event)];
  const family = getComputedStyle(document.body).fontFamily;
  const art =
    mark(48, 56, 150) +
    shapes.card(48, 210, 704, 560, 40, "#ffffff") +
    shapes.pill(48, 800, 320, 88, core) +
    shapes.globe(110, 1010, 62) +
    shapes.dots(250, 975, 34, 3, halftone) +
    shapes.scallops(216, 1062, 39, 3);
  const [picture, decor] = await Promise.all([
    loadImage(sharpPhoto(photo, 800)),
    loadImage(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1125">${art}</svg>`)}`),
  ]);
  c.fillStyle = pastel;
  c.fillRect(0, 0, 800, 1125);
  if (decor) c.drawImage(decor, 0, 0);
  const text = (words: string, x: number, y: number, size: number, color: string, weight = 400, width = 640) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px ${family}`;
    c.fillText(words, x, y, width);
  };
  text("Google Developer Group", 220, 98, 38, INK);
  text(`On Campus · ${site.college}`, 220, 138, 24, INK, 400, 530);
  c.save();
  c.beginPath();
  c.arc(400, 400, 140, 0, Math.PI * 2);
  c.fillStyle = OFF_WHITE;
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke();
  c.clip();
  if (picture) {
    const side = Math.min(picture.width, picture.height);
    c.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 260, 260, 280, 280);
  } else {
    c.textAlign = "center";
    c.textBaseline = "middle";
    text(name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase(), 400, 404, 110, INK, 700);
  }
  c.restore();
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  text(name, 400, 636, 68, INK, 700);
  text(event, 400, 697, 36, INK);
  text(when, 400, 740, 28, "#5f6368");
  c.textBaseline = "middle";
  text(role, 208, 846, 38, "#ffffff", 700, 280);
  return canvas.toDataURL("image/png");
}

/** A badge on a lanyard that can be swung about, full screen. */
export function NameBadge(props: BadgeProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [face, setFace] = useState("");
  const [open, setOpen] = useState(false);
  const show = async () => {
    setOpen(true);
    dialog.current?.showModal();
    setFace(await drawBadge(props));
  };
  return (
    <>
      <button type="button" onClick={show} className={pill}>
        See your name badge
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label={`Name badge for ${props.name}, ${props.event}`}
        className="m-auto h-[92dvh] max-h-none w-[min(96vw,900px)] max-w-none overflow-hidden rounded-3xl bg-[#111318] p-0 text-white backdrop:bg-black/80"
      >
        {open && (
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1">{face && <Lanyard frontImage={face} backImage={face} size={0.7} strapColor="#1a73e8" />}</div>
            <div className="flex flex-wrap items-center justify-center gap-3 p-4 text-sm">
              <span className="text-white/60">Drag the badge to swing it.</span>
              {face && (
                <a href={face} download="name-badge.png" className="rounded-full bg-white px-5 py-2 font-medium text-black">
                  Download badge
                </a>
              )}
              <button type="button" onClick={() => dialog.current?.close()} className="rounded-full px-5 py-2 font-medium ring-1 ring-white/25">
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
