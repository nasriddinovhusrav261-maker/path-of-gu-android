// Centralized, versioned game balance defaults.
// Gameplay rules must read from this module instead of defining numbers in UI.
export const GAME_BALANCE_VERSION = 1;

export const GAME_BALANCE = Object.freeze({
  progression: Object.freeze({
    maxRank: 9
  }),
  cultivation: Object.freeze({
    // Chance is stored as a ratio: 0.65 = 65%.
    successChance: 0.65,
    baseCost: 12,
    rankCost: 7,
    stageCost: 3,
    stagesPerRank: 4,
    meditationRecovery: 10
  })
});

export function validateGameBalance(balance = GAME_BALANCE) {
  const progression = balance?.progression;
  const maxRank = Number(progression?.maxRank);
  if (!Number.isSafeInteger(maxRank) || maxRank < 1 || maxRank > 9) {
    throw new Error('Максимальный ранг должен быть от 1 до 9');
  }

  const rules = balance?.cultivation;
  if (!rules) throw new Error('Отсутствуют настройки культивации');

  const chance = Number(rules.successChance);
  if (!Number.isFinite(chance) || chance < 0 || chance > 1) {
    throw new Error('Шанс успеха должен находиться в диапазоне от 0 до 1');
  }

  for (const key of ['baseCost', 'rankCost', 'stageCost', 'stagesPerRank']) {
    const value = Number(rules[key]);
    if (!Number.isSafeInteger(value) || value < (key === 'stagesPerRank' ? 1 : 0)) {
      throw new Error(`Некорректная настройка баланса: ${key}`);
    }
  }
  if (typeof rules.meditationRecovery !== 'number' || !Number.isSafeInteger(rules.meditationRecovery) || rules.meditationRecovery < 1) throw new Error('Некорректное восстановление медитации');
  return true;
}
