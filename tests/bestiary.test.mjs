import test from "node:test";
import assert from "node:assert/strict";
import {
  RANK_ONE_MONSTERS,
  RANK_ONE_GU,
  BESTIARY_STATUS,
  getMonsterDossier,
  getGuDossier
} from "../www/data/bestiary.rank1.mjs";

test("rank-one bestiary contains exactly 30 unique species", () => {
  assert.equal(RANK_ONE_MONSTERS.length, 30);
  assert.equal(new Set(RANK_ONE_MONSTERS.map((x) => x.id)).size, 30);
  assert.equal(RANK_ONE_MONSTERS[0].id, "BST-001");
  assert.equal(RANK_ONE_MONSTERS.at(-1).id, "BST-030");
});

test("rank-one Gu catalogue contains exactly 60 unique Gu", () => {
  assert.equal(RANK_ONE_GU.length, 60);
  assert.equal(new Set(RANK_ONE_GU.map((x) => x.id)).size, 60);
  assert.equal(RANK_ONE_GU[0].id, "GU-001");
  assert.equal(RANK_ONE_GU.at(-1).id, "GU-060");
});

test("every species has two valid linked Gu and a dossier", () => {
  for (const monster of RANK_ONE_MONSTERS) {
    assert.equal(monster.rank, 1);
    assert.equal(monster.guIds.length, 2);
    assert.ok(monster.biology);
    assert.ok(monster.diet);
    assert.ok(monster.reproductionAndSocial);
    assert.ok(monster.combatBehavior);
    for (const field of ["anatomy","characteristics","cultivation","qualityAndRarity","resistances","weaknesses","innateAbilities","combatAI","ecology","reproduction","socialStructure","taming","evolution","worldEvents","gameplayRole"]) {
      assert.ok(monster.dossier?.[field], `Missing ${field} dossier for ${monster.id}`);
    }
    assert.ok(monster.habitat.length > 0);
    assert.ok(monster.drops.length > 0);
    for (const id of monster.guIds) {
      const gu = getGuDossier(id);
      assert.ok(gu, `Missing linked Gu ${id}`);
      assert.equal(gu.host, monster.id);
    }
  }
});

test("Gu entries keep unapproved balance explicit", () => {
  assert.equal(BESTIARY_STATUS.balance, "unapproved");
  for (const gu of RANK_ONE_GU) {
    assert.ok(gu.function);
    assert.ok(gu.feeding);
    assert.ok(gu.activation);
    for (const field of ["classification","foodType","foodAmount","feedingInterval","storageTime","synthesis","upkeep","activation","compatibility","usesByHumans","usesByAnimals","usesByMonsters","limitations"]) {
      assert.ok(gu.dossier?.[field], `Missing ${field} dossier for ${gu.id}`);
    }
    assert.equal(gu.status, "draft");
  }
});

test("dossier lookup returns null for unknown IDs", () => {
  assert.equal(getMonsterDossier("BST-999"), null);
  assert.equal(getGuDossier("GU-999"), null);
});
