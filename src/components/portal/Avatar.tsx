import { PALETTES, toneFor } from "@/lib/brand";
import { initials } from "@/lib/members";

export default function Avatar({ name, url, size = 48 }: { name: string; url?: string; size?: number }) {
  const { core, pastel } = PALETTES[toneFor(name)];
  // A ring in the person's brand colour, with a matching dot on the larger ones.
  const ring = { width: size, height: size, boxShadow: `0 0 0 2px ${core}` };
  const picture = url ? (
    // eslint-disable-next-line @next/next/no-img-element -- members paste any image URL
    <img src={url} alt={name} width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={ring} />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-[#1e1e1e]"
      style={{ ...ring, background: pastel, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
  if (size < 40) return picture;
  return (
    <span className="relative inline-flex shrink-0 self-start">
      {picture}
      <span aria-hidden className="absolute -right-0.5 bottom-0 rounded-full ring-2 ring-surface" style={{ width: size * 0.24, height: size * 0.24, background: core }} />
    </span>
  );
}
