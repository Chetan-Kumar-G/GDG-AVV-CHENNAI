import Link from "next/link";

export default function AdminTabs({ active }: { active: "members" | "accounts" | "events" | "insights" | "store" | "applications" | "content" | "log" | "community" | "money" | "equipment" | "report" | "setup" }) {
  const tab = (key: typeof active, href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-full px-4 py-2 text-sm font-medium ${active === key ? "bg-ink text-surface" : "text-ink/70 hover:bg-ink/5"}`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="mb-6 flex flex-wrap gap-1">
      {tab("members", "/admin", "Members")}
      {tab("accounts", "/admin/accounts", "Sign-ups")}
      {tab("events", "/admin/events", "Events")}
      {tab("insights", "/admin/insights", "Insights")}
      {tab("store", "/admin/store", "Store")}
      {tab("applications", "/admin/applications", "Applications")}
      {tab("content", "/admin/content", "Content")}
      {tab("community", "/admin/community", "Community")}
      {tab("money", "/admin/money", "Money")}
      {tab("equipment", "/admin/equipment", "Equipment")}
      {tab("report", "/admin/report", "Report")}
      {tab("log", "/admin/log", "Activity")}
      {tab("setup", "/admin/setup", "Setup")}
    </nav>
  );
}
