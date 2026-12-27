// PATH OF GU
import { GAME_BALANCE, validateGameBalance } from './game-balance.js';
// Game Core — Android Solo
// Read-only game state and cultivation rules

export const LOCAL_USER_ID = 1;

export const RANK_NAMES = Object.freeze({
  1: 'Начальный мастер Гу',
  2: 'Мастер Гу',
  3: 'Опытный мастер Гу',
  4: 'Великий мастер Гу',
  5: 'Вершина смертного пути'
});

export function getRankName(rank) {
  return RANK_NAMES[rank] || `Ранг ${rank}`;
}

export function getCalendar(day) {
  day = Number(day);

  if (!Number.isSafeInteger(day) || day < 1) {
    throw new Error('Некорректный игровой день');
  }

  const year = Math.floor((day - 1) / 360) + 1;

  const month =
    Math.floor(((day - 1) % 360) / 30) + 1;

  const dayOfMonth = ((day - 1) % 30) + 1;

  const seasons = [
    'Весна',
    'Лето',
    'Осень',
    'Зима'
  ];

  return {
    totalDay: day,
    year,
    month,
    dayOfMonth,
    season: seasons[Math.floor((month - 1) / 3)]
  };
}

export function makeBar(value, maximum, size = 10) {
  value = Number(value);
  maximum = Number(maximum);

  if (!Number.isInteger(size) || size < 1 || size > 100) {
    throw new Error('Некорректная длина индикатора');
  }

  if (!Number.isFinite(value) ||
      !Number.isFinite(maximum) ||
      maximum <= 0) {
    return '▱'.repeat(size);
  }

  const ratio = Math.max(
    0,
    Math.min(1, value / maximum)
  );

  const filled = ratio > 0
    ? Math.max(1, Math.round(ratio * size))
    : 0;

  return '▰'.repeat(filled)
    + '▱'.repeat(size - filled);
}

export function cultivationCost(player, balance = GAME_BALANCE) {
  validateGameBalance(balance);
  const rank = Number(player.rank);
  const stage = Number(player.stage);
  const rules = balance.cultivation;

  const maxRank = Number(balance.progression.maxRank);
  if (!Number.isInteger(rank) || rank < 1 || rank > maxRank) {
    throw new Error('Некорректный ранг');
  }

  if (!Number.isInteger(stage) ||
      stage < 1 ||
      stage > rules.stagesPerRank) {
    throw new Error('Некорректная ступень');
  }

  return rules.baseCost + rank * rules.rankCost + stage * rules.stageCost;
}

export function getCultivationInfo(player, balance = GAME_BALANCE) {
  validateGameBalance(balance);
  const cost = cultivationCost(player, balance);
  const essence = Number(player.essence);

  if (!Number.isFinite(essence) || essence < 0) {
    throw new Error('Некорректная эссенция');
  }

  return {
    cost,
    essence,
    successChance: balance.cultivation.successChance,
    stagesPerRank: balance.cultivation.stagesPerRank,
    maxRank: Number(balance.progression.maxRank),
    atMaxRank: Number(player.rank) >= Number(balance.progression.maxRank) && Number(player.stage) >= Number(balance.cultivation.stagesPerRank),
    canCultivate: !(Number(player.rank) >= Number(balance.progression.maxRank) && Number(player.stage) >= Number(balance.cultivation.stagesPerRank)) && essence >= cost,
    missingEssence: Math.max(0, cost - essence),
    message: (Number(player.rank) >= Number(balance.progression.maxRank) && Number(player.stage) >= Number(balance.cultivation.stagesPerRank))
      ? 'Достигнута максимальная ступень текущей системы рангов.'
      : essence < cost
        ? `Недостаточно эссенции. Нужно ${cost}, у тебя ${essence}.`
        : `Для культивации потребуется ${cost} эссенции.`
  };
}

export async function getPlayer(query) {
  const rows = await query(
    `SELECT
       name, age, family, talent,
       rank, stage, essence, max_essence,
       health, stones, herbs, meat,
       strength, agility, constitution,
       intelligence, perception, spirit, luck,
       region, location
     FROM players
     WHERE user_id = ?
     LIMIT 1`,
    [LOCAL_USER_ID]
  );

  if (!rows.length) {
    throw new Error('Персонаж не найден');
  }

  return rows[0];
}

export async function getWorld(query) {
  const rows = await query(
    `SELECT key, value
     FROM world_state
     WHERE key IN (
       'world_day',
       'last_npc_simulation_day'
     )`
  );

  const state = Object.fromEntries(
    rows.map(row => [row.key, Number(row.value)])
  );

  const day = state.world_day;

  const lastSimulationDay =
    state.last_npc_simulation_day;

  if (!Number.isSafeInteger(day) || day < 1) {
    throw new Error('Повреждён игровой календарь');
  }

  if (!Number.isSafeInteger(lastSimulationDay) ||
      lastSimulationDay < 0 ||
      lastSimulationDay > day) {
    throw new Error('Ошибка счётчика симуляции NPC');
  }

  return {
    day,
    lastSimulationDay,
    pendingSimulationDays: day - lastSimulationDay,
    calendar: getCalendar(day)
  };
}

export async function getNpcCount(query) {
  const rows = await query(
    `SELECT COUNT(*) AS total
     FROM npcs
     WHERE alive = 1`
  );

  return Number(rows[0].total);
}

export async function getWorldStatistics(query) {
  const rows = await query(`
    SELECT
      (SELECT COUNT(*) FROM npcs) AS npcs,
      (SELECT COUNT(*) FROM npcs
       WHERE alive = 1) AS alive,
      (SELECT COUNT(*) FROM npc_families) AS families,
      (SELECT COUNT(*) FROM npc_relations) AS relations,
      (SELECT COUNT(*) FROM npc_locations) AS locations,
      (SELECT COUNT(*) FROM npc_trips
       WHERE trip_status IN (
         'outbound',
         'visiting',
         'returning'
       )) AS activeTrips
  `);

  return rows[0];
}

export function getCharacterProfile(player) {
  return [
    player.name,
    `${player.age} лет · ${player.family}`,
    `Талант: ${player.talent}`,
    '',
    'ПУТЬ ГУ',
    getRankName(player.rank),
    `Ранг ${player.rank} · Ступень ${player.stage}/4`,
    '',
    `Эссенция ${makeBar(player.essence, player.max_essence)}`,
    `${player.essence}/${player.max_essence}`,
    '',
    'ТЕЛО',
    `Жизнь ${makeBar(player.health, 100)}`,
    `${player.health}/100`,
    '',
    'ХАРАКТЕРИСТИКИ',
    `Сила: ${player.strength}`,
    `Ловкость: ${player.agility}`,
    `Телосложение: ${player.constitution}`,
    `Интеллект: ${player.intelligence}`,
    `Восприятие: ${player.perception}`,
    `Дух: ${player.spirit}`,
    `Удача: ${player.luck}`,
    '',
    'МЕСТО',
    player.region,
    player.location,
    '',
    `Первобытные камни: ${player.stones}`,
    `Травы: ${player.herbs}`,
    `Мясо: ${player.meat}`
  ].join('\n');
}

export async function loadGameState(query) {
  const player = await getPlayer(query);
  const world = await getWorld(query);
  const statistics = await getWorldStatistics(query);

  return {
    player,
    world,
    statistics,
    cultivation: getCultivationInfo(player),
    profile: getCharacterProfile(player)
  };
}

export function calculateMeditation(player, balance = GAME_BALANCE) {
  validateGameBalance(balance);
  const current = Number(player?.essence);
  const max = Number(player?.max_essence);
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(max) || current < 0 || max < 0 || current > max) throw new Error('Некорректная эссенция персонажа');
  const recovered = Math.min(max - current, balance.cultivation.meditationRecovery);
  return { before: current, after: current + recovered, recovered, changed: recovered > 0 };
}

// ============================================================
// Порт записывающей логики из ~/path_of_gu_core
// bot/game.py: cultivate(), travel()
// bot/database.py: advance_world_day()
// world/npc/travel.py: process_trips()
// world/npc/routes.py: get_route()
// ============================================================

export const REGIONS = Object.freeze({
  'Северные горы': ['Северная окраина', 'Ущелье холодного ветра', 'Лагерь охотников'],
  'Восточные равнины': ['Торговая деревня Линь', 'Рынок трёх дорог', 'Равнина шёлковых трав'],
  'Южные леса': ['Деревня Цин', 'Лес шепчущих корней', 'Старая сторожевая башня'],
  'Западная долина': ['Посёлок Белых трав', 'Долина тумана', 'Заброшенная оранжерея'],
  'Центральные земли': ['Приграничное селение', 'Город Каменных ворот', 'Холм древних плит']
});

export const ENEMIES = Object.freeze([
  Object.freeze({ name: 'Голодный волк', hp: 35, power: 8 }),
  Object.freeze({ name: 'Ядовитый жук', hp: 28, power: 10 }),
  Object.freeze({ name: 'Дикий кабан', hp: 45, power: 7 }),
  Object.freeze({ name: 'Туманная обезьяна', hp: 32, power: 9 })
]);

const VILLAGE_ROUTES = Object.freeze({
  'white_peak:golden_field': Object.freeze({
    from: 'white_peak', to: 'golden_field', days: 3, risk: 'low'
  }),
  'golden_field:ancient_roots': Object.freeze({
    from: 'golden_field', to: 'ancient_roots', days: 4, risk: 'medium'
  }),
  'ancient_roots:mist_river': Object.freeze({
    from: 'ancient_roots', to: 'mist_river', days: 3, risk: 'medium'
  }),
  'mist_river:white_peak': Object.freeze({
    from: 'mist_river', to: 'white_peak', days: 5, risk: 'high'
  })
});

export function getRoute(originId, destinationId) {
  const key = `${originId}:${destinationId}`;
  const reverseKey = `${destinationId}:${originId}`;

  const direct = VILLAGE_ROUTES[key];
  if (direct) {
    return { ...direct, id: key };
  }

  const reverse = VILLAGE_ROUTES[reverseKey];
  if (reverse) {
    return {
      from: originId,
      to: destinationId,
      days: reverse.days,
      risk: reverse.risk,
      id: reverseKey
    };
  }

  return null;
}

const PLAYER_UPDATE_COLUMNS = new Set([
  'essence', 'stage', 'rank', 'health', 'stones',
  'herbs', 'meat', 'region', 'location'
]);

export async function updatePlayer(db, fields) {
  const entries = Object.entries(fields);

  if (!entries.length) {
    throw new Error('Не указаны поля игрока для обновления');
  }

  for (const [column] of entries) {
    if (!PLAYER_UPDATE_COLUMNS.has(column)) {
      throw new Error(`Запрещённое поле игрока: ${column}`);
    }
  }

  const assignments = entries
    .map(([column]) => `${column} = ?`)
    .join(', ');

  await db.run(
    `UPDATE players SET ${assignments} WHERE user_id = ?`,
    [...entries.map(([, value]) => value), LOCAL_USER_ID]
  );
}

async function processTripsInternal(db, day) {
  if (!Number.isInteger(day) || day < 1) {
    throw new Error('Некорректный игровой день');
  }

  const events = [];

  {
    const trips = await db.query(`
      SELECT
        t.id, t.npc_id,
        t.origin_type, t.origin_id,
        t.destination_type, t.destination_id,
        t.arrival_day, t.return_day, t.trip_status
      FROM npc_trips t
      JOIN npcs n ON n.id = t.npc_id
      WHERE t.trip_status IN ('outbound', 'visiting', 'returning')
        AND n.alive = 1
      ORDER BY t.id
    `);

    for (const trip of trips) {
      const tripId = trip.id;
      const npcId = trip.npc_id;
      const originType = trip.origin_type;
      const originId = trip.origin_id;
      const destinationType = trip.destination_type;
      const destinationId = trip.destination_id;
      const arrivalDay = Number(trip.arrival_day);
      if (trip.return_day == null) {
        throw new Error(
          `Не указана дата возвращения поездки ${tripId}`
        );
      }

      const returnDay = Number(trip.return_day);
      let status = trip.trip_status;

      if (status === 'outbound' && day >= arrivalDay) {
        if (day >= returnDay) {
          await db.run(`
            UPDATE npc_locations
            SET current_type = home_type,
                current_id = home_id,
                travel_status = 'home'
            WHERE npc_id = ?
          `, [npcId]);

          await db.run(`
            UPDATE npc_trips
            SET trip_status = 'completed'
            WHERE id = ?
          `, [tripId]);

          events.push({ npc_id: npcId, event: 'returned_home' });
          continue;
        }

        if (originType === destinationType && originId === destinationId) {
          throw new Error('Некорректный пункт назначения');
        }

        await db.run(`
          UPDATE npc_locations
          SET current_type = ?,
              current_id = ?,
              travel_status = 'visiting'
          WHERE npc_id = ?
        `, [destinationType, destinationId, npcId]);

        await db.run(`
          UPDATE npc_trips
          SET trip_status = 'visiting'
          WHERE id = ?
        `, [tripId]);

        events.push({
          npc_id: npcId,
          event: 'arrived',
          destination: destinationId
        });

        status = 'visiting';
      }

      if (status === 'visiting') {
        const returnRoute = getRoute(destinationId, originId);

        if (!returnRoute) {
          throw new Error(`Нет обратного маршрута для поездки ${tripId}`);
        }

        const returnDepartureDay = returnDay - returnRoute.days;

        if (day >= returnDay) {
          await db.run(`
            UPDATE npc_locations
            SET current_type = home_type,
                current_id = home_id,
                travel_status = 'home'
            WHERE npc_id = ?
          `, [npcId]);

          await db.run(`
            UPDATE npc_trips
            SET trip_status = 'completed'
            WHERE id = ?
          `, [tripId]);

          events.push({ npc_id: npcId, event: 'returned_home' });
        } else if (day >= returnDepartureDay) {
          await db.run(`
            UPDATE npc_locations
            SET current_type = 'road',
                current_id = ?,
                travel_status = 'traveling'
            WHERE npc_id = ?
          `, [returnRoute.id, npcId]);

          await db.run(`
            UPDATE npc_trips
            SET trip_status = 'returning'
            WHERE id = ?
          `, [tripId]);

          events.push({ npc_id: npcId, event: 'returning' });
        }
      } else if (status === 'returning' && day >= returnDay) {
        await db.run(`
          UPDATE npc_locations
          SET current_type = home_type,
              current_id = home_id,
              travel_status = 'home'
          WHERE npc_id = ?
        `, [npcId]);

        await db.run(`
          UPDATE npc_trips
          SET trip_status = 'completed'
          WHERE id = ?
        `, [tripId]);

        events.push({ npc_id: npcId, event: 'returned_home' });
      }
    }

    await db.run(`
      UPDATE npc_trips
      SET trip_status = 'cancelled'
      WHERE trip_status IN ('outbound', 'visiting', 'returning')
        AND npc_id IN (
          SELECT id FROM npcs WHERE alive = 0
        )
    `);

    return events;
  }
}

async function simulateDayInternal(db, day) {
  if (!Number.isInteger(day) || day < 1) {
    throw new Error('Некорректный игровой день');
  }

  return {
    day,
    travel: await processTripsInternal(db, day)
  };
}

async function advanceWorldDayInternal(db) {
  await db.run(`
    UPDATE world_state
    SET value = CAST(value AS INTEGER) + 1
    WHERE key = 'world_day'
  `);

  const dayRows = await db.query(`
    SELECT value FROM world_state WHERE key = 'world_day'
  `);

  if (!dayRows.length) {
    throw new Error('Не найден world_day');
  }

  const day = Number(dayRows[0].value);

  const lastRows = await db.query(`
    SELECT value FROM world_state
    WHERE key = 'last_npc_simulation_day'
  `);

  if (!lastRows.length) {
    throw new Error(
      'Не найден last_npc_simulation_day. ' +
      'Сначала выполни миграцию путешествий.'
    );
  }

  const lastDay = Number(lastRows[0].value);

  if (!Number.isSafeInteger(day) || day < 1) {
    throw new Error('Повреждён игровой календарь');
  }

  if (!Number.isSafeInteger(lastDay) || lastDay < 0) {
    throw new Error('Повреждён счётчик симуляции NPC');
  }

  if (lastDay > day) {
    throw new Error('Счётчик симуляции NPC опережает игровой день');
  }

  for (let simulationDay = lastDay + 1; simulationDay <= day; simulationDay++) {
    await simulateDayInternal(db, simulationDay);

    await db.run(`
      UPDATE world_state SET value = ?
      WHERE key = 'last_npc_simulation_day'
    `, [String(simulationDay)]);
  }

  return day;
}

async function cultivateInternal(db, rng = Math.random, balance = GAME_BALANCE) {
  const player = await getPlayer((sql, values) => db.query(sql, values));
  const info = getCultivationInfo(player, balance);
  const cost = info.cost;

  if (info.atMaxRank) {
    return {
      message: 'Достигнута максимальная ступень текущей системы рангов.',
      cost: 0,
      success: false,
      rankUp: false,
      changed: false,
      player: {
        essence: player.essence,
        stage: player.stage,
        rank: player.rank
      }
    };
  }

  if (player.essence < cost) {
    return {
      message: info.message,
      cost,
      success: false,
      rankUp: false,
      changed: false,
      player: {
        essence: player.essence,
        stage: player.stage,
        rank: player.rank
      }
    };
  }

  const roll = Number(rng());

  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new Error('Некорректное случайное значение');
  }

  const success = roll < info.successChance;
  let stage = player.stage;
  let rank = player.rank;
  let rankUp = false;

  if (success) {
    stage += 1;

    if (stage > info.stagesPerRank) {
      stage = 1;
      rank += 1;
      rankUp = true;
    }
  }

  const essence = player.essence - cost;

  await updatePlayer(db, { essence, stage, rank });

  let message = `Ты потратил ${cost} эссенции.`;

  if (success) {
    message += '\nУспех! Ты продвинулся на следующую ступень.';
    if (rankUp) {
      message += `\nПрорыв! Теперь твой ранг: ${rank}.`;
    }
  } else {
    // В оригинале текст есть, но отдельного изменения
    // характеристики при неудаче не происходит.
    message += '\nПрогресс не достигнут. Основа немного укрепилась.';
  }

  return {
    message,
    cost,
    success,
    rankUp,
    changed: true,
    player: { essence, stage, rank }
  };
}

async function travelInternal(db, rng = Math.random) {
  const player = await getPlayer((sql, values) => db.query(sql, values));
  const locations = REGIONS[player.region];

  if (!locations) {
    throw new Error(`Неизвестный регион: ${player.region}`);
  }

  const choices = locations.filter((x) => x !== player.location);
  const pool = choices.length ? choices : locations;

  const roll = Number(rng());

  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new Error('Некорректное случайное значение');
  }

  const destination = pool[Math.floor(roll * pool.length)];
  const day = await advanceWorldDayInternal(db);

  await updatePlayer(db, { location: destination });

  return {
    destination,
    day,
    calendar: getCalendar(day)
  };
}


// ============================================================
// PATH OF GU — ATOMIC GAME ACTIONS
// ============================================================

async function withTransaction(db, action) {
  if (typeof db.transaction === 'function') {
    return db.transaction(action);
  }

  await db.run('BEGIN IMMEDIATE');

  try {
    const result = await action(db);

    await db.run('COMMIT');

    return result;
  } catch (error) {
    try {
      await db.run('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError);
    }

    throw error;
  }
}

export async function processTrips(db, day) {
  return withTransaction(
    db,
    tx => processTripsInternal(tx, day)
  );
}

export async function simulateDay(db, day) {
  return withTransaction(
    db,
    tx => simulateDayInternal(tx, day)
  );
}

export async function advanceWorldDay(db) {
  return withTransaction(
    db,
    tx => advanceWorldDayInternal(tx)
  );
}

export async function meditate(db, balance = GAME_BALANCE) {
  return withTransaction(db, async tx => {
    const player = await getPlayer((sql, values) => tx.query(sql, values));
    const result = calculateMeditation(player, balance);
    if (result.changed) await updatePlayer(tx, { essence: result.after });
    return { ...result, message: result.changed ? `Медитация восстановила ${result.recovered} эссенции. Запас: ${result.after}/${player.max_essence}.` : 'Апертура полностью заполнена.' };
  });
}

export async function cultivate(db, rng = Math.random, balance = GAME_BALANCE) {
  return withTransaction(
    db,
    tx => cultivateInternal(tx, rng, balance)
  );
}

export async function travel(db, rng = Math.random) {
  return withTransaction(
    db,
    tx => travelInternal(tx, rng)
  );
}
