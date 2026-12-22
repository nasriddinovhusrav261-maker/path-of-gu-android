import {
  CapacitorSQLite,
  SQLiteConnection
} from '@capacitor-community/sqlite';

import { Capacitor } from '@capacitor/core';

export const DATABASE_NAME = 'path_of_gu';

const DATABASE_VERSION = 1;
const LOCAL_USER_ID = 1;

let connection = null;
let adapter = null;
let opening = null;
let transactionQueue = Promise.resolve();
let transactionActive = false;

function rowsFrom(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.values)) return result.values;
  return [];
}

export function initDatabase() {
  if (adapter) return Promise.resolve(adapter);

  if (!opening) {
    opening = openNativeDatabase().catch((error) => {
      opening = null;
      throw error;
    });
  }

  return opening;
}

async function openNativeDatabase() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error(
      'Native SQLite доступна внутри приложения Path of Gu.'
    );
  }

  const sqlite = new SQLiteConnection(CapacitorSQLite);

  // Копирует начальную базу только при её отсутствии.
  // Существующее сохранение не перезаписывается.
  await sqlite.copyFromAssets(false);

  const consistency = await sqlite.checkConnectionsConsistency();
  const existing = await sqlite.isConnection(DATABASE_NAME, false);

  if (existing.result) {
    connection = await sqlite.retrieveConnection(
      DATABASE_NAME,
      false
    );
  } else {
    connection = await sqlite.createConnection(
      DATABASE_NAME,
      false,
      'no-encryption',
      DATABASE_VERSION,
      false
    );
  }

  if (!consistency.result) {
    console.warn(
      '[Path of Gu] SQLite проверила состояние подключения; ' +
      'база сохранения не перезаписывалась.'
    );
  }

  const openState = await connection.isDBOpen();

  if (!openState.result) {
    await connection.open();
  }

  const candidate = createAdapter(connection);

  const integrityRows = await candidate.query(
    'PRAGMA integrity_check'
  );

  const integrity = integrityRows[0]?.integrity_check;

  if (integrity !== 'ok') {
    throw new Error(
      `Проверка целостности базы не пройдена: ${
        integrity ?? 'нет результата'
      }`
    );
  }

  const playerRows = await candidate.query(
    `SELECT COUNT(*) AS total
     FROM players
     WHERE user_id = ?`,
    [LOCAL_USER_ID]
  );

  if (Number(playerRows[0]?.total) !== 1) {
    throw new Error(
      'В локальной базе не найден ровно один персонаж.'
    );
  }

  const worldRows = await candidate.query(`
    SELECT COUNT(*) AS total
    FROM world_state
    WHERE key IN ('world_day', 'last_npc_simulation_day')
  `);

  if (Number(worldRows[0]?.total) !== 2) {
    throw new Error(
      'В базе отсутствуют счётчики игрового мира.'
    );
  }

  adapter = candidate;

  console.info('[Path of Gu] Native SQLite подключена.');

  return adapter;
}

function createAdapter(dbConnection) {
  async function query(sql, values = []) {
    const result = await dbConnection.query(sql, values);
    return rowsFrom(result);
  }

  async function run(sql, values = []) {
    return dbConnection.run(
      sql,
      values,
      transactionActive
    );
  }

  async function execute(sql) {
    return dbConnection.execute(
      sql,
      transactionActive
    );
  }

  async function performTransaction(action) {
    await dbConnection.beginTransaction();
    transactionActive = true;

    const tx = {
      query,
      run,
      execute,

      async transaction() {
        throw new Error(
          'Вложенные игровые транзакции запрещены.'
        );
      }
    };

    try {
      const result = await action(tx);
      await dbConnection.commitTransaction();
      return result;
    } catch (error) {
      try {
        const state =
          await dbConnection.isTransactionActive();

        if (state.result) {
          await dbConnection.rollbackTransaction();
        }
      } catch (rollbackError) {
        console.error(
          '[Path of Gu] Ошибка отката SQLite:',
          rollbackError
        );
      }

      throw error;
    } finally {
      transactionActive = false;
    }
  }

  function transaction(action) {
    if (typeof action !== 'function') {
      return Promise.reject(
        new Error('Для транзакции нужна функция-действие.')
      );
    }

    const task = transactionQueue.then(
      () => performTransaction(action)
    );

    // Ошибка одной транзакции не блокирует очередь.
    transactionQueue = task.then(
      () => undefined,
      () => undefined
    );

    return task;
  }

  return {
    query,
    run,
    execute,
    transaction
  };
}

export async function query(sql, values = []) {
  return (await initDatabase()).query(sql, values);
}

export async function run(sql, values = []) {
  return (await initDatabase()).run(sql, values);
}

export async function execute(sql) {
  return (await initDatabase()).execute(sql);
}

export async function transaction(action) {
  return (await initDatabase()).transaction(action);
}
