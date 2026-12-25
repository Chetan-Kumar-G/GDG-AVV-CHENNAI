import { PAGE_H, PAGE_W, sprayPath, strokePath, wrap, type Body, type Item, type Stroke } from "@/lib/memory";

const RED = "#8b2e2e";
const dayLabel = (at: string) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : `${d.toLocaleDateString("en-IN", { weekday: "short" }).toLowerCase()} ${d.getDate()}`;
};

export function Ink({ s }: { s: Stroke }) {
  if (s.pen === "blow") return <path d={sprayPath(s.p, s.size)} fill={s.color} opacity={0.85} />;
  const base = { d: strokePath(s.p), fill: "none", stroke: s.color, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (s.pen === "highlighter") return <path {...base} strokeWidth={s.size * 4} strokeLinecap="butt" opacity={0.35} />;
  if (s.pen === "marker") return <path {...base} strokeWidth={s.size * 2.2} />;
  if (s.pen === "pencil")
    return (
      <g opacity={0.55}>
        <path {...base} strokeWidth={s.size * 0.7} strokeDasharray="14 1 6 1" />
        <path {...base} d={strokePath(s.p, 1.4)} strokeWidth={s.size * 0.4} strokeDasharray="5 2" />
      </g>
    );
  return <path {...base} strokeWidth={s.size} />;
}

export function ItemView({ it }: { it: Item }) {
  if (it.t === "sticker")
    return (
      <text x={it.x} y={it.y} fontSize={it.size} textAnchor="middle" dominantBaseline="central" transform={`rotate(${it.rot} ${it.x} ${it.y})`}>
        {it.s}
      </text>
    );
  if (it.t === "text")
    return (
      <text x={it.x} y={it.y} fontSize={it.size} fill={it.color}>
        {wrap(it.text || "…", Math.max(8, Math.floor((PAGE_W - it.x - 20) / (it.size * 0.45)))).map((line, i) => (
          <tspan key={i} x={it.x} dy={i ? it.size * 1.2 : 0}>
            {line || " "}
          </tspan>
        ))}
      </text>
    );
  const cx = it.x + it.w / 2;
  return (
    <g>
      <g transform={`rotate(${it.rot} ${cx} ${it.y + it.h / 2})`}>
        <rect x={it.x - 8} y={it.y - 8} width={it.w + 16} height={it.h + 16} fill="#fff" style={{ filter: "drop-shadow(0 3px 6px rgb(0 0 0 / 0.18))" }} />
        <image href={`/api/memory/photo/${it.photo}`} x={it.x} y={it.y} width={it.w} height={it.h} preserveAspectRatio="xMidYMid slice" />
        <rect x={cx - 42} y={it.y - 22} width={84} height={28} fill="#c9ad62" opacity={0.6} transform={`rotate(-3 ${cx} ${it.y})`} />
      </g>
      <text x={it.x} y={it.y + it.h + 40} fontSize={24} fill="#1f2a44">
        <tspan fill={RED}>{dayLabel(it.at)}</tspan>
        <tspan dx={10}>{it.caption}</tspan>
      </text>
    </g>
  );
}

/** The paper and everything on it. The editor adds its own handlers around the items. */
export function Paper({ body, month, renderItem }: { body: Body; month: string; renderItem?: (it: Item) => React.ReactNode }) {
  return (
    <>
      <text x={36} y={68} fontSize={52} fill={RED}>
        {body.title || month}
      </text>
      {body.items.map((it) => (renderItem ? renderItem(it) : <ItemView key={it.id} it={it} />))}
      <g pointerEvents="none">
        {body.strokes.map((s, i) => (
          <Ink key={i} s={s} />
        ))}
      </g>
      <rect width={PAGE_W} height={PAGE_H} fill="none" />
    </>
  );
}
