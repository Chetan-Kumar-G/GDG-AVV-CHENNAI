"use client";

// Someone's ticket (with a stub they can tear off) and their name badge.
import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore } from "react";
import TearTicket from "./bits/TearTicket";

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
  const picture = await loadImage(photo);
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, 800, 1125);
  c.fillStyle = "#1a73e8";
  c.fillRect(0, 0, 800, 330);
  c.textAlign = "center";
  const line = (text: string, y: number, size: number, color: string, weight = 400) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px system-ui, sans-serif`;
    c.fillText(text, 400, y, 700);
  };
  line("GDG on Campus", 190, 56, "#ffffff", 700);
  c.save();
  c.beginPath();
  c.arc(400, 380, 150, 0, Math.PI * 2);
  c.fillStyle = "#ffffff";
  c.fill();
  c.beginPath();
  c.arc(400, 380, 138, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = "#e8f0fe";
  c.fillRect(262, 242, 276, 276);
  if (picture) {
    const side = Math.min(picture.width, picture.height);
    c.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 262, 242, 276, 276);
  } else {
    c.textBaseline = "middle";
    line(name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase(), 384, 110, "#1a73e8", 700);
  }
  c.restore();
  c.textBaseline = "alphabetic";
  line(name, 650, 80, "#111111", 700);
  line(role, 715, 40, "#5f6368");
  c.fillStyle = "#e0e0e0";
  c.fillRect(120, 780, 560, 3);
  line(event, 870, 48, "#111111", 600);
  line(when, 935, 34, "#5f6368");
  ["#4285F4", "#EA4335", "#F9AB00", "#34A853"].forEach((color, i) => {
    c.fillStyle = color;
    c.fillRect(i * 200, 1075, 200, 50);
  });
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
