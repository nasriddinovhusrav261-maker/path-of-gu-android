import { DatabaseSync } from 'node:sqlite';
import {
  readFileSync,
  mkdtempSync,
  rmSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const source = readFileSync(
  'www/core/game.js',
  'utf8'
);

const game = await import(
  'data:text/javascript;base64,' +
  Buffer.from(
    source + '\n//# sourceURL=game.js'
  ).toString('base64')
);

const temp = mkdtempSync(
  join(tmpdir(), 'path-of-gu-test-')
);

const testFile = join(temp, 'world.db');

const seed = new DatabaseSync(
  resolve('www/assets/game.db'),
  { readOnly: true }
);

let db;
let passed = 0;

function ok(text) {
  passed++;
  console.log('[OK]', text);
}

try {
  seed.prepare('VACUUM INTO ?').run(testFile);

  db = new DatabaseSync(testFile);

  const adapter = {
    query: async (sql, values = []) =>
      db.prepare(sql).all(...values),

    run: async (sql, values = []) =>
      db.prepare(sql).run(...values)
  };

  console.log('\n===== PATH OF GU =====');
  console.log('WORLD ENGINE TEST\n');

  let p = await game.getPlayer(adapter.query);
  let world = await game.getWorld(adapter.query);

  assert.equal(world.day, 10);
  assert.equal(p.essence, 4);

  ok('Загрузка сохранения');

  const statistics =
    await game.getWorldStatistics(adapter.query);

  assert.equal(statistics.alive, 1440);
  assert.equal(statistics.families, 297);

  ok('Загрузка живого мира');

  const denied =
    await game.cultivate(adapter, () => 0);

  assert.equal(denied.changed, false);

  p = await game.getPlayer(adapter.query);

  assert.equal(p.essence, 4);

  ok('Отказ при недостатке эссенции');

  await adapter.run(
    'UPDATE players SET essence=100 WHERE user_id=1'
  );

  const success =
    await game.cultivate(adapter, () => 0.5);

  assert.equal(success.success, true);
  assert.equal(success.player.stage, 2);
  assert.equal(success.player.essence, 78);

  ok('Успешная культивация');

  const failure =
    await game.cultivate(adapter, () => 0.99);

  assert.equal(failure.success, false);
  assert.equal(failure.player.essence, 53);
  assert.equal(failure.player.stage, 2);

  ok('Неудачная культивация');

  await adapter.run(
    'UPDATE players SET stage=4, essence=100 WHERE user_id=1'
  );

  const breakthrough =
    await game.cultivate(adapter, () => 0);

  assert.equal(breakthrough.rankUp, true);
  assert.equal(breakthrough.player.rank, 2);
  assert.equal(breakthrough.player.stage, 1);
  assert.equal(breakthrough.player.essence, 69);

  ok('Прорыв на второй ранг');

  const travel =
    await game.travel(adapter, () => 0);

  assert.equal(travel.day, 11);

  assert.equal(
    travel.destination,
    'Торговая деревня Линь'
  );

  p = await game.getPlayer(adapter.query);

  assert.equal(p.location, travel.destination);

  ok('Путешествие игрока');

  world = await game.getWorld(adapter.query);

  assert.equal(world.day, 11);
  assert.equal(world.lastSimulationDay, 11);

  ok('Синхронизация игрового времени');

  assert.equal(
    game.getRoute(
      'white_peak',
      'golden_field'
    ).days,
    3
  );

  assert.equal(
    game.getRoute(
      'golden_field',
      'white_peak'
    ).days,
    3
  );

  ok('Двусторонние маршруты');

  console.log('\n===== NPC SIMULATION =====');

  const npc = db.prepare(`
    SELECT l.npc_id, l.home_type, l.home_id
    FROM npc_locations l
    JOIN npcs n ON n.id = l.npc_id
    WHERE n.alive = 1
      AND l.home_id = 'white_peak'
    LIMIT 1
  `).get();

  assert.ok(npc, 'Нет NPC из white_peak');

  const route = 'white_peak:golden_field';

  db.prepare(`
    INSERT INTO npc_trips (
      npc_id,
      origin_type,
      origin_id,
      destination_type,
      destination_id,
      route_id,
      departure_day,
      arrival_day,
      return_day,
      trip_status
    )
    VALUES (?, ?, ?, ?, ?, ?, 11, 14, 20, 'outbound')
  `).run(
    npc.npc_id,
    npc.home_type,
    npc.home_id,
    npc.home_type,
    'golden_field',
    route
  );

  db.prepare(`
    UPDATE npc_locations
    SET current_type = 'road',
        current_id = ?,
        travel_status = 'traveling'
    WHERE npc_id = ?
  `).run(route, npc.npc_id);

  ok('Создание тестовой поездки NPC');

  function location() {
    return db.prepare(`
      SELECT current_type, current_id, travel_status
      FROM npc_locations
      WHERE npc_id = ?
    `).get(npc.npc_id);
  }

  function trip() {
    return db.prepare(`
      SELECT trip_status
      FROM npc_trips
      WHERE npc_id = ?
      ORDER BY id DESC
      LIMIT 1
    `).get(npc.npc_id).trip_status;
  }

  for (let day = 12; day <= 20; day++) {

    const currentDay =
      await game.advanceWorldDay(adapter);

    assert.equal(currentDay, day);

    const loc = location();

    console.log(
      `День ${day}: ${loc.current_id} | ${trip()}`
    );

    if (day === 13) {
      assert.equal(trip(), 'outbound');
      assert.equal(loc.current_type, 'road');

      ok('NPC находится в дороге');
    }

    if (day === 14) {
      assert.equal(trip(), 'visiting');
      assert.equal(loc.current_id, 'golden_field');

      ok('NPC прибыл в другое поселение');
    }

    if (day === 16) {
      assert.equal(trip(), 'visiting');

      ok('NPC проживает в гостях');
    }

    if (day === 17) {
      assert.equal(trip(), 'returning');
      assert.equal(loc.current_type, 'road');

      ok('NPC начал обратный путь');
    }

    if (day === 20) {
      assert.equal(trip(), 'completed');
      assert.equal(loc.current_id, 'white_peak');
      assert.equal(loc.travel_status, 'home');

      ok('NPC вернулся домой');
    }
  }

  world = await game.getWorld(adapter.query);

  assert.equal(world.day, 20);
  assert.equal(world.lastSimulationDay, 20);
  assert.equal(world.pendingSimulationDays, 0);

  ok('Симуляция мира синхронизирована');

  assert.equal(
    db.prepare(
      'PRAGMA integrity_check'
    ).get().integrity_check,
    'ok'
  );

  ok('Целостность тестовой базы');

  db.close();
  db = undefined;

  db = new DatabaseSync(testFile);

  world = await game.getWorld(adapter.query);
  p = await game.getPlayer(adapter.query);

  assert.equal(world.day, 20);
  assert.equal(p.rank, 2);
  assert.equal(p.essence, 69);

  ok('Сохранение после повторного открытия');

  const originalDay = seed.prepare(`
    SELECT value FROM world_state
    WHERE key = 'world_day'
  `).get();

  const originalPlayer = seed.prepare(`
    SELECT essence, rank
    FROM players WHERE user_id = 1
  `).get();

  assert.equal(Number(originalDay.value), 10);
  assert.equal(originalPlayer.essence, 4);
  assert.equal(originalPlayer.rank, 1);

  ok('Исходное сохранение не изменено');

  console.log('\n==============================');
  console.log('WORLD ENGINE TESTS PASSED');
  console.log('Проверок завершено:', passed);
  console.log('==============================');

} catch (error) {
  console.error('\n===== TEST FAILED =====');
  console.error(error.message);
  process.exitCode = 1;

} finally {
  if (db) db.close();

  seed.close();

  rmSync(temp, {
    recursive: true,
    force: true
  });
}
