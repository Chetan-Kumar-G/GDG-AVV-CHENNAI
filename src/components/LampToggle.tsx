"use client";

import { useRef } from "react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import { getTheme, setTheme, useTheme } from "@/lib/theme";

// Imported directly (not from lib/gsap) so pages without the landing animations don't
// also load ScrollTrigger and SplitText just for the lamp.
gsap.registerPlugin(Draggable, useGSAP);

/*
 * A lamp pull-string hanging from the top-right corner of every page.
 *
 *   - Pull the knob down (or click it, or press Enter/Space) to switch light/dark mode.
 *     The new theme spreads out from the knob as a growing circle.
 *   - The string is a small spring-pendulum: it wobbles when dragged sideways, released
 *     or when the page scrolls, and on phones/tablets it hangs towards the real "down"
 *     when you tilt the device.
 *   - The right edge of the screen acts as a wall the knob rests against or bounces off.
 */

// ---- Sizes (px) -------------------------------------------------------------------
const REST = 92; // cord length at rest: the knob hangs just below the nav bar
const MAX_PULL = 70; // how far the knob can be dragged down
const TRIGGER = 34; // pull at least this far to switch the theme
const W = 28; // width of the string's box (same as the knob's hit area, w-7)
const MID = W / 2; // the cord runs down the middle of the box
const KNOB_H = 24; // visible knob height (h-6)
const KNOB_HALF_W = 7; // half the visible knob width (w-3.5)

// ---- Motion -------------------------------------------------------------------------
const MAX_TILT = 45; // furthest the string leans when the device is tilted (degrees)
const DAMPING = 2.2; // how quickly a swing dies out
const MAX_SPEED = 400; // cap on swing speed (degrees per second)

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A slightly curved cord from the top of the box down to the knob.
// `bow` pushes the middle sideways, so the cord trails behind a swing.
const cordPath = (length: number, bow = 0) => `M${MID} 0 Q${MID + bow} ${length * 0.55} ${MID} ${length}`;

// Swap the theme, revealing the new one as a circle growing from (x, y).
function switchTheme(x: number, y: number) {
  const next = getTheme() === "dark" ? "light" : "dark";
  if (!document.startViewTransition || prefersReducedMotion()) {
    setTheme(next);
    return;
  }

  const html = document.documentElement;
  html.dataset.themeSwitch = ""; // turns off the default crossfade, see globals.css
  const transition = document.startViewTransition(() => setTheme(next));
  transition.ready
    .then(() => {
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.7, 0, 0.3, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    })
    .catch(() => {});
  transition.finished.finally(() => delete html.dataset.themeSwitch);
}

// Which way is "down" on the screen, from the device's orientation sensor.
// Returns where the string should lean (CSS degrees: positive swings the knob left) and
// how strongly gravity pulls along the screen (0 lying flat on a table, 1 held upright).
function gravityOnScreen(beta: number, gamma: number) {
  const b = (beta * Math.PI) / 180; // front/back tilt
  const g = (gamma * Math.PI) / 180; // left/right tilt
  // Down direction in portrait screen coordinates (x right, y down)...
  let x = Math.cos(b) * Math.sin(g);
  let y = Math.sin(b);
  // ...turned to match the screen if the device is in landscape.
  const a = (-(screen.orientation?.angle ?? 0) * Math.PI) / 180;
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  const lean = (-Math.atan2(x, y) * 180) / Math.PI;
  return {
    lean: gsap.utils.clamp(-MAX_TILT, MAX_TILT, lean),
    strength: gsap.utils.clamp(0, 1, (Math.hypot(x, y) - 0.15) / 0.35),
  };
}

// iOS only sends motion readings once the visitor allows it, and only lets a page ask
// from a tap. Other browsers send readings without asking.
type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };
const askForMotion = () =>
  (globalThis.DeviceOrientationEvent as unknown as MotionPermission | undefined)
    ?.requestPermission?.call(DeviceOrientationEvent)
    .catch(() => {});

export default function LampToggle() {
  const root = useRef<HTMLDivElement>(null);
  const cord = useRef<SVGPathElement>(null);
  const knob = useRef<HTMLButtonElement>(null);
  const tugRef = useRef<() => void>(null);
  const dark = useTheme() === "dark";

  useGSAP(
    (_, contextSafe) => {
      const reduce = prefersReducedMotion();

      // ---- Pendulum ---------------------------------------------------------------
      // Angles in degrees, speed in degrees per second. `target` is where it settles,
      // `gravity` how firmly it is pulled there (weaker when the device lies flat).
      const sim = { angle: 0, speed: 0, target: 0, gravity: 1 };
      const pull = { y: 0 }; // how far the knob is pulled down; tweened by GSAP

      // The furthest the string can lean right before the knob hits the screen edge.
      let wall = -90;
      const measureWall = () => {
        const anchorX = root.current!.offsetLeft + MID; // offsetLeft ignores the rotation
        const room = innerWidth - anchorX - KNOB_HALF_W - 2;
        wall = (-Math.asin(gsap.utils.clamp(0, 1, room / (REST + KNOB_H))) * 180) / Math.PI;
      };

      const setRotation = gsap.quickSetter(root.current, "rotate", "deg");
      const setKnobY = gsap.quickSetter(knob.current, "y", "px");

      // Draw the current state. Called straight away whenever the knob moves, so the
      // cord never lags behind it, and every frame while the string is swinging.
      const draw = () => {
        setKnobY(pull.y);
        setRotation(sim.angle);
        const bow = gsap.utils.clamp(-14, 14, sim.speed * 0.06);
        cord.current!.setAttribute("d", cordPath(REST + pull.y, bow));
      };

      // Only run the frame loop while the string is moving.
      let awake = false;
      const step = (_time: number, deltaMs: number) => {
        const dt = Math.min(deltaMs, 50) / 1000;
        const stiffness = 10 + 55 * sim.gravity;
        sim.speed += (-stiffness * (sim.angle - sim.target) - DAMPING * sim.speed) * dt;
        sim.angle += sim.speed * dt;
        if (sim.angle < wall) {
          sim.angle = wall;
          if (sim.speed < 0) sim.speed *= -0.35; // bounce off the edge
        }

        const restAngle = Math.max(sim.target, wall);
        if (Math.abs(sim.speed) < 0.05 && Math.abs(sim.angle - restAngle) < 0.05) {
          sim.speed = 0;
          sleep();
        }
        draw();
      };
      const wake = () => {
        if (awake) return;
        awake = true;
        gsap.ticker.add(step);
      };
      const sleep = () => {
        awake = false;
        gsap.ticker.remove(step);
      };

      const nudge = (degPerSec: number) => {
        if (reduce) return;
        sim.speed = gsap.utils.clamp(-MAX_SPEED, MAX_SPEED, sim.speed + degPerSec);
        wake();
      };

      // ---- Pulling ----------------------------------------------------------------
      const toggleFromKnob = () => {
        const box = knob.current!.getBoundingClientRect();
        switchTheme(box.left + box.width / 2, box.top + box.height / 2);
      };

      // Spring the knob back up and give the string a swing.
      const release = () => {
        gsap.to(pull, { y: 0, duration: 1.1, ease: "elastic.out(1.1, 0.3)", onUpdate: draw });
        nudge(gsap.utils.random(-140, 140));
      };

      // Click / keyboard: a quick tug that does the same as pulling by hand.
      // Wrapped so tweens it starts later are still cleaned up with this component.
      const tug = contextSafe!(() => {
        gsap
          .timeline()
          .to(pull, { y: TRIGGER + 12, duration: 0.18, ease: "power2.in", onUpdate: draw })
          .call(toggleFromKnob)
          .add(release);
      });
      tugRef.current = tug;

      let lastPointerX = 0;
      const [drag] = Draggable.create(knob.current, {
        type: "y",
        bounds: { minY: 0, maxY: MAX_PULL },
        edgeResistance: 0.75,
        onPress() {
          gsap.killTweensOf(pull);
          lastPointerX = this.pointerX;
          askForMotion();
        },
        onDrag() {
          pull.y = this.y;
          // Moving the pointer sideways while holding the knob swings the string.
          nudge((this.pointerX - lastPointerX) * -6);
          lastPointerX = this.pointerX;
          draw();
        },
        onRelease() {
          if (this.y >= TRIGGER) toggleFromKnob();
          release();
        },
        onClick: tug, // a plain click without dragging
      });

      // ---- Little nudges ----------------------------------------------------------
      // Scrolling jiggles it, like a string on a moving wall.
      let lastScrollY = scrollY;
      const onScroll = () => {
        nudge(gsap.utils.clamp(-60, 60, (scrollY - lastScrollY) * 0.8));
        lastScrollY = scrollY;
      };

      // ---- Device tilt ------------------------------------------------------------
      const onOrientation = (e: DeviceOrientationEvent) => {
        if (e.beta === null || e.gamma === null) return;
        const { lean, strength } = gravityOnScreen(e.beta, e.gamma);
        const target = lean * strength;
        // Ignore sensor jitter so the string can come to rest (and the loop can sleep).
        if (Math.abs(target - sim.target) < 0.5) return;
        sim.target = target;
        sim.gravity = 0.3 + 0.7 * strength;
        wake();
      };

      measureWall();
      draw();
      addEventListener("resize", measureWall);
      addEventListener("scroll", onScroll, { passive: true });
      if (!reduce) addEventListener("deviceorientation", onOrientation);
      const intro = gsap.delayedCall(2.5, () => nudge(120)); // a swing so people notice it

      return () => {
        sleep();
        drag.kill();
        intro.kill();
        removeEventListener("resize", measureWall);
        removeEventListener("scroll", onScroll);
        removeEventListener("deviceorientation", onOrientation);
      };
    },
    { scope: root }
  );

  // Keyboard and assistive tech fire a click with detail === 0. Mouse and touch clicks
  // are handled by Draggable's onClick, so they don't count twice.
  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) tugRef.current?.();
  };

  return (
    <div
      ref={root}
      className="print:hidden pointer-events-none fixed right-1.5 top-0 z-[60] sm:right-3"
      style={{ width: W, height: REST, transformOrigin: "50% 0%" }}
    >
      <svg
        className="absolute left-0 top-0 overflow-visible text-ink/35"
        width={W}
        height={REST + MAX_PULL}
        aria-hidden="true"
      >
        <path ref={cord} d={cordPath(REST)} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
      </svg>
      <button
        ref={knob}
        type="button"
        onClick={onClick}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        aria-pressed={dark}
        title={dark ? "Pull for light mode" : "Pull for dark mode"}
        className="pointer-events-auto absolute left-0 flex h-11 w-7 cursor-grab touch-none items-start justify-center rounded-full outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-g-blue"
        style={{ top: REST - 1 }}
      >
        {/* The knob: a GDG-yellow capsule that glows while the "lamp" is off (dark mode). */}
        <span
          className="mt-0.5 block h-6 w-3.5 rounded-full bg-g-yellow ring-[1.5px] ring-ink/80 transition-shadow duration-500"
          style={{
            boxShadow: dark
              ? "0 0 18px 4px color-mix(in srgb, var(--color-g-yellow) 55%, transparent)"
              : "0 2px 6px rgb(0 0 0 / 0.2)",
          }}
        />
      </button>
    </div>
  );
}
