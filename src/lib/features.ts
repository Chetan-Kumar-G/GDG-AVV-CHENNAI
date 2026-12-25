// The pages a club can turn off, grouped as the menu shows them. Pure, so it can be tested.
export const GROUPS = [
  {
    title: "Get involved",
    items: [
      { key: "apply", path: "/apply", label: "Join a team" },
      { key: "teams", path: "/teams", label: "Find a team" },
      { key: "ctf", path: "/ctf", label: "Capture the flag" },
      { key: "propose", path: "/propose", label: "Propose a talk" },
      { key: "polls", path: "/polls", label: "Polls" },
    ],
  },
  {
    title: "Learn",
    items: [
      { key: "learn", path: "/learn", label: "Study tracks" },
      { key: "resources", path: "/resources", label: "Resources" },
      { key: "ask", path: "/ask", label: "Ask AI" },
    ],
  },
  {
    title: "Club life",
    items: [
      { key: "announcements", path: "/announcements", label: "News" },
      { key: "projects", path: "/projects", label: "Projects" },
      { key: "gallery", path: "/gallery", label: "Gallery" },
      { key: "leaderboard", path: "/leaderboard", label: "Leaderboard" },
      { key: "sponsors", path: "/sponsors", label: "Sponsors" },
      { key: "store", path: "/store", label: "Store" },
      { key: "cli", path: "/cli", label: "Terminal app" },
    ],
  },
] as const;

export type FeatureKey = (typeof GROUPS)[number]["items"][number]["key"];
export const FEATURE_KEYS: string[] = GROUPS.flatMap((g) => g.items.map((i) => i.key));

/** The groups without what is switched off; a group left empty disappears. */
export const visibleGroups = (off: readonly string[]) =>
  GROUPS.map((g) => ({ title: g.title, items: g.items.filter((i) => !off.includes(i.key)) })).filter((g) => g.items.length > 0);
