import { DatabaseSync } from 'node:sqlite';

import {
  readFileSync,
  mkdtempSync,
  rmSync
} from 'node:fs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

const folder = mkdtempSync(
  join(tmpdir(), 'gu-rollback-')
);

const file = join(folder, 'test.db');

const seed = new DatabaseSync(
  'www/assets/game.db',
  { readOnly: true }
);

let db;

try {
  seed.prepare('VACUUM INTO ?').run(file);

  db = new DatabaseSync(file);

  const adapter = {
    query: async (sql, values = []) =>
      db.prepare(sql).all(...values),

    run: async (sql, values = []) =>
      db.prepare(sql).run(...values)
  };

  console.log('\n===== TRANSACTION TEST =====');

  const before = await game.getWorld(adapter.query);

  const playerBefore =
    await game.getPlayer(adapter.query);

  console.log('День до ошибки:', before.day);

  console.log(
    'Локация до ошибки:',
    playerBefore.location
  );

  db.exec(`
    CREATE TRIGGER test_travel_failure
    BEFORE UPDATE OF location ON players
    BEGIN
      SELECT RAISE(ABORT, 'TEST_FORCED_FAILURE');
    END;
  `);

  await assert.rejects(
    () => game.travel(adapter, () => 0),
    /TEST_FORCED_FAILURE/
  );

  console.log('[OK] Искусственная ошибка вызвана');

  const after = await game.getWorld(adapter.query);

  const playerAfter =
    await game.getPlayer(adapter.query);

  assert.equal(after.day, before.day);

  console.log('[OK] Игровой день восстановлен');

  assert.equal(
    after.lastSimulationDay,
    before.lastSimulationDay
  );

  console.log('[OK] Симуляция NPC восстановлена');

  assert.equal(
    playerAfter.location,
    playerBefore.location
  );

  console.log('[OK] Местоположение восстановлено');

  db.exec('DROP TRIGGER test_travel_failure');

  const result =
    await game.travel(adapter, () => 0);

  assert.equal(result.day, before.day + 1);

  console.log('[OK] Движок продолжает работать');

  db.close();

  db = new DatabaseSync(file);

  const saved =
    await game.getWorld(adapter.query);

  assert.equal(saved.day, before.day + 1);

  console.log('[OK] Результат сохранён на диске');

  const check = db.prepare(
    'PRAGMA integrity_check'
  ).get();

  assert.equal(check.integrity_check, 'ok');

  console.log('[OK] База не повреждена');

  console.log('\n==============================');
  console.log('ROLLBACK TEST PASSED');
  console.log('==============================');

} catch (error) {
  console.error('ROLLBACK TEST FAILED');
  console.error(error.message);
  process.exitCode = 1;

} finally {
  if (db?.isOpen) db.close();

  seed.close();

  rmSync(folder, {
    recursive: true,
    force: true
  });
}
