import test from "node:test";
import assert from "node:assert/strict";
import { ITEMS, ITEM_CATALOG_TARGET, ITEM_CATALOG_VERSION, getItems, getItemById } from "../www/data/items.catalog.mjs";

test("first material catalog has 40 unique entries", () => {
  assert.equal(ITEMS.length, 40);
  assert.equal(new Set(ITEMS.map(item => item.id)).size, 40);
  assert.equal(new Set(ITEMS.map(item => item.name)).size, 40);
  assert.equal(ITEM_CATALOG_TARGET, 400);
  assert.equal(ITEM_CATALOG_VERSION, "0.1.0");
});

test("every item follows rarity, rank and quality rules", () => {
  const rarities = new Set(["Обычная", "Необычная", "Редкая", "Эпическая", "Легендарная", "Мифическая"]);
  for (const item of ITEMS) {
    assert.match(item.id, /^MAT-\d{3}$/);
    assert.ok(rarities.has(item.rarity), item.id);
    assert.ok(Number.isInteger(item.rank) && item.rank >= 1 && item.rank <= 9, item.id);
    assert.equal(item.qualityMin, 1);
    assert.equal(item.qualityMax, 6);
    assert.ok(item.description.length > 20, item.id);
    assert.ok(item.locations.length > 0, item.id);
    assert.ok(item.uses.length > 0, item.id);
    assert.ok(item.property.length > 10, item.id);
    assert.equal(item.status, "catalog_only");
  }
});

test("catalog lookup and category filtering work", () => {
  assert.equal(getItemById("MAT-010").name, "Золотой драконоподобный кристалл");
  assert.equal(getItemById("MAT-999"), null);
  assert.equal(getItems({ category: "mineral" }).length, 40);
  assert.equal(getItems({ search: "дракон" }).length, 2);
});
