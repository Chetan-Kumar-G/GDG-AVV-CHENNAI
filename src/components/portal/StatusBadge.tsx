import type { ClubEvent } from "@/lib/events";

export default function StatusBadge({ status }: { status: ClubEvent["status"] }) {
  const map = {
    draft: { label: "Draft", color: "#5f6368" },
    published: { label: "Published", color: "#34A853" },
    cancelled: { label: "Cancelled", color: "#EA4335" },
  }[status];
  return (
    <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: `${map.color}1a`, color: map.color }}>
      {map.label}
    </span>
  );
}
