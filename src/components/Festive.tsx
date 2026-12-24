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

function OnamScene() {
  const ring = (r: number, n: number, size: number, fill: string) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      // Rounded, so the server and the browser can't disagree in the last digit.
      return <circle key={`${r}-${i}`} cx={(80 + Math.cos(a) * r).toFixed(1)} cy={(80 + Math.sin(a) * r).toFixed(1)} r={size} fill={fill} />;
    });
  return (
    <>
      {/* pookalam, turning slowly */}
      <svg className="festive-spin absolute -bottom-8 -right-8 w-36 sm:w-48" viewBox="0 0 160 160">
        {ring(68, 34, 7, "#34A853")}
        {ring(55, 28, 7, "#F9AB00")}
        {ring(42, 22, 7, "#fff3e0")}
        {ring(29, 16, 7, "#EA4335")}
        {ring(16, 10, 6, "#8e24aa")}
        <circle cx="80" cy="80" r="11" fill="#F9AB00" />
      </svg>
      {/* a snake boat with its rowers */}
      <svg className="festive-row absolute bottom-2" width="220" height="60" viewBox="0 0 220 60">
        <path d="M2 34q20 18 70 18h80q40 0 62-44 8-6 2 8-12 46-60 48H60Q18 60 2 34z" fill="#5d3a1a" />
        {[50, 74, 98, 122, 146].map((x) => (
          <g key={x}>
            <circle cx={x} cy="34" r="6" fill="#c68642" />
            <rect x={x - 6} y="40" width="12" height="10" fill="#fff8e7" />
            <path className="festive-oar" d={`M${x + 4} 42l-14 16`} stroke="#8a5a33" strokeWidth="3" />
          </g>
        ))}
        <path d="M170 40V14" stroke="#8a5a33" strokeWidth="2" />
        <path d="M170 6q-18 0-20 12h40q-2-12-20-12z" fill="#EA4335" />
      </svg>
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
    <div className="print:hidden">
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
