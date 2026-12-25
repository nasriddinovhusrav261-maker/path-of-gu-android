import test from "node:test";
import assert from "node:assert/strict";

import {
  ENRICHED_MONSTERS,
  ENRICHED_GU,
  MONSTER_CATEGORIES,
  QUALITY_TIERS,
  RARITY_TIERS,
  getEnrichedMonster,
  getEnrichedGu
} from "../www/data/bestiary.profiles.mjs";

test("all 75 monsters have complete structured profiles without boilerplate", () => {
  assert.equal(ENRICHED_MONSTERS.length, 75);
  for (const m of ENRICHED_MONSTERS) {
    assert.ok(MONSTER_CATEGORIES.includes(m.category), `Invalid category for ${m.id}: ${m.category}`);
    assert.ok(m.rank >= 1 && m.rank <= 9);
    assert.ok(m.powerScale >= 1);
    assert.ok(m.powerLevel);
    assert.ok(m.stageLabel);
    assert.equal(m.qualityTiers.at(0), "Обычное");
    assert.equal(m.qualityTiers.at(-1), "Аномальное");
    assert.ok(RARITY_TIERS.includes(m.speciesRarity));
    assert.ok(m.speciesPrevalence);
    assert.ok(m.individualUniqueness);
    assert.ok(m.title);
    assert.ok(m.beastStanding);
    assert.ok(m.threatScale);
    assert.ok(!m.threatScale.includes("/5"), `Numeric /5 threat found in ${m.id}`);
    assert.ok(m.worldImpact);
    assert.ok(m.linkedAbilities.length > 0);
    assert.ok(m.behavior);
    assert.ok(m.temperamentAndInstincts);
    assert.ok(!/не утвержд|требует проверк/i.test(m.description), `Boilerplate in ${m.id} description`);
  }
});

test("all 98 Gu have complete structured profiles with food, cost and role", () => {
  assert.equal(ENRICHED_GU.length, 98);
  assert.equal(QUALITY_TIERS.length, 7);
  for (const g of ENRICHED_GU) {
    assert.ok(g.rank >= 1 && g.rank <= 9);
    assert.ok(g.role);
    assert.ok(g.essenceCost > 0);
    assert.ok(g.foodType);
    assert.ok(g.feedingIntervalDays > 0);
    assert.ok(g.storageDaysWithoutFood > 0);
    assert.ok(g.compatibility.human);
    assert.ok(!/не утвержд|требует проверк/i.test(g.description), `Boilerplate in ${g.id} description`);
  }
});

test("lookup helpers return enriched entries", () => {
  const wolf = getEnrichedMonster("BST-001");
  const gu = getEnrichedGu("GU-001");
  assert.ok(wolf && gu);
  assert.equal(wolf.rank, 1);
  assert.equal(gu.host, "BST-001");
  assert.equal(getEnrichedMonster("BST-999"), null);
});
