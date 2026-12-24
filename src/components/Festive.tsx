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

function Santa() {
  const deer = (x: number) => (
    <g transform={`translate(${x} 20)`} fill="#8a5a33">
      <ellipse cx="14" cy="14" rx="13" ry="7" />
      <circle cx="28" cy="6" r="5" />
      <path d="M27 2l-3-8m3 4l4-5M31 2l3-7" stroke="#8a5a33" strokeWidth="2" fill="none" />
      <path d="M6 19l-5 8M12 20l-1 9M19 20l4 8M24 18l7 7" stroke="#8a5a33" strokeWidth="2.5" fill="none" />
      <circle cx="33" cy="7" r="2" fill="#EA4335" />
    </g>
  );
  return (
    <svg className="festive-cross top-[12%]" width="230" height="60" viewBox="0 0 230 60">
      {/* sleigh, sack and rider */}
      <path d="M8 34h54q6 0 6-8h6q0 18-14 18H20Q8 44 8 34z" fill="#EA4335" />
      <path d="M6 50h60q10 0 12-8" stroke="#F9AB00" strokeWidth="3" fill="none" />
      <circle cx="20" cy="26" r="11" fill="#34A853" />
      <path d="M36 34q0-16 12-16t12 16z" fill="#c5221f" />
      <circle cx="48" cy="14" r="7" fill="#f2c9a5" />
      <path d="M41 16q7 14 14 0z" fill="#fff" />
      <path d="M40 10q8-14 18 1z" fill="#c5221f" />
      <circle cx="58" cy="11" r="3" fill="#fff" />
      <path d="M62 24L190 32" stroke="#8a5a33" strokeWidth="1.5" />
      {deer(100)}
      {deer(150)}
      {deer(192)}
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
