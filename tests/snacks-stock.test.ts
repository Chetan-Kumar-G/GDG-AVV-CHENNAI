import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMenu, type Snack } from "../src/lib/snacks.ts";
import { addToMenu, formatMenu, takeFromMenu, validSnackName } from "../src/lib/snacks-stock.ts";

test("snacks move between the shelf and a menu without losing sold ones", () => {
  const menu = parseMenu("Samosa:20:10, Tea:10") as Snack[];
  assert.equal(formatMenu(addToMenu(menu, "Samosa", 25, 5, 0)), "Samosa:25:15, Tea:10");
  assert.equal(formatMenu(addToMenu(menu, "Tea", 10, 5, 3)), "Samosa:20:10, Tea:10:8");
  assert.equal(formatMenu(addToMenu(menu, "Puff", 30, 4, 0)), "Samosa:20:10, Tea:10, Puff:30:4");
  assert.equal(formatMenu(takeFromMenu(menu, "Samosa", 6, 4)!), "Samosa:20:4, Tea:10");
  assert.equal(takeFromMenu(menu, "Samosa", 7, 4), null);
  assert.equal(takeFromMenu(menu, "Tea", 1, 0), null);
  assert.equal(validSnackName("Veg puff"), true);
  for (const bad of ["a:b", "a, b", "", " tea", "x".repeat(31)]) assert.equal(validSnackName(bad), false, bad);
});
