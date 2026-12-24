import test from "node:test";
import assert from "node:assert/strict";
import { ITEMS, ITEM_CATALOG_TARGET, ITEM_CATALOG_VERSION, getItems, getItemById } from "../www/data/items.catalog.mjs";

test("complete first-mountain catalog has 400 unique entries", () => {
  assert.equal(ITEMS.length, 400);
  assert.equal(new Set(ITEMS.map(item => item.id)).size, 400);
  assert.equal(new Set(ITEMS.map(item => item.name)).size, 400);
  assert.equal(ITEM_CATALOG_TARGET, 400);
  assert.equal(ITEM_CATALOG_VERSION, "0.2.0");
});

test("catalog category distribution matches the 400-item plan", () => {
  const expected = { mineral:40, plant:40, creature:40, processed:45, consumable:40, tool:30, weapon:55, armor:55, accessory:25, artifact:15, scroll:15 };
  for (const [category, count] of Object.entries(expected)) assert.equal(getItems({category}).length, count, category);
});

test("every item has valid metadata and a complete dossier", () => {
  const rarities = new Set(["Обычная","Необычная","Редкая","Эпическая","Легендарная","Мифическая"]);
  const fields = ["appearance","origin","acquisition","processing","recipes","usage","properties","limitations","storage","economy","maintenance","linked","firstMountainRole","recipeStatus"];
  for (const item of ITEMS) {
    assert.match(item.id, /^(MAT|PLT|CRE|PRC|CON|TLS|WPN|ARM|ACC|ART|SCR)-\d{3}$/);
    assert.ok(rarities.has(item.rarity), item.id);
    assert.ok(Number.isInteger(item.rank) && item.rank >= 1 && item.rank <= 9, item.id);
    assert.equal(item.qualityMin, 1, item.id); assert.equal(item.qualityMax, 7, item.id);
    assert.ok(item.categoryLabel && item.description.length > 20 && item.locations.length && item.uses.length && item.property.length > 10, item.id);
    assert.equal(item.status, "catalog_only");
    for (const field of fields) assert.ok(typeof item.dossier?.[field] === "string" && item.dossier[field].length > 10, item.id + " dossier." + field);
  }
});

test("catalog lookup and search work across item families", () => {
  assert.equal(getItemById("MAT-010").name, "Золотой драконоподобный кристалл");
  assert.equal(getItemById("PLT-001").name, "Горная лечебная трава");
  assert.equal(getItemById("WPN-055").name, "Запечатанное древнее оружие");
  assert.equal(getItemById("SCR-015").name, "Загадочная древняя запись");
  assert.equal(getItemById("MAT-999"), null);
  assert.equal(getItems({category:"mineral"}).length, 40);
  assert.equal(getItems({search:"дракон"}).length, 2);
});