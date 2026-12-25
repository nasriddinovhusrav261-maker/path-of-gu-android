import test from "node:test";
import assert from "node:assert/strict";

import { ALL_MONSTERS, ALL_GU } from "../www/data/bestiary.rank1.mjs";
import {
  getEssenceInfo,
  getPowerScaling,
  computeEquipmentBonuses,
  createMonsterCombatant,
  createGuCombatDefinition,
  calculateDamage,
  resolveCombatExchange
} from "../www/battle/combat-rules.mjs";

function fixedRng(values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

test("canon essence shade names match rank and stage", () => {
  assert.equal(getEssenceInfo(1, 1).shade, "Светло-зелёная");
  assert.equal(getEssenceInfo(1, 4).shade, "Зелёно-чёрная");
  assert.equal(getEssenceInfo(2, 4).shade, "Красно-чёрная");
  assert.equal(getEssenceInfo(3, 4).shade, "Сияюще-белое серебро");
});

test("power scaling increases with rank, stage, rarity and quality", () => {
  const base = getPowerScaling({ rank: 1, stage: 1, rarity: "Обычная", quality: 3 });
  const betterQuality = getPowerScaling({ rank: 1, stage: 1, rarity: "Обычная", quality: 6 });
  const rare = getPowerScaling({ rank: 1, stage: 1, rarity: "Редкая", quality: 3 });
  const rank2 = getPowerScaling({ rank: 2, stage: 1, rarity: "Обычная", quality: 3 });

  assert.equal(base.rankMultiplier, 1);
  assert.equal(rank2.rankMultiplier, 3);
  assert.ok(betterQuality.totalMultiplier > base.totalMultiplier);
  assert.ok(rare.totalMultiplier > base.totalMultiplier);
  assert.ok(rank2.totalMultiplier > rare.totalMultiplier);
});

test("equipment bonuses aggregate stats, buffs, wear and ignore broken items", () => {
  const bonus = computeEquipmentBonuses([
    {
      name: "Железный клинок",
      rank: 1,
      quality: 5,
      rarity: "Редкая",
      durability: 40,
      maxDurability: 40,
      bonuses: { attack: 10, critChance: 0.05, stats: { strength: 2 } }
    },
    {
      name: "Сломанный амулет",
      rank: 1,
      quality: 4,
      rarity: "Необычная",
      durability: 0,
      maxDurability: 20,
      bonuses: { defense: 50 }
    }
  ]);

  assert.ok(bonus.attack > 10);
  assert.equal(bonus.defense, 0);
  assert.equal(bonus.critChance, 0.05);
  assert.deepEqual(bonus.brokenItems, ["Сломанный амулет"]);
});

test("createMonsterCombatant integrates real bestiary dossiers cleanly", () => {
  const bst = ALL_MONSTERS.find((m) => m.id === "BST-001");
  assert.ok(bst);
  const ordinary = createMonsterCombatant(bst, { quality: 3, individualRarity: "Обычная" });
  const elite = createMonsterCombatant(bst, { quality: 6, individualRarity: "Редкая" });

  assert.equal(ordinary.speciesId, "BST-001");
  assert.equal(ordinary.essenceInfo.shade, "Светло-зелёная");
  assert.ok(elite.resources.maxHealth > ordinary.resources.maxHealth);
  assert.ok(elite.combat.baseAttack > ordinary.combat.baseAttack);
});

test("damage formula reflects equipment, armor, buffs, weakness and essence cost", () => {
  const bst = ALL_MONSTERS.find((m) => m.id === "BST-002");
  const gu = ALL_GU.find((g) => g.id === "GU-001");
  assert.ok(bst && gu);

  const playerBase = {
    id: "player",
    name: "Путник",
    rank: 1,
    stage: 2,
    quality: 3,
    stats: { strength: 10, agility: 10, constitution: 10, intelligence: 10, perception: 10, spirit: 12, luck: 6 },
    equipment: [],
    statuses: []
  };

  const playerGeared = {
    ...playerBase,
    equipment: [
      {
        name: "Посох духовной меди",
        rank: 1,
        quality: 5,
        rarity: "Редкая",
        durability: 30,
        maxDurability: 30,
        bonuses: { guPower: 12, essenceCostReduction: 0.15 }
      }
    ],
    statuses: ["усиление"]
  };

  const monster = createMonsterCombatant(bst, { quality: 3 });
  const guDef = createGuCombatDefinition(gu);

  const hitBase = calculateDamage({ attacker: playerBase, defender: monster, gu: guDef, rng: fixedRng([0.9, 0.9, 0.5]) });
  const hitGeared = calculateDamage({ attacker: playerGeared, defender: monster, gu: guDef, rng: fixedRng([0.9, 0.9, 0.5]) });

  assert.equal(hitBase.dodged, false);
  assert.ok(hitGeared.finalDamage > hitBase.finalDamage);
  assert.ok(hitGeared.essenceCost < hitBase.essenceCost);

  const exchange = resolveCombatExchange({ attacker: playerGeared, defender: monster, gu: guDef, rng: fixedRng([0.9, 0.9, 0.5]) });
  assert.equal(exchange.effects.length, 2);
  assert.equal(exchange.effects[0].resource, "essence");
  assert.equal(exchange.effects[1].resource, "health");
  assert.ok(exchange.effects[1].delta < 0);
});
