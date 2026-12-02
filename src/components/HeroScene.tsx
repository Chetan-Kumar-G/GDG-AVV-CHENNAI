"use client";

import { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { scrollState } from "@/lib/gsap";
import { GOOGLE } from "@/lib/site";

type V3 = [number, number, number];
type Item =
  | { kind: "pill"; pos: V3; rot: V3; scale: number; color: string }
  | { kind: "chevron"; pos: V3; rot: V3; scale: number; colors: [string, string]; flip?: boolean };

// Placed around the edges so the title in the middle stays readable.
const ITEMS: Item[] = [
  { kind: "chevron", pos: [-4.3, 1.5, -0.4], rot: [0.2, 0.5, 0.1], scale: 1, colors: [GOOGLE.red, GOOGLE.blue] },
  { kind: "chevron", pos: [4.4, -1.4, -0.2], rot: [-0.2, -0.5, 0], scale: 1, colors: [GOOGLE.green, GOOGLE.yellow], flip: true },
  { kind: "pill", pos: [-3.1, -2.1, 0.6], rot: [0.4, 0.2, 0.9], scale: 0.9, color: GOOGLE.red },
  { kind: "pill", pos: [3.1, 2.2, -1], rot: [0.2, 0.6, -0.8], scale: 1, color: GOOGLE.yellow },
  { kind: "pill", pos: [-5.4, -0.5, -2], rot: [0.9, 0.1, 0.3], scale: 1.1, color: GOOGLE.green },
  { kind: "pill", pos: [5.6, 0.9, -2.2], rot: [0.3, 0.4, 1.2], scale: 1.1, color: GOOGLE.blue },
  { kind: "pill", pos: [-1.3, 2.7, -1.6], rot: [1.1, 0.3, 0.5], scale: 0.7, color: GOOGLE.blue },
  { kind: "pill", pos: [1.6, -2.7, -0.8], rot: [0.2, 0.8, -0.4], scale: 0.75, color: GOOGLE.red },
  { kind: "chevron", pos: [-1.9, -2.9, -2.6], rot: [0.3, -0.3, 0.2], scale: 0.6, colors: [GOOGLE.green, GOOGLE.yellow], flip: true },
  { kind: "chevron", pos: [2.1, 3.0, -2.8], rot: [-0.3, 0.3, -0.2], scale: 0.6, colors: [GOOGLE.red, GOOGLE.blue] },
  { kind: "pill", pos: [-6.4, 2.5, -3.2], rot: [0.5, 0.5, 0.5], scale: 0.9, color: GOOGLE.yellow },
  { kind: "pill", pos: [6.5, -2.6, -3.2], rot: [0.6, 0.2, -0.6], scale: 0.9, color: GOOGLE.green },
];

const R = 0.28; // pill radius
const L = 0.9; // pill straight length

function Glossy({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.28} clearcoat={1} clearcoatRoughness={0.15} />;
}

function Pill({ color }: { color: string }) {
  return (
    <mesh>
      <capsuleGeometry args={[R, L, 12, 24]} />
      <Glossy color={color} />
    </mesh>
  );
}

// "<" made from two capsules meeting at a point. flip turns it into ">".
function Chevron({ colors, flip }: { colors: [string, string]; flip?: boolean }) {
  const o = 0.32;
  return (
    <group rotation={[0, flip ? Math.PI : 0, 0]}>
      <mesh position={[o, o, 0]} rotation={[0, 0, -Math.PI / 4]}>
        <capsuleGeometry args={[R, L, 12, 24]} />
        <Glossy color={colors[0]} />
      </mesh>
      <mesh position={[o, -o, 0.01]} rotation={[0, 0, Math.PI / 4]}>
        <capsuleGeometry args={[R, L, 12, 24]} />
        <Glossy color={colors[1]} />
      </mesh>
    </group>
  );
}

function Shapes() {
  const group = useRef<THREE.Group>(null);
  const { viewport } = useThree();
  // Pull shapes closer together on narrow (phone) screens.
  const fit = Math.min(1, viewport.width / 12);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const p = scrollState.hero;
    const intro = scrollState.intro;
    const lerp = THREE.MathUtils.lerp;

    // Mouse parallax + scroll-driven rotation.
    g.rotation.y = lerp(g.rotation.y, state.pointer.x * 0.25 + p * 0.9, 0.06);
    g.rotation.x = lerp(g.rotation.x, -state.pointer.y * 0.15 + p * 0.3, 0.06);
    // Fly toward the camera while scrolling out of the hero.
    g.position.z = lerp(g.position.z, p * 5, 0.1);
    // Pop in after "Enter".
    const s = THREE.MathUtils.clamp(intro, 0, 1);
    g.scale.setScalar(fit * (0.4 + 0.6 * s));
    g.visible = s > 0.001;
  });

  return (
    <group ref={group}>
      {ITEMS.map((it, i) => (
        <Float key={i} speed={1.2 + (i % 4) * 0.25} rotationIntensity={1.1} floatIntensity={1.2}>
          <group position={it.pos} rotation={it.rot} scale={it.scale}>
            {it.kind === "pill" ? <Pill color={it.color} /> : <Chevron colors={it.colors} flip={it.flip} />}
          </group>
        </Float>
      ))}
    </group>
  );
}

export default function HeroScene() {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 8], fov: 40 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} />
      {/* Studio-style reflections built in code: no HDR file to download. */}
      <Environment resolution={256}>
        <Lightformer intensity={3} position={[0, 5, -2]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer intensity={2} position={[-5, 1, 3]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer intensity={2} position={[5, -1, 3]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
      </Environment>
      <Shapes />
    </Canvas>
  );
}
