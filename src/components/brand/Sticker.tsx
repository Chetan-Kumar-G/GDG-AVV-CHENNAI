// The brand's animated stickers. People who ask for less motion get a still picture.
const SIZES = { assembly: [840, 540], brackets: [480, 270], slider: [360, 203] } as const;

export default function Sticker({ name, className = "" }: { name: keyof typeof SIZES; className?: string }) {
  const [width, height] = SIZES[name];
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`/brand/${name}.png`} />
      <img src={`/brand/${name}.gif`} alt="" width={width} height={height} loading="lazy" className={`h-auto ${className}`} />
    </picture>
  );
}
