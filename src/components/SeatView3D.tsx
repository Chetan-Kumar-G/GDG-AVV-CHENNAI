"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, ThreeEvent } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GOOGLE } from "@/lib/site";
import { useTheme, type Theme } from "@/lib/theme";
import { seatLabel, seatPosition, type SeatPlan } from "@/lib/venues";

type Spot = { id: string; x: number; y: number; z: number; turn: number };

// One theatre chair merged into a single geometry, so hundreds of seats draw in one call.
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
    part(0.64, 0.66, 0.12, 0.06, 0, 0.42, 0.3, 0.14), // backrest
    part(0.08, 0.3, 0.56, 0.035, -0.36, 0.12, 0),
    part(0.08, 0.3, 0.56, 0.035, 0.36, 0.12, 0),
    part(0.46, 0.22, 0.36, 0.03, 0, -0.14, 0.04),
  ])!;
  return chairGeometry;
}

const COLORS = { free: new THREE.Color("#c9ced8"), taken: new THREE.Color("#4a4d55"), mine: new THREE.Color(GOOGLE.blue) };
const HALL = {
  light: { floor: "#e7e5df", stage: "#1d1d1f", ambient: 0.7 },
  dark: { floor: "#1f1f23", stage: "#2b2b30", ambient: 0.5 },
} satisfies Record<Theme, { floor: string; stage: string; ambient: number }>;
// Read from CSS so the 3D background always matches the page around it.
const pageColour = () => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();

function Seats({ spots, taken, selected, onPick }: { spots: Spot[]; taken: string[]; selected: string; onPick: (id: string) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Object3D();
    spots.forEach((s, i) => {
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(0, s.turn, 0);
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
      ref.current!.setColorAt(i, s.id === selected ? COLORS.mine : taken.includes(s.id) ? COLORS.taken : COLORS.free);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [spots, taken, selected]);

  return (
    <instancedMesh
      key={spots.length}
      ref={ref}
      args={[undefined, undefined, spots.length]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        const s = spots[e.instanceId ?? -1];
        if (s && !taken.includes(s.id)) onPick(s.id);
      }}
    >
      <primitive object={getChair()} attach="geometry" />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}

/** What everyone is looking at: a stage and screen, or a board on the wall. */
function Front({ kind, width, z, theme }: { kind: string; width: number; z: number; theme: Theme }) {
  const stage = kind === "Stage";
  return (
    <group position={[0, 0, z]}>
      {stage && (
        <mesh position={[0, 0.2, 2]}>
          <boxGeometry args={[width + 1, 1, 4]} />
          <meshStandardMaterial color={HALL[theme].stage} />
        </mesh>
      )}
      <mesh position={[0, stage ? 3.6 : 2, 0]}>
        <planeGeometry args={[width, stage ? width * 0.45 : width * 0.4]} />
        <meshStandardMaterial color={kind === "Board" ? "#1f4d3a" : "#ffffff"} emissive={kind === "Board" ? "#000000" : "#ffffff"} emissiveIntensity={0.35} />
      </mesh>
      {[GOOGLE.blue, GOOGLE.red, GOOGLE.yellow, GOOGLE.green].map((c, i) => (
        <mesh key={c} position={[(width / 4) * (i - 1.5), stage ? 1.2 : 0.6, 0.01]}>
          <planeGeometry args={[width / 4, 0.14]} />
          <meshBasicMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({ plan, taken, selected, onPick }: { plan: SeatPlan; taken: string[]; selected: string; onPick: (id: string) => void }) {
  const controls = useRef<CameraControls>(null);
  const theme = useTheme();
  const spots = useMemo(
    () => Array.from({ length: plan.rows * plan.perRow }, (_, i) => {
      const [row, col] = [Math.floor(i / plan.perRow), i % plan.perRow];
      return { id: seatLabel(row, col), ...seatPosition(plan, row, col) };
    }),
    [plan]
  );
  const curved = plan.layout === "curved";
  const front = curved ? -3 : 0;
  const width = Math.min(14, Math.max(5, plan.perRow * 0.55));
  const depth = Math.max(...spots.map((s) => s.z));
  const bg = pageColour();

  // Sit in the chosen seat looking at the front, or step back to see the whole room.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const seat = spots.find((s) => s.id === selected);
    // The wheel scrolls the page, not the camera.
    c.mouseButtons.wheel = CameraControlsImpl.ACTION.NONE;
    if (seat) {
      // Aim a step ahead of the eyes, so dragging turns the head instead of moving the seat.
      const eye = new THREE.Vector3(seat.x, seat.y + 1.1, seat.z);
      const ahead = new THREE.Vector3(0, plan.front === "Stage" ? 2.6 : 1.6, front).sub(eye).normalize().add(eye);
      c.setLookAt(eye.x, eye.y, eye.z, ahead.x, ahead.y, ahead.z, true);
    } else c.setLookAt(0, 6 + plan.rows * 0.8, depth + 7 + plan.perRow * 0.15, 0, 0, depth / 2, true);
  }, [selected, spots, front, depth, plan.rows, plan.perRow, plan.front]);

  return (
    <>
      <color attach="background" args={[bg]} />
      <ambientLight intensity={HALL[theme].ambient} />
      <directionalLight position={[6, 12, 8]} intensity={1.4} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, depth / 2]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={HALL[theme].floor} />
      </mesh>
      <Front kind={plan.front} width={width} z={front} theme={theme} />
      <Seats spots={spots} taken={taken} selected={selected} onPick={onPick} />
      <CameraControls ref={controls} minDistance={1} maxDistance={60} maxPolarAngle={Math.PI * 0.62} smoothTime={0.6} />
    </>
  );
}

export default function SeatView3D(props: { plan: SeatPlan; taken: string[]; selected: string; onPick: (id: string) => void }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 14, 22], fov: 50 }}>
      <Scene {...props} />
    </Canvas>
  );
}
