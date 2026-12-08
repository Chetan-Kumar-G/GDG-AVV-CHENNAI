import { GOOGLE } from "@/lib/site";

// The GDG "< >" mark built from four rounded pills.
// Each pill sits in its own <g> so GSAP can animate it without touching
// the rotation stored on the <rect>.
const pills = [
  { side: "left", cx: 60, cy: 40, rot: -45, color: GOOGLE.red },
  { side: "left", cx: 60, cy: 80, rot: 45, color: GOOGLE.blue },
  { side: "right", cx: 140, cy: 80, rot: -45, color: GOOGLE.yellow },
  { side: "right", cx: 140, cy: 40, rot: 45, color: GOOGLE.green },
];

export default function Logo({
  className,
  stroke = "#111",
  pillClass = "",
}: {
  className?: string;
  stroke?: string;
  pillClass?: string;
}) {
  return (
    <svg viewBox="0 0 200 120" className={className} style={{ overflow: "visible" }} aria-hidden="true">
      {(["left", "right"] as const).map((side) => (
        <g key={side} className={`logo-${side}`}>
          {pills
            .filter((p) => p.side === side)
            .map((p) => (
              <g key={p.color} className={pillClass}>
                <rect
                  x={p.cx - 42}
                  y={p.cy - 14}
                  width={84}
                  height={28}
                  rx={14}
                  fill={p.color}
                  stroke={stroke}
                  strokeWidth={2.5}
                  transform={`rotate(${p.rot} ${p.cx} ${p.cy})`}
                />
              </g>
            ))}
        </g>
      ))}
    </svg>
  );
}
