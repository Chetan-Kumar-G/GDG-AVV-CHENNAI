"use client";

import { useSyncExternalStore } from "react";
import { SEASONS, seasonFor, type Season } from "@/lib/season";

const KEY = "festive-effects";
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

// ?season=onam (or pongal, christmas) previews a theme on any day.
function currentSeason(): Season | "" {
  const asked = new URLSearchParams(location.search).get("season");
  return SEASONS.find((s) => s === asked) ?? seasonFor(new Date()) ?? "";
}

// A saved choice wins; otherwise on, unless the device asks for less motion.
function isOn() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === "on";
  } catch {
    // Private mode: fall through to the default.
  }
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let memory: boolean | null = null; // the choice still works where it can't be saved
function setOn(on: boolean) {
  memory = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((f) => f());
}

const PIECES = 36;
// Fixed scatter, so there is nothing random to differ between renders.
const scatter = (i: number, n: number, mod: number) => (i * n) % mod;

function Falling({ colours, round }: { colours: string[]; round: string }) {
  return Array.from({ length: PIECES }, (_, i) => (
    <span
      key={i}
      className="festive-fall"
      style={{
        left: `${scatter(i, 37, 100)}%`,
        width: 6 + scatter(i, 7, 7),
        height: 6 + scatter(i, 7, 7),
        background: colours[i % colours.length],
        borderRadius: round,
        animationDuration: `${9 + scatter(i, 13, 11)}s`,
        animationDelay: `-${scatter(i, 29, 20)}s`,
      }}
    />
  ));
}

// Our own cartoon Santa and reindeer, facing the way they fly.
function Reindeer({ x, y, delay }: { x: number; y: number; delay: string }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round" strokeLinejoin="round">
      {/* far legs, then body, then near legs, so they look like they gallop */}
      <g className="festive-gallop" style={{ animationDelay: delay }} stroke="#9c6744" strokeWidth="6" fill="none">
        <path d="M28 46L12 60 -2 62" />
        <path d="M72 46l18 8 6 14" />
      </g>
      <path d="M14 34q-8-12 2-12l8 8z" fill="#b97e55" />
      <path d="M18 36q4-14 30-10 20 2 30-8l10-18 14 6-10 24q-6 18-26 20H38Q18 50 18 36z" fill="#c98e63" />
      <g className="festive-gallop" style={{ animationDelay: delay }} stroke="#b97e55" strokeWidth="7" fill="none">
        <path d="M36 46L24 66 10 72" />
        <path d="M66 46l22 14 14-2" />
      </g>
      <g stroke="#5b3a24">
        <g strokeWidth="6" fill="none">
          <path d="M10 72l-4 1M102 58l5-1" />
        </g>
        {/* antlers */}
        <path d="M90-6q-10-12-6-24M86-18l-10-4M84-26l8-8M98-6q2-16 14-22M103-19l12 1M108-25l-1-10" strokeWidth="3.5" fill="none" />
      </g>
      <path d="M88-2l-10-8 14 2z" fill="#b97e55" />
      <path d="M86 4q2-14 18-12 12 2 22 12 2 9-10 9l-18-1q-12 0-12-8z" fill="#c98e63" />
      <circle cx="104" cy="1" r="2.6" fill="#2b1a10" />
      <circle cx="126" cy="7" r="4.5" fill="#d93025" />
      {/* collar and bell */}
      <path d="M80 14q10 10 22 6" stroke="#b3261e" strokeWidth="6" fill="none" />
      <circle cx="94" cy="24" r="4.5" fill="#F9AB00" />
    </g>
  );
}

function Santa() {
  return (
    <svg className="festive-cross top-[10%] h-auto w-72 sm:w-[26rem]" viewBox="0 0 440 170">
      {/* reins run behind the sleigh and the deer */}
      <path d="M108 84Q190 116 260 78M108 84Q240 112 380 70" stroke="#8a5a33" strokeWidth="2.5" fill="none" />
      <Reindeer x={300} y={50} delay="-0.3s" />
      <Reindeer x={185} y={68} delay="0s" />

      {/* sack of presents */}
      <path d="M20 98q-16-34 14-48l12 6 12-8q24 18 8 50z" fill="#2e7d32" />
      <path d="M34 52l12 6 10-7" stroke="#F9AB00" strokeWidth="4" fill="none" />

      {/* Santa: coat, waving arm, face, beard and hat */}
      <path d="M52 108q-2-46 30-48t34 48z" fill="#c5221f" />
      <path d="M62 74q-20-6-24-30l14-5q4 18 20 22z" fill="#c5221f" />
      <path d="M36 46l18-7" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <path d="M38 40q-10-6-6-14l6 6 1-12q5-4 6 2l1 9 5-4q6 2 0 9l-4 6z" fill="#2e7d32" />
      <circle cx="90" cy="48" r="15" fill="#f4c7a1" />
      <path d="M72 48q-4 26 14 34 26 6 26-30-6 10-16 8-10 8-24-12z" fill="#fff" />
      <path d="M86 56q8-6 12 1 8-5 12 0-4 8-12 3-7 6-12-4z" fill="#f1f3f4" />
      <circle cx="101" cy="51" r="4" fill="#eea183" />
      <path d="M93 43q3-3 6 0M105 43q2-2 4 0" stroke="#3b2415" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M74 36q4-28 30-24-20 0-30 4-14 4-22 16 6-20 22-24 28-8 32 28z" fill="#c5221f" />
      <path d="M73 37q16-10 34-2" stroke="#fff" strokeWidth="8" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="34" r="7" fill="#fff" />
      <path d="M100 78q14-2 20 6" stroke="#c5221f" strokeWidth="12" fill="none" strokeLinecap="round" />
      <circle cx="122" cy="85" r="7" fill="#2e7d32" />

      {/* sleigh: curled body, white trim and gold runners */}
      <path d="M6 84q18 14 46 8 30-6 62 4 16 4 22-14 6-18 20-8 6 8-4 10 2 38-40 44H46Q8 124 6 84z" fill="#a52714" />
      <path d="M6 84q18 14 46 8 30-6 62 4 16 4 22-14" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M36 108q26 14 60 2" stroke="#F9AB00" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M44 126l-6 18M108 126l8 18M10 136q4 14 26 10h100q22-2 20-18-2-10-12-6" stroke="#F9AB00" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function PongalPot() {
  return (
    <>
      {/* a kite drifting by */}
      <svg className="festive-cross top-[14%]" width="70" height="110" viewBox="0 0 70 110">
        <path d="M35 2L64 36 35 74 6 36z" fill="#EA4335" />
        <path d="M35 2v72M6 36h58" stroke="#fff" strokeWidth="1.5" />
        <path d="M35 74q-12 12 0 18t-4 18" stroke="#F9AB00" strokeWidth="2" fill="none" />
      </svg>
      <svg className="absolute bottom-2 right-3 w-28 sm:w-40" viewBox="0 0 160 170">
        {/* sugarcane */}
        {[14, 146].map((x) => (
          <g key={x} stroke="#6b8e23" strokeWidth="7" fill="none">
            <path d={`M${x} 168V30`} />
            <path d={`M${x} 40q-14-8-14-30M${x} 34q12-10 12-30`} strokeWidth="3" />
            <path d={`M${x - 4} 70h8M${x - 4} 105h8M${x - 4} 140h8`} stroke="#3d5214" strokeWidth="2" />
          </g>
        ))}
        {/* steam */}
        {[62, 80, 98].map((x, i) => (
          <path key={x} className="festive-steam" style={{ animationDelay: `${i * 0.7}s` }} d={`M${x} 52q-8-10 0-20t0-20`} stroke="#9aa0a6" strokeWidth="3" fill="none" strokeLinecap="round" />
        ))}
        {/* pot, boiling over */}
        <path d="M48 82q-24 20-12 48 10 22 44 22t44-22q12-28-12-48z" fill="#b5562b" />
        <rect x="46" y="70" width="68" height="14" rx="6" fill="#8f3f1d" />
        <path d="M50 72q6-18 18-9 6-14 20-6 16-10 22 15l-4 18q-6 8-8-6-8 16-13 0-7 12-11-2-9 14-12-4-6 6-12-6z" fill="#fff8e7" />
        <path d="M38 112h84" stroke="#F9AB00" strokeWidth="5" />
        <path d="M44 124l8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8" stroke="#fff" strokeWidth="2" fill="none" />
        {/* fire stones */}
        <path d="M50 166l8-14h14l6 14zM84 166l6-14h14l8 14z" fill="#6d6d6d" />
        <path className="festive-flame" d="M66 160q4-14 12-6 6-12 12 2l-6 10H70z" fill="#F9AB00" />
      </svg>
    </>
  );
}

// Rounded, so the server and the browser can't disagree in the last digit.
const at = (angle: number, r: number) => [Number((100 + Math.cos(angle) * r).toFixed(1)), Number((100 + Math.sin(angle) * r).toFixed(1))];
const around = (n: number, turn = 0) => Array.from({ length: n }, (_, i) => (i / n + turn) * Math.PI * 2);
const star = (points: number, outer: number, inner: number) => around(points * 2).map((a, i) => at(a, i % 2 ? inner : outer).join(",")).join(" ");

function Pookalam() {
  // Little petals scattered over a band of colour.
  const petals = (r: number, n: number, size: number, fill: string, turn = 0) =>
    around(n, turn).map((a, i) => {
      const [cx, cy] = at(a, r + ((i * 7) % 5) - 2);
      return <circle key={`${r}-${fill}-${i}`} cx={cx} cy={cy} r={size} fill={fill} />;
    });
  const blooms = (r: number, n: number, size: number, fill: string, turn = 0) =>
    around(n, turn).map((a) => {
      const [cx, cy] = at(a, r);
      return <circle key={`${r}-${a}`} cx={cx} cy={cy} r={size} fill={fill} />;
    });
  return (
    <svg className="festive-spin absolute -bottom-10 -right-10 w-44 sm:w-64" viewBox="0 0 200 200">
      {blooms(93, 8, 7, "#f9c80e", 0.06)}
      <circle cx="100" cy="100" r="88" fill="#f4efc9" />
      {petals(84, 90, 3, "#fffdf0")}
      <circle cx="100" cy="100" r="79" fill="#e8590c" />
      {petals(73, 60, 3, "#f76707", 0.008)}
      <polygon points={star(8, 76, 52)} fill="#fcc419" />
      <circle cx="100" cy="100" r="47" fill="#f4efc9" />
      {petals(44, 50, 2.6, "#fffdf0")}
      <circle cx="100" cy="100" r="40" fill="#d9480f" />
      <polygon points={star(8, 40, 15)} fill="#fcc419" />
      {blooms(29, 8, 6, "#8e44ad", 1 / 16)}
      {blooms(65, 8, 4.5, "#8e44ad", 1 / 16)}
      <circle cx="100" cy="100" r="10" fill="#8e44ad" />
      {petals(5, 8, 2, "#b86bd6")}
    </svg>
  );
}

// A Kathakali dancer in the green (pacha) make-up.
// A small flower of four petals, as worked into the headdress.
const flower = (x: number, y: number, r: number) => (
  <g key={`${x}-${y}`} fill="#fcc419">
    {[[0, -r], [r, 0], [0, r], [-r, 0]].map(([dx, dy]) => (
      <circle key={`${dx},${dy}`} cx={x + dx} cy={y + dy} r={r * 0.75} />
    ))}
    <circle cx={x} cy={y} r={r * 0.6} fill="#c92a2a" />
  </g>
);

function Kathakali() {
  // Flowers round the upper part of the headdress.
  const halo = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI * (0.9 + i * 0.12);
    return flower(Number((100 + Math.cos(a) * 55).toFixed(1)), Number((82 + Math.sin(a) * 55).toFixed(1)), 3.6);
  });
  return (
    <svg className="festive-sway absolute bottom-14 left-2 hidden h-auto w-36 sm:block lg:w-44" viewBox="0 0 200 290">
      {/* round headdress */}
      <circle cx="100" cy="82" r="76" fill="#c2410c" />
      <circle cx="100" cy="82" r="72" fill="none" stroke="#fcc419" strokeWidth="6" strokeDasharray="5 3" />
      <circle cx="100" cy="82" r="65" fill="#0b7a63" />
      <circle cx="100" cy="82" r="65" fill="none" stroke="#fff3bf" strokeWidth="1.5" />
      <circle cx="100" cy="82" r="60" fill="#8f2d14" />
      {halo}
      <circle cx="100" cy="82" r="43" fill="#f59f00" />
      <circle cx="100" cy="82" r="39" fill="#7c2d12" />
      <circle cx="100" cy="82" r="33" fill="none" stroke="#8a9a5b" strokeWidth="5" strokeDasharray="1 9" strokeLinecap="round" />
      {/* black hair behind the face */}
      <path d="M52 130q-6 50 10 70h76q16-20 10-70z" fill="#1c1410" />

      {/* jacket, beaded front and necklaces */}
      <path d="M22 290q-4-88 78-104 82 16 78 104z" fill="#d9480f" />
      <path d="M76 190h48l-8 100H84z" fill="#f59f00" />
      <path d="M80 206h40M81 214h38M82 222h36M83 230h34M84 238h32" stroke="#ffe066" strokeWidth="3" strokeDasharray="0.1 5" strokeLinecap="round" />
      <path d="M76 190q24 20 48 0M74 196q26 24 52 0" stroke="#e9ecef" strokeWidth="3.5" strokeDasharray="0.1 5" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="226" r="7" fill="#c92a2a" />
      {/* white scarves, drawn as strands */}
      {[62, 138].map((x) => (
        <g key={x} fill="none" stroke="#fff" strokeLinecap="round">
          <path d={`M${x} 192q${x < 100 ? -12 : 12} 44 ${x < 100 ? -4 : 4} 98`} strokeWidth="17" />
          <path d={`M${x - 4} 196q${x < 100 ? -10 : 10} 44 ${x < 100 ? -4 : 4} 92M${x + 4} 196q${x < 100 ? -10 : 10} 44 ${x < 100 ? -4 : 4} 92`} stroke="#ced4da" strokeWidth="1" />
        </g>
      ))}
      {/* gilded shoulder pieces */}
      {[36, 164].map((x) => (
        <g key={x}>
          <path d={`M${x - 20} 226v-14q0-20 20-20t20 20v14z`} fill="#f59f00" />
          <path d={`M${x - 14} 224v-12q0-14 14-14t14 14v12`} fill="none" stroke="#a52714" strokeWidth="3" />
          {flower(x, 209, 3.4)}
          <path d={`M${x - 22} 229h44`} stroke="#fcc419" strokeWidth="6" />
          <path d={`M${x - 20} 235h40`} stroke="#fcc419" strokeWidth="5" strokeDasharray="0.1 6" strokeLinecap="round" />
        </g>
      ))}

      {/* tiered crown */}
      <path d="M62 100l5-26h66l5 26z" fill="#fcc419" />
      <path d="M68 74l5-20h54l5 20z" fill="#f59f00" />
      <path d="M75 54l4-18h42l4 18z" fill="#fcc419" />
      <path d="M82 36l3-12h30l3 12z" fill="#f59f00" />
      <path d="M90 24q0-10 5-14l5-10 5 10q5 4 5 14z" fill="#fcc419" />
      <path d="M64 98h72M70 72h60M77 52h46M84 34h32" stroke="#0b7a63" strokeWidth="4" />
      <path d="M65 92h70M71 67h58M78 47h44M86 29h28" stroke="#fff" strokeWidth="1.5" />
      {[75, 87.5, 100, 112.5, 125].map((x) => flower(x, 83, 2.8))}
      {[82, 94, 106, 118].map((x) => flower(x, 62, 2.4))}
      {[62, 138].map((x) => (
        <g key={x}>
          <circle cx={x} cy="106" r="11" fill="#fcc419" />
          <circle cx={x} cy="106" r="6" fill="none" stroke="#d9480f" strokeWidth="2" />
        </g>
      ))}
      {/* forehead band */}
      <path d="M64 124q4-22 36-22t36 22" fill="none" stroke="#c2410c" strokeWidth="11" />
      <path d="M62 119q6-22 38-22t38 22" fill="none" stroke="#e9ecef" strokeWidth="3" strokeDasharray="0.1 4.5" strokeLinecap="round" />
      {/* ear discs */}
      {[50, 150].map((x) => (
        <g key={x}>
          <circle cx={x} cy="134" r="14" fill="#fcc419" />
          <circle cx={x} cy="134" r="10" fill="#fff3bf" />
          <circle cx={x} cy="134" r="7" fill="none" stroke="#0b7a63" strokeWidth="4" strokeDasharray="3 2.5" />
          <circle cx={x} cy="134" r="3" fill="#a52714" />
        </g>
      ))}

      {/* the white chutti framing the face, in layers */}
      <path d="M52 144q-10 8-6 24 10 36 54 36t54-36q4-16-6-24-4 16-16 24H68q-12-8-16-24z" fill="#fff" />
      <path d="M53 164q14 30 47 30t47-30M59 164q14 22 41 22t41-22" fill="none" stroke="#ced4da" strokeWidth="1.3" />
      {/* face */}
      <path d="M68 126q2-20 32-20t32 20q2 30-8 44-10 13-24 13t-24-13q-10-14-8-44z" fill="#2fb344" />
      {/* forehead paint */}
      <path d="M71 118q14-12 29-11 15-1 29 11l-7 9-13-6-9 10-9-10-13 6z" fill="#fcc419" />
      <path d="M90 110l10 17 10-17q-10 4-20 0z" fill="#e8590c" />
      <circle cx="100" cy="133" r="2.5" fill="#c92a2a" />
      {/* long painted brows and eyes */}
      <path d="M68 134q14-14 28-2M104 132q14-12 28 2" stroke="#111" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M66 146q14-14 30-1-14 9-30 1zM104 145q16-13 30 1-16 8-30-1z" fill="#111" />
      <path d="M73 145q9-6 18 0-9 5-18 0zM109 145q9-6 18 0-9 5-18 0z" fill="#fff" />
      <circle cx="83" cy="145" r="2.6" fill="#3b1d0a" />
      <circle cx="117" cy="145" r="2.6" fill="#3b1d0a" />
      <path d="M67 145l-6-4M133 145l6-4" stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
      {/* nose and mouth */}
      <path d="M99 138q-2 14-5 19 6 4 12 0" stroke="#1b7a2f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M83 167q9-7 17-2 8-5 17 2-8 10-17 10t-17-10z" fill="#e03131" />
      <path d="M84 168q16 5 32 0" stroke="#8f1d1d" strokeWidth="1.5" fill="none" />
      <circle cx="79" cy="167" r="4.5" fill="#e03131" />
      <circle cx="121" cy="167" r="4.5" fill="#e03131" />

      {/* tassels, folded hands and silver bangles */}
      {["#1971c2", "#c92a2a", "#2f9e44", "#fcc419", "#1971c2", "#c92a2a", "#2f9e44"].map((c, i) => (
        <circle key={i} cx={76 + i * 8} cy={249 + (i % 2) * 3} r="5.5" fill={c} />
      ))}
      <path d="M58 272q14-18 34-16l24 2q8 4 0 8l-18 1 22 3q6 5-3 7l-26-2q-14 8-28 8z" fill="#a9652f" />
      <path d="M142 272q-14-18-34-16l-14 6 16 14q14 8 28 8z" fill="#8d5524" />
      {[40, 160].map((x) => (
        <g key={x}>
          <path d={`M${x < 100 ? x : x - 22} 262h22`} stroke="#d9480f" strokeWidth="4" />
          {[0, 1, 2, 3].map((n) => (
            <rect key={n} x={(x < 100 ? x + 2 : x - 22) + n * 5} y="263" width="4.2" height="24" rx="2" fill="#dee2e6" stroke="#868e96" strokeWidth="0.6" />
          ))}
        </g>
      ))}
    </svg>
  );
}

// A chundan vallam (snake boat) with its high flower-hung stern, rowers and parasols.
function SnakeBoat() {
  return (
    <svg className="festive-row absolute bottom-0 h-auto w-80 sm:w-[27rem]" viewBox="0 0 430 150">
      {/* parasols */}
      {[168, 252, 334].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 100V54`} stroke="#8a5a33" strokeWidth="2" />
          <path d={`M${x - 20} 58q20-30 40 0z`} fill={i === 1 ? "#f76707" : "#c92a2a"} />
          <path d={`M${x - 20} 59h40`} stroke="#fcc419" strokeWidth="4" strokeDasharray="3 2" />
          <circle cx={x} cy="40" r="2.5" fill="#fcc419" />
        </g>
      ))}
      {/* rowers */}
      {Array.from({ length: 16 }, (_, i) => {
        const x = 76 + i * 20;
        return (
          <g key={x}>
            <path d={`M${x} 112q-2-16 7-20`} stroke="#8d5524" strokeWidth="7" fill="none" strokeLinecap="round" />
            <circle cx={x + 8} cy="86" r="5" fill="#8d5524" />
            <path d={`M${x + 3} 84h10`} stroke="#fff" strokeWidth="3" />
            <path d={`M${x - 5} 112h11`} stroke="#fff" strokeWidth="8" />
          </g>
        );
      })}
      {/* hull: the stern sweeps high, the front runs low */}
      <path d="M22 8q10 62 40 90 16 14 50 14h280q22 0 36-6-12 26-52 28H90Q34 130 22 8z" fill="#1c1410" />
      <path d="M58 100q18 16 54 16h282q18 0 32-6" stroke="#fcc419" strokeWidth="2.5" fill="none" />
      {/* garland down the stern */}
      <path d="M20 8q-4 44 2 78" stroke="#c92a2a" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M20 8q-4 44 2 78" stroke="#fcc419" strokeWidth="9" fill="none" strokeDasharray="5 11" />
      <path d="M20 8q-4 44 2 78" stroke="#fff" strokeWidth="9" fill="none" strokeDasharray="3 13" strokeDashoffset="-8" />
      {/* oars */}
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} className="festive-oar" d={`M${88 + i * 20} 108l-16 34`} stroke="#8a5a33" strokeWidth="3" strokeLinecap="round" />
      ))}
      {/* splashes */}
      <path d="M50 146q14-8 28 0t28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0" stroke="#74c0fc" strokeWidth="3" fill="none" />
    </svg>
  );
}

function OnamScene() {
  return (
    <>
      <Pookalam />
      <Kathakali />
      <SnakeBoat />
    </>
  );
}

const THEMES: Record<Season, { label: string; icon: string; scene: React.ReactNode }> = {
  christmas: {
    label: "Christmas",
    icon: "❄️",
    scene: (
      <>
        <Falling colours={["#ffffff", "#dbe7ff"]} round="50%" />
        <Santa />
      </>
    ),
  },
  pongal: {
    label: "Pongal",
    icon: "🌾",
    scene: (
      <>
        <Falling colours={["#F9AB00", "#f57c00", "#ffd54f"]} round="50% 0" />
        <PongalPot />
      </>
    ),
  },
  onam: {
    label: "Onam",
    icon: "🌼",
    scene: (
      <>
        <Falling colours={["#F9AB00", "#EA4335", "#fff3e0", "#8e24aa", "#f06292"]} round="50% 0" />
        <OnamScene />
      </>
    ),
  },
};

/** Festival decorations on every page, with a button to turn them off. Nothing outside a festival. */
export default function Festive() {
  const season = useSyncExternalStore(subscribe, currentSeason, () => "" as const);
  const on = useSyncExternalStore(subscribe, () => memory ?? isOn(), () => false);
  if (!season) return null;
  const theme = THEMES[season];
  return (
    <div className="festive-root print:hidden">
      {on && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          {theme.scene}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOn(!on)}
        aria-pressed={on}
        className="fixed bottom-3 left-3 z-[60] rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium shadow-lg ring-1 ring-ink/15 backdrop-blur hover:bg-surface"
      >
        <span aria-hidden="true">{theme.icon}</span> {theme.label} effects: {on ? "On" : "Off"}
      </button>
    </div>
  );
}
