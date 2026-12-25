import { test } from "node:test";
import assert from "node:assert/strict";
import { footerGroups, isCurrent, moreGroups, primaryLinks } from "../src/lib/nav.ts";

const paths = (groups: { items: { path: string }[] }[]) => groups.flatMap((g) => g.items.map((i) => i.path));

test("More never repeats a header link", () => {
  const primary = primaryLinks([]).map((i) => i.path);
  assert.deepEqual(paths(moreGroups([])).filter((p) => primary.includes(p)), []);
});

test("switched-off pages disappear from the header and footer", () => {
  const off = ["store", "ask", "polls"];
  const all = [...primaryLinks(off).map((i) => i.path), ...paths(moreGroups(off)), ...paths(footerGroups(off))];
  for (const gone of ["/store", "/ask", "/polls"]) assert.ok(!all.includes(gone), gone);
  assert.ok(all.includes("/events") && all.includes("/contact"));
});

test("the current page includes the pages under it, but not look-alikes", () => {
  assert.ok(isCurrent("/events/devfest", "/events"));
  assert.ok(!isCurrent("/teams", "/team"));
});
