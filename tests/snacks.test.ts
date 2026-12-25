import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMenu } from "../src/lib/snacks.ts";

test("snack menus need a name and a price each", () => {
  assert.deepEqual(parseMenu("Samosa:20, Tea : ₹10\nVeg puff:25"), [{ name: "Samosa", price: 20, stock: null }, { name: "Tea", price: 10, stock: null }, { name: "Veg puff", price: 25, stock: null }]);
  assert.deepEqual(parseMenu("  "), []);
  assert.deepEqual(parseMenu("Tea:10:40"), [{ name: "Tea", price: 10, stock: 40 }]);
  for (const bad of ["Samosa", "Tea:0", "Tea:10, Tea:12", "Tea:-5", "Tea:ten"]) assert.equal(parseMenu(bad), "bad", bad);
});
