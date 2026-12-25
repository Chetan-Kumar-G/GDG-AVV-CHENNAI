import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMenu } from "../src/lib/snacks.ts";

test("snack menus need a name and a price each", () => {
  assert.deepEqual(parseMenu("Samosa:20, Tea : ₹10\nVeg puff:25"), [{ name: "Samosa", price: 20 }, { name: "Tea", price: 10 }, { name: "Veg puff", price: 25 }]);
  assert.deepEqual(parseMenu("  "), []);
  for (const bad of ["Samosa", "Tea:0", "Tea:10, Tea:12", "Tea:-5", "Tea:ten"]) assert.equal(parseMenu(bad), "bad", bad);
});
