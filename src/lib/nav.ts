// What the header and footer link to. Pure, so it can be tested.
import { visibleGroups } from "./features.ts";

type Item = { path: string; label: string };
export type Group = { title: string; items: Item[] };

// The links shown in the header itself on wide screens. The rest sit under "More".
const PRIMARY = [
  { path: "/events", label: "Events" },
  { key: "projects", path: "/projects", label: "Projects" },
  { path: "/team", label: "Team" },
  { key: "store", path: "/store", label: "Store" },
  { key: "ask", path: "/ask", label: "Ask AI" },
];

// Pages that can't be switched off and aren't in a group.
const ALSO = [
  { path: "/calendar", label: "Calendar" },
  { path: "/contact", label: "Contact" },
  { path: "/verify", label: "Verify a certificate" },
];

export const LEGAL: Item[] = [
  { path: "/privacy", label: "Privacy" },
  { path: "/terms", label: "Terms" },
  { path: "/refunds", label: "Refunds" },
  { path: "/shipping", label: "Delivery" },
];

export const primaryLinks = (off: readonly string[]): Item[] =>
  PRIMARY.filter((i) => !i.key || !off.includes(i.key)).map(({ path, label }) => ({ path, label }));

/** Everything under "More": the groups without what the header already shows. */
export function moreGroups(off: readonly string[]): Group[] {
  const shown = new Set(PRIMARY.map((i) => i.path));
  return [...visibleGroups(off), { title: "Also", items: ALSO }]
    .map((g) => ({ title: g.title, items: g.items.filter((i) => !shown.has(i.path)).map(({ path, label }) => ({ path, label })) }))
    .filter((g) => g.items.length > 0);
}

export const footerGroups = (off: readonly string[]): Group[] => [
  {
    title: "The club",
    items: [
      { path: "/events", label: "Events" },
      { path: "/calendar", label: "Calendar" },
      { path: "/team", label: "Our team" },
      { path: "/contact", label: "Contact" },
      { path: "/verify", label: "Verify a certificate" },
    ],
  },
  ...visibleGroups(off).map((g) => ({ title: g.title, items: g.items.map(({ path, label }) => ({ path, label })) })),
  { title: "Legal", items: LEGAL },
];

/** Whether a link is for the page you're on, or a page under it. */
export const isCurrent = (path: string, link: string) => path === link || path.startsWith(`${link}/`);
