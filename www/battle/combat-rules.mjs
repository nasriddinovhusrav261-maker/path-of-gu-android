// Path of Gu — Unified Combat Rules & Bestiary / Equipment / Rarity Integration
// Pure ESM module designed to plug directly into www/battle/engine.mjs without mutating state.

export const COMBAT_RULES_VERSION = "0.1.0";

export const RANK_MULTIPLIERS = Object.freeze({
  1: 1,
  2: 3,
  3: 10,
  4: 50,
  5: 200,
  6: 10000,
  7: 100000,
  8: 1000000,
  9: 10000000
});

export const STAGE_LABELS = Object.freeze({
  1: "Начальная",
  2: "Средняя",
  3: "Верхняя",
  4: "Пиковая"
});

export const STAGE_MULTIPLIERS = Object.freeze({
  1: 1.0,
  2: 1.12,
  3: 1.25,
  4: 1.4
});

export const QUALITY_LABELS = Object.freeze({
  1: "Повреждённое",
  2: "Низкое",
  3: "Обычное",
  4: "Хорошее",
  5: "Отличное",
  6: "Превосходное",
  7: "Совершенное"
});

export const QUALITY_MULTIPLIERS = Object.freeze({
  1: 0.72,
  2: 0.86,
  3: 1.0,
  4: 1.12,
  5: 1.25,
  6: 1.4,
  7: 1.58
});

export const RARITY_MULTIPLIERS = Object.freeze({
  "Обычная": 1.0,
  "Необычная": 1.1,
  "Редкая": 1.22,
  "Эпическая": 1.38,
  "Легендарная": 1.58,
  "Мифическая": 1.85
});

export const ESSENCE_SHADES = Object.freeze({
  1: Object.freeze({
    material: "Зелёная медь",
    stages: Object.freeze({
      1: "Светло-зелёная",
      2: "Бледно-зелёная",
      3: "Тёмно-зелёная",
      4: "Зелёно-чёрная"
    })
  }),
  2: Object.freeze({
    material: "Красное железо",
    stages: Object.freeze({
      1: "Светло-красная",
      2: "Бледно-красная",
      3: "Тёмно-красная",
      4: "Красно-чёрная"
    })
  }),
  3: Object.freeze({
    material: "Белое серебро",
    stages: Object.freeze({
      1: "Светло-серебряная",
      2: "Бледно-серебряная",
      3: "Тёмно-серебряная",
      4: "Сияюще-белое серебро"
    })
  }),
  4: Object.freeze({
    material: "Жёлтое золото",
    stages: Object.freeze({
      1: "Светло-золотая",
      2: "Бледно-золотая",
      3: "Тёмно-золотая",
      4: "Чисто-золотая"
    })
  }),
  5: Object.freeze({
    material: "Пурпурный кристалл",
    stages: Object.freeze({
      1: "Светло-пурпурная",
      2: "Бледно-пурпурная",
      3: "Тёмно-пурпурная",
      4: "Кристально-пурпурная"
    })
  })
});

export const ASPECT_COUNTERS = Object.freeze({
  "огонь": ["лёд", "дерево", "яд"],
  "вода": ["огонь", "земля"],
  "лёд": ["ветер", "вода"],
  "ветер": ["земля", "туман"],
  "земля": ["молния", "вода"],
  "молния": ["вода", "металл"],
  "металл": ["дерево", "кость"],
  "свет": ["тьма", "обман"],
  "тьма": ["свет", "душа"],
  "яд": ["плоть", "зверь"]
});

export const DEFAULT_STATUS_MODIFIERS = Object.freeze({
  "усиление": { damageMult: 1.2 },
  "ярость": { damageMult: 1.35, defenseMult: 0.85 },
  "защита": { defenseMult: 1.35, damageTakenMult: 0.85 },
  "стойкость": { defenseMult: 1.25 },
  "ослабление": { damageMult: 0.78 },
  "ранение": { damageMult: 0.85, dodgeBonus: -0.08 },
  "пробой": { defenseMult: 0.7 },
  "истощение": { essenceCostMult: 1.3, damageMult: 0.88 }
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normRank(rank) {
  const n = Math.floor(Number(rank) || 1);
  return clamp(n, 1, 9);
}

function normStage(stage) {
  const n = Math.floor(Number(stage) || 1);
  return clamp(n, 1, 4);
}

function normQuality(quality) {
  const n = Math.floor(Number(quality) || 3);
  return clamp(n, 1, 7);
}

function normRarity(rarity) {
  return Object.prototype.hasOwnProperty.call(RARITY_MULTIPLIERS, rarity)
    ? rarity
    : "Обычная";
}

function toLowerArray(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => String(item || "").trim().toLowerCase()).filter(Boolean);
}

export function getRankMultiplier(rank) {
  return RANK_MULTIPLIERS[normRank(rank)] || 1;
}

export function getStageMultiplier(stage) {
  return STAGE_MULTIPLIERS[normStage(stage)] || 1;
}

export function getQualityMultiplier(quality) {
  return QUALITY_MULTIPLIERS[normQuality(quality)] || 1;
}

export function getRarityMultiplier(rarity) {
  return RARITY_MULTIPLIERS[normRarity(rarity)] || 1;
}

export function getEssenceInfo(rank, stage) {
  const r = normRank(rank);
  const s = normStage(stage);
  const meta = ESSENCE_SHADES[r];
  if (!meta) {
    return {
      rank: r,
      stage: s,
      material: "Бессмертная эссенция",
      shade: `Ранг ${r} · ${STAGE_LABELS[s]}`,
      fullName: `Бессмертная эссенция ранга ${r} (${STAGE_LABELS[s]})`
    };
  }
  const shade = meta.stages[s] || meta.material;
  return {
    rank: r,
    stage: s,
    material: meta.material,
    shade,
    fullName: `${shade} эссенция (${meta.material})`
  };
}

/**
 * Combined power scaling factor from rank, stage, rarity and quality.
 * - `powerScale` uses the full approved canon rank scale (1x .. 10,000,000x).
 * - `encounterScale` dampens huge rank gaps gracefully so lower ranks can still
 *   tactically fight/retreat against slightly stronger foes (e.g. Rank 1 vs Rank 2).
 */
export function getPowerScaling({
  rank = 1,
  stage = 1,
  rarity = "Обычная",
  individualRarity = null,
  quality = 3
} = {}) {
  const rMult = getRankMultiplier(rank);
  const sMult = getStageMultiplier(stage);
  const spMult = getRarityMultiplier(rarity);
  const indMult = individualRarity ? getRarityMultiplier(individualRarity) : 1.0;
  // Blend species & individual rarity without exploding into absurd multipliers
  const rarityMult = spMult * (1 + (indMult - 1) * 0.65);
  const qMult = getQualityMultiplier(quality);

  return {
    rankMultiplier: rMult,
    stageMultiplier: sMult,
    rarityMultiplier: Number(rarityMult.toFixed(3)),
    qualityMultiplier: qMult,
    totalMultiplier: Number((rMult * sMult * rarityMult * qMult).toFixed(3))
  };
}

/**
 * Computes aggregated bonuses from equipped items.
 * Slots supported: rightHand, leftHand, outfit, amulet, artifact, rings (up to 10).
 * Items with durability === 0 lose combat effectiveness (broken).
 */
export function computeEquipmentBonuses(equipment = []) {
  const items = Array.isArray(equipment) ? equipment : Object.values(equipment || {}).flat();
  const totals = {
    attack: 0,
    guPower: 0,
    defense: 0,
    maxHealth: 0,
    maxEssence: 0,
    essenceCostReduction: 0,
    dodgeChance: 0,
    critChance: 0,
    speed: 0,
    stats: {
      strength: 0,
      agility: 0,
      constitution: 0,
      intelligence: 0,
      perception: 0,
      spirit: 0,
      luck: 0
    },
    aspectResist: {},
    aspectBonus: {},
    activeBuffs: [],
    brokenItems: []
  };

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const name = item.name || item.id || "Предмет";

    if (item.durability != null && Number(item.durability) <= 0) {
      totals.brokenItems.push(name);
      continue;
    }

    const qMult = getQualityMultiplier(item.quality ?? 3);
    const rMult = getRarityMultiplier(item.rarity ?? "Обычная");
    const rankBonus = 1 + (normRank(item.rank ?? 1) - 1) * 0.35;
    // Worn items below 25% durability operate at 80% effectiveness
    const wearMult = item.durability != null && item.maxDurability > 0 && item.durability / item.maxDurability < 0.25
      ? 0.8
      : 1.0;

    const scale = qMult * rMult * rankBonus * wearMult;
    const bonuses = item.bonuses || item;

    totals.attack += Math.round((Number(bonuses.attack) || 0) * scale);
    totals.guPower += Math.round((Number(bonuses.guPower) || 0) * scale);
    totals.defense += Math.round((Number(bonuses.defense) || 0) * scale);
    totals.maxHealth += Math.round((Number(bonuses.maxHealth) || 0) * scale);
    totals.maxEssence += Math.round((Number(bonuses.maxEssence) || 0) * scale);
    totals.speed += Math.round((Number(bonuses.speed) || 0) * scale);
    totals.essenceCostReduction += (Number(bonuses.essenceCostReduction) || 0) * qMult;
    totals.dodgeChance += Number(bonuses.dodgeChance) || 0;
    totals.critChance += Number(bonuses.critChance) || 0;

    if (bonuses.stats && typeof bonuses.stats === "object") {
      for (const key of Object.keys(totals.stats)) {
        totals.stats[key] += Math.round((Number(bonuses.stats[key]) || 0) * Math.min(scale, 2.5));
      }
    }

    if (bonuses.aspectResist && typeof bonuses.aspectResist === "object") {
      for (const [asp, val] of Object.entries(bonuses.aspectResist)) {
        const k = asp.toLowerCase();
        totals.aspectResist[k] = clamp((totals.aspectResist[k] || 0) + Number(val || 0), -0.5, 0.75);
      }
    }

    if (bonuses.aspectBonus && typeof bonuses.aspectBonus === "object") {
      for (const [asp, val] of Object.entries(bonuses.aspectBonus)) {
        const k = asp.toLowerCase();
        totals.aspectBonus[k] = clamp((totals.aspectBonus[k] || 0) + Number(val || 0), -0.5, 1.0);
      }
    }

    if (Array.isArray(bonuses.buffs)) {
      for (const b of bonuses.buffs) {
        if (b && !totals.activeBuffs.includes(b)) totals.activeBuffs.push(b);
      }
    }
  }

  totals.essenceCostReduction = clamp(Number(totals.essenceCostReduction.toFixed(3)), 0, 0.45);
  totals.dodgeChance = clamp(Number(totals.dodgeChance.toFixed(3)), 0, 0.35);
  totals.critChance = clamp(Number(totals.critChance.toFixed(3)), 0, 0.4);
  return totals;
}

export function getStatusModifiers(statuses = []) {
  const result = {
    damageMult: 1,
    defenseMult: 1,
    damageTakenMult: 1,
    essenceCostMult: 1,
    dodgeBonus: 0,
    critBonus: 0
  };

  for (const status of Array.isArray(statuses) ? statuses : []) {
    const key = typeof status === "string"
      ? status.toLowerCase()
      : String(status?.name || status?.id || "").toLowerCase();
    const def = DEFAULT_STATUS_MODIFIERS[key];
    if (!def) continue;
    if (def.damageMult) result.damageMult *= def.damageMult;
    if (def.defenseMult) result.defenseMult *= def.defenseMult;
    if (def.damageTakenMult) result.damageTakenMult *= def.damageTakenMult;
    if (def.essenceCostMult) result.essenceCostMult *= def.essenceCostMult;
    if (def.dodgeBonus) result.dodgeBonus += def.dodgeBonus;
    if (def.critBonus) result.critBonus += def.critBonus;
  }

  return result;
}

export function evaluateAspectMultiplier(attackAspects = [], targetResist = {}, targetWeaknesses = [], bonusMap = {}) {
  const atk = toLowerArray(attackAspects);
  const weak = toLowerArray(targetWeaknesses);
  let mult = 1.0;
  const notes = [];

  for (const aspect of atk) {
    if (bonusMap[aspect]) {
      mult *= 1 + bonusMap[aspect];
      notes.push(`Усиление аспекта «${aspect}»`);
    }
    if (targetResist[aspect]) {
      mult *= 1 - clamp(Number(targetResist[aspect]), -0.5, 0.75);
      notes.push(`Сопротивление цели к «${aspect}»`);
    }
    if (weak.includes(aspect)) {
      mult *= 1.25;
      notes.push(`Слабость цели к «${aspect}»`);
    }
    const countered = ASPECT_COUNTERS[aspect] || [];
    if (countered.some((c) => weak.includes(c))) {
      mult *= 1.1;
    }
  }

  return {
    multiplier: clamp(Number(mult.toFixed(3)), 0.3, 2.5),
    notes
  };
}

/**
 * Generates a ready-to-use battle participant from any Bestiary dossier (BST-001..BST-075).
 * Respects separation of: rank, stage, quality (1-7), speciesRarity, individualRarity.
 */
export function createMonsterCombatant(dossier, options = {}) {
  if (!dossier || typeof dossier !== "object") {
    throw new Error("Не передано досье монстра из бестиария");
  }

  const rank = normRank(options.rank ?? dossier.rank ?? 1);
  const stage = normStage(options.stage ?? 1);
  const quality = normQuality(options.quality ?? 3);
  const speciesRarity = normRarity(dossier.speciesRarity ?? "Обычная");
  const individualRarity = normRarity(options.individualRarity ?? "Обычная");

  const scaling = getPowerScaling({
    rank,
    stage,
    rarity: speciesRarity,
    individualRarity,
    quality
  });

  // Base creature profile at Rank 1, Ordinary rarity, Quality 3
  const baseHp = 42;
  const baseAttack = 9;
  const baseDefense = 5;
  const baseEssence = 35;

  const maxHealth = Math.round(baseHp * scaling.totalMultiplier);
  const maxEssence = Math.round(baseEssence * scaling.rankMultiplier * scaling.stageMultiplier);
  const attack = Math.round(baseAttack * scaling.totalMultiplier);
  const defense = Math.round(baseDefense * scaling.totalMultiplier);

  // Pick a subset of species Gu instead of dumping every possible Gu onto one specimen
  const guPool = Array.isArray(dossier.guIds) ? dossier.guIds : [];
  const maxGuCount = Math.min(guPool.length, options.maxGuCount ?? (rank >= 3 ? 3 : rank === 2 ? 2 : 1));
  const assignedGu = guPool.slice(0, Math.max(0, maxGuCount));

  return {
    id: options.instanceId || `${dossier.id}-1`,
    speciesId: dossier.id,
    name: dossier.name,
    team: options.team || "enemy",
    rank,
    stage,
    quality,
    qualityLabel: QUALITY_LABELS[quality],
    speciesRarity,
    individualRarity,
    aspects: Array.isArray(dossier.aspects) ? [...dossier.aspects] : [],
    weaknesses: Array.isArray(options.weaknesses) ? [...options.weaknesses] : [],
    resistances: options.resistances || {},
    essenceInfo: getEssenceInfo(rank, stage),
    stats: {
      strength: Math.round(8 * Math.sqrt(scaling.rankMultiplier) * scaling.stageMultiplier),
      agility: Math.round(8 * Math.sqrt(scaling.rankMultiplier) * scaling.stageMultiplier),
      constitution: Math.round(8 * Math.sqrt(scaling.rankMultiplier) * scaling.stageMultiplier),
      intelligence: Math.round(5 * Math.sqrt(scaling.rankMultiplier)),
      perception: Math.round(7 * Math.sqrt(scaling.rankMultiplier)),
      spirit: Math.round(7 * Math.sqrt(scaling.rankMultiplier) * scaling.stageMultiplier),
      luck: 5
    },
    resources: {
      health: maxHealth,
      maxHealth,
      essence: maxEssence,
      maxEssence
    },
    combat: {
      baseAttack: attack,
      baseDefense: defense
    },
    gu: assignedGu,
    equipment: [],
    statuses: []
  };
}

/**
 * Converts a Gu dossier (GU-001..GU-098) into a combat activation definition
 * usable with battle/engine.mjs evaluateGuActivation / resolveCombatExchange.
 */
export function createGuCombatDefinition(guDossier, options = {}) {
  if (!guDossier || typeof guDossier !== "object") {
    throw new Error("Не передано досье Гу");
  }
  const rank = normRank(options.rank ?? guDossier.rank ?? 1);
  const quality = normQuality(options.quality ?? 3);
  const rarity = normRarity(options.rarity ?? guDossier.rarity ?? "Обычная");
  const rMult = getRankMultiplier(rank);
  const qMult = getQualityMultiplier(quality);
  const rarMult = getRarityMultiplier(rarity);

  const essenceCost = Math.max(4, Math.round((8 + rank * 6) * (0.92 + (rarity === "Обычная" ? 0 : 0.12))));
  const baseDamage = Math.round(14 * rMult * qMult * rarMult);

  return {
    id: guDossier.id,
    name: guDossier.name,
    rank,
    quality,
    rarity,
    kind: options.kind || "attack",
    aspects: Array.isArray(guDossier.aspects)
      ? [...guDossier.aspects]
      : (guDossier.aspect ? [guDossier.aspect] : []),
    costs: { essence: essenceCost },
    baseDamage,
    maxDistance: options.maxDistance ?? (rank >= 3 ? 6 : 4)
  };
}

/**
 * Core damage formula. Transparent, deterministic (when rng is injected),
 * and returns a full breakdown for battle logs and UI tooltips.
 */
export function calculateDamage({
  attacker,
  defender,
  gu = null,
  actionType = "basic",
  rng = Math.random
} = {}) {
  if (!attacker || !defender) {
    throw new Error("Для расчёта урона нужны атакующий и цель");
  }

  const atkEquip = computeEquipmentBonuses(attacker.equipment);
  const defEquip = computeEquipmentBonuses(defender.equipment);
  const atkStatus = getStatusModifiers(attacker.statuses);
  const defStatus = getStatusModifiers(defender.statuses);

  const atkRank = normRank(attacker.rank ?? 1);
  const atkStage = normStage(attacker.stage ?? 1);
  const defRank = normRank(defender.rank ?? 1);

  const atkStats = attacker.stats || {};
  const defStats = defender.stats || {};

  const strength = (Number(atkStats.strength) || 10) + atkEquip.stats.strength;
  const spirit = (Number(atkStats.spirit) || 10) + atkEquip.stats.spirit;
  const agility = (Number(atkStats.agility) || 10) + atkEquip.stats.agility;
  const luck = (Number(atkStats.luck) || 5) + atkEquip.stats.luck;

  const defAgility = (Number(defStats.agility) || 10) + defEquip.stats.agility;
  const defConstitution = (Number(defStats.constitution) || 10) + defEquip.stats.constitution;

  // Dodge check (bounded so high agility feels rewarding but never breaks combat)
  const dodgeChance = clamp(
    0.04 + (defAgility - agility) * 0.012 + defEquip.dodgeChance + defStatus.dodgeBonus,
    0.02,
    0.42
  );
  const dodgeRoll = Number(rng());
  if (dodgeRoll < dodgeChance) {
    return {
      dodged: true,
      critical: false,
      rawDamage: 0,
      mitigatedDamage: 0,
      finalDamage: 0,
      dodgeChance: Number(dodgeChance.toFixed(3)),
      critChance: 0,
      aspectMultiplier: 1,
      essenceCost: gu ? Math.max(1, Math.round((gu.costs?.essence || 0) * (1 - atkEquip.essenceCostReduction) * atkStatus.essenceCostMult)) : 0,
      notes: ["Цель уклонилась от удара"]
    };
  }

  // Base offense: monster direct baseAttack OR player stat + weapon/Gu
  const rankFactor = getRankMultiplier(atkRank) * getStageMultiplier(atkStage);
  const isGu = Boolean(gu) || actionType === "gu";
  const baseStat = isGu
    ? (spirit * 1.15 + atkEquip.guPower + (Number(gu?.baseDamage) || 0))
    : ((Number(attacker.combat?.baseAttack) || (strength * 1.1)) + atkEquip.attack);

  // Rarity & quality scaling for attacker (creatures/items)
  const rarityMult = getRarityMultiplier(attacker.speciesRarity ?? "Обычная")
    * (1 + (getRarityMultiplier(attacker.individualRarity ?? "Обычная") - 1) * 0.65);
  const qualityMult = getQualityMultiplier(attacker.quality ?? 3);

  const rawOffense = (attacker.combat?.baseAttack && !isGu
    ? baseStat
    : baseStat * Math.sqrt(rankFactor) * rarityMult * qualityMult)
    * atkStatus.damageMult;

  // Aspect resistance / weakness / bonus
  const attackAspects = isGu
    ? (gu?.aspects || attacker.aspects || [])
    : (attacker.aspects || []);
  const aspectInfo = evaluateAspectMultiplier(
    attackAspects,
    { ...(defender.resistances || {}), ...defEquip.aspectResist },
    defender.weaknesses || [],
    atkEquip.aspectBonus
  );

  // Critical hit check
  const critChance = clamp(
    0.06 + (luck * 0.008) + atkEquip.critChance + atkStatus.critBonus,
    0.03,
    0.45
  );
  const critRoll = Number(rng());
  const critical = critRoll < critChance;
  const critMult = critical ? 1.5 : 1.0;

  // Small controlled variance: 0.90 .. 1.10
  const varianceRoll = Number(rng());
  const variance = 0.9 + clamp(varianceRoll, 0, 0.9999) * 0.2;

  const rawDamage = rawOffense * aspectInfo.multiplier * critMult * variance;

  // Defense with diminishing returns so armor always helps without granting total immunity
  const totalDefense = ((Number(defender.combat?.baseDefense) || (defConstitution * 0.7)) + defEquip.defense)
    * defStatus.defenseMult;
  const defenseConstant = 32 * getRankMultiplier(defRank);
  const mitigationRatio = totalDefense > 0 ? totalDefense / (totalDefense + defenseConstant) : 0;

  const mitigated = rawDamage * (1 - mitigationRatio) * defStatus.damageTakenMult;
  const finalDamage = Math.max(1, Math.round(mitigated));

  const essenceCost = gu
    ? Math.max(
        1,
        Math.round(
          (Number(gu.costs?.essence) || 0)
          * (1 - atkEquip.essenceCostReduction)
          * atkStatus.essenceCostMult
        )
      )
    : 0;

  const notes = [...aspectInfo.notes];
  if (critical) notes.push("Критический удар!");
  if (atkEquip.brokenItems.length) {
    notes.push(`Сломано снаряжение: ${atkEquip.brokenItems.join(", ")}`);
  }

  return {
    dodged: false,
    critical,
    rawDamage: Math.round(rawDamage),
    mitigatedDamage: Math.round(rawDamage - finalDamage),
    finalDamage,
    mitigationPercent: Math.round(mitigationRatio * 100),
    dodgeChance: Number(dodgeChance.toFixed(3)),
    critChance: Number(critChance.toFixed(3)),
    aspectMultiplier: aspectInfo.multiplier,
    essenceCost,
    notes
  };
}

/**
 * High-level single exchange returning engine.mjs-compatible effect array.
 */
export function resolveCombatExchange({ attacker, defender, gu = null, rng = Math.random } = {}) {
  const result = calculateDamage({ attacker, defender, gu, actionType: gu ? "gu" : "basic", rng });
  const effects = [];

  if (result.essenceCost > 0) {
    effects.push({
      type: "resource_delta",
      participantId: attacker.id,
      resource: "essence",
      delta: -result.essenceCost
    });
  }

  if (!result.dodged && result.finalDamage > 0) {
    effects.push({
      type: "resource_delta",
      participantId: defender.id,
      resource: "health",
      delta: -result.finalDamage
    });
  }

  const label = gu ? `«${gu.name}»` : "Обычная атака";
  const summary = result.dodged
    ? `${attacker.name} применяет ${label}, но ${defender.name} уклоняется.`
    : `${attacker.name} применяет ${label} и наносит ${defender.name} ${result.finalDamage} урона${result.critical ? " (крит)" : ""}.`;

  return {
    ...result,
    summary,
    effects
  };
}
