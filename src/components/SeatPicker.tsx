"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GOOGLE } from "@/lib/site";
import { useTheme, type Theme } from "@/lib/theme";

// ---- Layout -------------------------------------------------------------
const ROWS = 10;
const PER_ROW = 20;
const MAX_SEATS = 4;
const ROW_LABELS = "ABCDEFGHIJ";

export type Seat = { id: string; row: number; col: number; pos: THREE.Vector3; rotY: number; booked: boolean };

const SEAT_GAP = 0.85; // distance between seat centres along a row

// Rows curve around the stage and step up like an auditorium.
function buildSeats(): Seat[] {
  const seats: Seat[] = [];
  for (let r = 0; r < ROWS; r++) {
    const radius = 8 + r * 1.15;
    const step = SEAT_GAP / radius; // same spacing on every row, so back rows are wider
    const spread = step * (PER_ROW - 1);
    for (let c = 0; c < PER_ROW; c++) {
      const a = -spread / 2 + step * c;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius - 6;
      const y = r * 0.35;
      // Fake "already booked" seats until the real database is connected.
      const booked = ((r * 31 + c * 17) % 7 === 0) || (r < 2 && c > 6 && c < 13);
      seats.push({ id: `${ROW_LABELS[r]}${c + 1}`, row: r, col: c, pos: new THREE.Vector3(x, y, z), rotY: a, booked });
    }
  }
  return seats;
}

// One theatre chair (cushion, tilted backrest, armrests, base) merged into a
// single geometry so all 200 seats still render in one draw call.
let chairGeometry: THREE.BufferGeometry | null = null;
function getChair() {
  if (chairGeometry) return chairGeometry;
  const part = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, tilt = 0) => {
    const g = new RoundedBoxGeometry(w, h, d, 3, r);
    if (tilt) g.rotateX(tilt);
    g.translate(x, y, z);
    return g;
  };
  chairGeometry = mergeGeometries([
    part(0.64, 0.14, 0.56, 0.06, 0, 0.06, -0.02), // cushion
    part(0.64, 0.66, 0.12, 0.06, 0, 0.42, 0.3, 0.14), // backrest, leaning back
    part(0.08, 0.3, 0.56, 0.035, -0.36, 0.12, 0), // left armrest
    part(0.08, 0.3, 0.56, 0.035, 0.36, 0.12, 0), // right armrest
    part(0.46, 0.22, 0.36, 0.03, 0, -0.14, 0.04), // base
  ])!;
  return chairGeometry;
}

export const priceFor = (row: number) => (row < 3 ? 499 : row < 7 ? 299 : 199);

const COLORS = {
  free: new THREE.Color("#c9ced8"),
  booked: new THREE.Color("#4a4d55"),
  selected: new THREE.Color(GOOGLE.blue),
  hover: new THREE.Color(GOOGLE.yellow),
};

// Hall colours per theme. The background and fog use the page colour (--paper) instead.
const HALL = {
  light: { floor: "#e7e5df", stage: "#1d1d1f", ambient: 0.7 },
  dark: { floor: "#1f1f23", stage: "#2b2b30", ambient: 0.5 },
} satisfies Record<Theme, { floor: string; stage: string; ambient: number }>;

// Read from CSS so the 3D background always matches the page around it.
const pageColour = () => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();

// ---- 3D ---------------------------------------------------------------
function Seats({
  seats,
  selected,
  onPick,
}: {
  seats: Seat[];
  selected: string[];
  onPick: (s: Seat) => void;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const [hover, setHover] = useState<number | null>(null);

  // Place every seat once.
  useEffect(() => {
    const m = new THREE.Object3D();
    seats.forEach((s, i) => {
      m.position.copy(s.pos);
      m.rotation.set(0, s.rotY, 0);
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [seats]);

  // Recolour when selection or hover changes.
  useEffect(() => {
    seats.forEach((s, i) => {
      const c = s.booked
        ? COLORS.booked
        : selected.includes(s.id)
          ? COLORS.selected
          : hover === i
            ? COLORS.hover
            : COLORS.free;
      ref.current!.setColorAt(i, c);
    });
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [seats, selected, hover]);

  const id = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.instanceId ?? null;

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, seats.length]}
      onPointerMove={(e) => {
        e.stopPropagation();
        const i = id(e);
        setHover(i !== null && !seats[i].booked ? i : null);
        document.body.style.cursor = i !== null && !seats[i].booked ? "pointer" : "not-allowed";
      }}
      onPointerOut={() => {
        setHover(null);
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        e.stopPropagation();
        const i = id(e);
        if (i !== null && !seats[i].booked) onPick(seats[i]);
      }}
    >
      <primitive object={getChair()} attach="geometry" />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}

function Hall({ theme }: { theme: Theme }) {
  const c = HALL[theme];
  return (
    <group>
      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 2]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={c.floor} />
      </mesh>
      {/* stage */}
      <mesh position={[0, 0.2, -1]}>
        <boxGeometry args={[12, 1, 4]} />
        <meshStandardMaterial color={c.stage} />
      </mesh>
      {/* screen with Google colour strips */}
      <mesh position={[0, 3.6, -3]}>
        <planeGeometry args={[11, 5]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} />
      </mesh>
      {[GOOGLE.blue, GOOGLE.red, GOOGLE.yellow, GOOGLE.green].map((c, i) => (
        <mesh key={c} position={[-4.125 + i * 2.75, 1.25, -2.99]}>
          <planeGeometry args={[2.75, 0.18]} />
          <meshBasicMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
}

const OVERVIEW: [number, number, number, number, number, number] = [0, 15, 23, 0, 0, 3];

function Scene({
  seats,
  selected,
  focus,
  onPick,
}: {
  seats: Seat[];
  selected: string[];
  focus: Seat | null;
  onPick: (s: Seat) => void;
}) {
  const controls = useRef<CameraControls>(null);
  const theme = useTheme();
  const hall = HALL[theme];
  const bg = pageColour(); // re-read on each render; useTheme() re-renders on theme change

  // Fly to the "view from your seat" or back to the overview.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (focus) {
      const eye = focus.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
      c.setLookAt(eye.x, eye.y, eye.z, 0, 2.5, -2, true);
    } else {
      c.setLookAt(...OVERVIEW, true);
    }
  }, [focus]);

  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 30, 60]} />
      <ambientLight intensity={hall.ambient} />
      <directionalLight position={[6, 12, 8]} intensity={1.4} />
      <Hall theme={theme} />
      <Seats seats={seats} selected={selected} onPick={onPick} />
      <CameraControls
        ref={controls}
        minDistance={3}
        maxDistance={35}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.1}
        smoothTime={0.6}
      />
    </>
  );
}

// ---- Page UI ------------------------------------------------------------
export default function SeatPicker() {
  const seats = useMemo(() => buildSeats(), []);
  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState<Seat | null>(null);
  const [msg, setMsg] = useState("");

  const pick = (s: Seat) => {
    setMsg("");
    if (selected.includes(s.id)) {
      setSelected(selected.filter((x) => x !== s.id));
      if (focus?.id === s.id) setFocus(null);
      return;
    }
    if (selected.length >= MAX_SEATS) {
      setMsg(`You can book up to ${MAX_SEATS} seats.`);
      return;
    }
    setSelected([...selected, s.id]);
    setFocus(s);
  };

  const chosen = seats.filter((s) => selected.includes(s.id));
  const total = chosen.reduce((sum, s) => sum + priceFor(s.row), 0);

  return (
    <div className="relative h-svh w-full">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 14, 22], fov: 45 }}>
        <Scene seats={seats} selected={selected} focus={focus} onPick={pick} />
      </Canvas>

      {/* Legend */}
      <div className="pointer-events-none absolute left-4 top-20 flex flex-wrap gap-3 text-xs text-ink/70">
        {[
          ["Available", "#c9ced8"],
          ["Booked", "#4a4d55"],
          ["Your seat", GOOGLE.blue],
        ].map(([l, c]) => (
          <span key={l} className="flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1 backdrop-blur">
            <i className="size-2.5 rounded-sm" style={{ background: c }} /> {l}
          </span>
        ))}
      </div>

      {focus && (
        <button onClick={() => setFocus(null)} className="btn-glass absolute right-4 top-20">
          ← Back to overview
        </button>
      )}

      {/* Summary panel */}
      <aside className="absolute inset-x-3 bottom-3 rounded-3xl bg-surface/80 p-5 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-80">
        <h2 className="text-lg font-semibold">Your seats</h2>
        {chosen.length === 0 ? (
          <p className="mt-1 text-sm text-ink/60">Tap a grey seat. Front rows (A–C) ₹499, middle ₹299, back ₹199.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {chosen.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setFocus(s)}
                  className="rounded-full bg-g-blue px-3 py-1 text-sm font-medium text-white"
                  title="View from this seat"
                >
                  {s.id} · ₹{priceFor(s.row)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {msg && <p className="mt-2 text-sm text-g-red">{msg}</p>}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-2xl font-bold">₹{total}</span>
          <button
            disabled={!chosen.length}
            onClick={() => setMsg("Payment and seat holding come next (Firebase + Razorpay).")}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface disabled:opacity-30"
          >
            Continue →
          </button>
        </div>
      </aside>
    </div>
  );
}
