import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_BALANCE, validateGameBalance } from '../www/core/game-balance.js';
import { cultivationCost, getCultivationInfo, cultivate } from '../www/core/game.js';

function mockDb(initial) {
  const player = { ...initial };
  const db = {
    player,
    transaction: async action => action(db),
    query: async (sql) => {
      if (sql.includes('FROM players')) return [{ ...player }];
      throw new Error('Unexpected query: ' + sql);
    },
    run: async (sql, values = []) => {
      if (sql.startsWith('UPDATE players SET')) {
        const match = sql.match(/SET (.+) WHERE user_id =/);
        const fields = match[1].split(', ').map(part => part.split(' = ')[0]);
        fields.forEach((field, index) => { player[field] = values[index]; });
        return;
      }
      throw new Error('Unexpected SQL: ' + sql);
    }
  };
  return db;
}

const playerSeed = { name:'Test', age:20, family:'Test', talent:'Test', rank:1, stage:1, essence:100, max_essence:100, health:100, stones:0, herbs:0, meat:0, strength:1, agility:1, constitution:1, intelligence:1, perception:1, spirit:1, luck:1, region:'Восточные равнины', location:'Торговая деревня Линь' };

test('default balance is valid and cost comes from configuration', () => {
  assert.equal(validateGameBalance(), true);
  assert.equal(cultivationCost(playerSeed), 22);
  const changed = { progression:{...GAME_BALANCE.progression}, cultivation:{...GAME_BALANCE.cultivation, baseCost:20} };
  assert.equal(cultivationCost(playerSeed, changed), 30);
});

test('changing success chance from 65% to 70% changes the same deterministic roll', async () => {
  const at65 = mockDb(playerSeed);
  const at70 = mockDb(playerSeed);
  const changed = { progression:{...GAME_BALANCE.progression}, cultivation:{...GAME_BALANCE.cultivation, successChance:0.70} };
  const fail = await cultivate(at65, () => 0.68);
  const success = await cultivate(at70, () => 0.68, changed);
  assert.equal(fail.success, false);
  assert.equal(success.success, true);
  assert.equal(at65.player.essence, 78);
  assert.equal(at70.player.essence, 78);
});

test('rank 9 stage 4 is a hard ceiling and does not spend essence', async () => {
  const db = mockDb({ ...playerSeed, rank:9, stage:4, essence:100 });
  const info = getCultivationInfo(db.player);
  assert.equal(info.atMaxRank, true);
  assert.equal(info.canCultivate, false);
  const result = await cultivate(db, () => 0);
  assert.equal(result.changed, false);
  assert.equal(result.player.rank, 9);
  assert.equal(result.player.stage, 4);
  assert.equal(db.player.essence, 100);
});

test('rank 9 can still advance from stage 3 to stage 4', async () => {
  const db = mockDb({ ...playerSeed, rank:9, stage:3, essence:100 });
  const result = await cultivate(db, () => 0);
  assert.equal(result.success, true);
  assert.equal(result.player.rank, 9);
  assert.equal(result.player.stage, 4);
});
