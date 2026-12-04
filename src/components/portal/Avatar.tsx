import { initials } from "@/lib/members";

const COLORS = ["#4285F4", "#EA4335", "#F9AB00", "#34A853"];

export default function Avatar({ name, url, size = 48 }: { name: string; url?: string; size?: number }) {
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- members paste any image URL
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}
