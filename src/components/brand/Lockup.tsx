import { site } from "@/lib/site";
import Logo from "../Logo";

/** The mark with the group's full name, as the brand guide lays it out. */
export default function Lockup({ color = "#4285f4", className = "" }: { color?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 text-left ${className}`}>
      <Logo className="w-12 shrink-0" />
      <span className="leading-tight">
        <span className="block text-lg">Google Developer Group</span>
        <span className="block text-xs" style={{ color }}>
          On Campus · {site.college}, {site.city}
        </span>
      </span>
    </span>
  );
}
