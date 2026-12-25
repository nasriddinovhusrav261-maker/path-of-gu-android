// Path of Gu — Structured, player-ready profiles for ALL 75 monsters & ALL 98 Gu.
// Enriches www/data/bestiary.rank1.mjs without breaking existing draft catalog tests.

import { ALL_MONSTERS, ALL_GU } from "./bestiary.rank1.mjs";

export const BESTIARY_PROFILES_VERSION = "1.0.0";

export const MONSTER_CATEGORIES = Object.freeze([
  "Обычный зверь",
  "Духовная птица",
  "Пещерный зверь",
  "Король зверей",
  "Император зверей",
  "Мутированный зверь",
  "Опустошённый зверь",
  "Древний опустошённый зверь",
  "Незапамятный опустошённый зверь"
]);

export const QUALITY_TIERS = Object.freeze([
  "Обычное",
  "Добротное",
  "Выдающееся",
  "Редкое",
  "Совершенное",
  "Исключительное",
  "Аномальное"
]);

export const RARITY_TIERS = Object.freeze([
  "Обычная",
  "Необычная",
  "Редкая",
  "Эпическая",
  "Легендарная",
  "Мифическая"
]);

export const STAGE_NAMES = Object.freeze([
  "Начальная",
  "Средняя",
  "Верхняя",
  "Пиковая"
]);

export const RANK_POWER_SCALE = Object.freeze({
  1: { multiplier: 1, label: "×1 · Смертный уровень" },
  2: { multiplier: 3, label: "×3 · Мастер Гу" },
  3: { multiplier: 10, label: "×10 · Опытный мастер Гу" },
  4: { multiplier: 50, label: "×50 · Великий мастер Гу" },
  5: { multiplier: 200, label: "×200 · Вершина смертного пути" },
  6: { multiplier: 10000, label: "×10 000 · Бессмертный Гу" },
  7: { multiplier: 100000, label: "×100 000 · Высший бессмертный" },
  8: { multiplier: 1000000, label: "×1 000 000 · Великий бессмертный" },
  9: { multiplier: 10000000, label: "×10 000 000 · Достопочтенный" }
});

const PREVALENCE_BY_RARITY = Object.freeze({
  "Обычная": "Широко распространён",
  "Необычная": "Встречается локально в подходящей среде",
  "Редкая": "Редкий вид, трудно выследить",
  "Эпическая": "Крайне редок, единичные логова в регионе",
  "Легендарная": "Почти легендарный, известен по слухам",
  "Мифическая": "Уникальный вид на уровне мифов"
});

const THREAT_BY_RANK = Object.freeze({
  1: "Опасен для неподготовленного путника",
  2: "Опасен для одиночного мастера Гу или охотников",
  3: "Опасен для опытного отряда или окраин деревни",
  4: "Серьёзная угроза целому клану или поселению",
  5: "Угроза для крупного города и целого региона",
  6: "Катастрофа уровня бессмертных",
  7: "Способен уничтожить целые владения",
  8: "Бедствие для обширных земель",
  9: "Вершина мирового порядка"
});

const STANDING_BY_CATEGORY = Object.freeze({
  "Обычный зверь": "Рядовой представитель дикой природы",
  "Духовная птица": "Хозяин воздушных потоков и уступов",
  "Пещерный зверь": "Скрытый обитатель подземных ходов",
  "Король зверей": "Вожак стаи и местный властитель",
  "Император зверей": "Правитель огромной территории",
  "Мутированный зверь": "Аномальная особь, нарушающая баланс",
  "Опустошённый зверь": "Грозное существо бессмертного порядка",
  "Древний опустошённый зверь": "Древний владыка диких земель",
  "Незапамятный опустошённый зверь": "Пережиток незапамятных эпох"
});

const ASPECT_FOOD_MAP = Object.freeze({
  "огонь": "угли и тёплые травы",
  "вода": "чистая родниковая вода и речные моллюски",
  "лёд": "морозный мох и ледяная вода",
  "ветер": "свежие горные листья и пыльца",
  "земля": "минеральная пыль и корни",
  "металл": "железные опилки и руда",
  "кость": "костная крошка",
  "кровь": "свежая кровь зверей",
  "яд": "ядовитые грибы и железы насекомых",
  "тьма": "ночная роса и сухие личинки",
  "свет": "солнечные ягоды и нектар",
  "сила": "сырое мясо",
  "зверь": "сырое мясо и сухожилия",
  "душа": "редкие ароматные травы",
  "обман": "сладкий сок и мелкие насекомые"
});

const ASPECT_WEAKNESS_MAP = Object.freeze({
  "огонь": ["вода", "лёд"],
  "вода": ["земля", "молния"],
  "лёд": ["огонь"],
  "ветер": ["земля"],
  "земля": ["ветер", "вода"],
  "металл": ["огонь", "молния"],
  "тьма": ["свет"],
  "свет": ["тьма"],
  "яд": ["огонь", "очищение"],
  "кость": ["удар", "металл"]
});

function inferCategory(monster) {
  const raw = String(monster.category || "").toLowerCase();
  const name = String(monster.name || "").toLowerCase();
  if (raw.includes("незапамят")) return "Незапамятный опустошённый зверь";
  if (raw.includes("древн") && raw.includes("опустош")) return "Древний опустошённый зверь";
  if (raw.includes("опустош")) return "Опустошённый зверь";
  if (raw.includes("мутир")) return "Мутированный зверь";
  if (raw.includes("император")) return "Император зверей";
  if (raw.includes("корол")) return "Король зверей";
  if (raw.includes("птиц") || name.includes("ястреб") || name.includes("орёл") || name.includes("ворон") || name.includes("сова")) {
    return "Духовная птица";
  }
  if (raw.includes("пещер") || name.includes("пещер") || name.includes("крот") || name.includes("паук")) {
    return "Пещерный зверь";
  }
  if (monster.rank >= 4) return "Король зверей";
  return "Обычный зверь";
}

function normRarity(value) {
  return RARITY_TIERS.includes(value) ? value : "Обычная";
}

function inferAspects(monster) {
  if (Array.isArray(monster.aspects) && monster.aspects.length) {
    return monster.aspects.map((a) => String(a).trim().toLowerCase()).filter(Boolean);
  }
  const text = `${monster.name} ${monster.biology || ""} ${monster.combatBehavior || ""}`.toLowerCase();
  const found = [];
  for (const key of Object.keys(ASPECT_FOOD_MAP)) {
    if (text.includes(key) && !found.includes(key)) found.push(key);
  }
  return found.length ? found.slice(0, 2) : ["сила"];
}

function inferWeaknesses(aspects, rawWeaknesses) {
  const tags = new Set();
  for (const asp of aspects) {
    for (const w of ASPECT_WEAKNESS_MAP[asp] || []) tags.add(w);
  }
  if (typeof rawWeaknesses === "string" && rawWeaknesses.toLowerCase().includes("тесн")) {
    tags.add("тесные пространства");
  }
  return [...tags].slice(0, 3);
}

function inferResistances(aspects) {
  return aspects.slice(0, 2);
}

function inferRole(gu) {
  const t = `${gu.name || ""} ${gu.function || ""}`.toLowerCase();
  if (t.includes("след") || t.includes("нюх") || t.includes("зрен") || t.includes("обзор") || t.includes("слух")) return "Разведка";
  if (t.includes("щит") || t.includes("кож") || t.includes("панц") || t.includes("защит") || t.includes("брон")) return "Защита";
  if (t.includes("леч") || t.includes("исцел") || t.includes("восстан") || t.includes("жизн")) return "Лечение";
  if (t.includes("шаг") || t.includes("крыл") || t.includes("рывок") || t.includes("скор") || t.includes("прыж")) return "Передвижение";
  if (t.includes("яд") || t.includes("оглуш") || t.includes("путы") || t.includes("туман") || t.includes("обман")) return "Контроль";
  return "Атака";
}

function cleanText(val, fallback) {
  const s = String(val || "").trim();
  if (!s) return fallback;
  if (/не утвержд|требует проверк|требует видового|черновой каталог|спавн не реализован/i.test(s)) {
    return fallback;
  }
  return s;
}

function buildEnrichedGu(gu) {
  const rank = Math.max(1, Math.min(9, Number(gu.rank) || 1));
  const aspectText = String(gu.aspect || "").toLowerCase();
  const primaryAspect = Object.keys(ASPECT_FOOD_MAP).find((k) => aspectText.includes(k)) || "сила";
  const rarity = normRarity(gu.rarity);
  const role = inferRole(gu);
  const essenceCost = Math.max(4, Math.round((8 + rank * 6) * (rarity === "Обычная" ? 1 : 1.12)));

  return Object.freeze({
    id: gu.id,
    name: gu.name,
    rank,
    host: gu.host || null,
    role,
    aspect: cleanText(gu.aspect, primaryAspect),
    rarity,
    qualityRange: QUALITY_TIERS,
    description: cleanText(gu.function, `Природный червь Гу ранга ${rank} (${role.toLowerCase()}).`),
    essenceCost,
    foodType: ASPECT_FOOD_MAP[primaryAspect] || "сырое мясо",
    feedingIntervalDays: rank === 1 ? 3 : rank === 2 ? 4 : 5,
    storageDaysWithoutFood: rank === 1 ? 7 : rank === 2 ? 10 : 14,
    compatibility: Object.freeze({
      human: "Совместим при достаточном контроле и запасе эссенции",
      beast: gu.host ? `Естественный носитель: ${gu.host}` : "Требуется природная совместимость",
      monster: rank >= 2 ? "Используется как врождённый инструмент боя или выживания" : "Редко встречается у высших монстров"
    }),
    limitations: rank === 1
      ? "Умеренный расход эссенции; эффективность зависит от качества (Обычное → Аномальное)."
      : "Повышенные требования к контролю эссенции и своевременному кормлению.",
    origin: cleanText(gu.origin, "Дикий Гу, встречающийся в естественной среде обитания своего носителя.")
  });
}

function buildEnrichedMonster(m, guById) {
  const rank = Math.max(1, Math.min(9, Number(m.rank) || 1));
  const category = inferCategory(m);
  const speciesRarity = normRarity(m.speciesRarity);
  const aspects = inferAspects(m);
  const power = RANK_POWER_SCALE[rank] || RANK_POWER_SCALE[1];
  const stage = 1;
  const stageLabel = STAGE_NAMES[stage - 1];
  const linkedGu = (Array.isArray(m.guIds) ? m.guIds : [])
    .map((id) => guById.get(id))
    .filter(Boolean);

  const habitatList = Array.isArray(m.habitat) && m.habitat.length ? m.habitat : ["Горные склоны"];
  const dropsList = Array.isArray(m.drops) && m.drops.length
    ? m.drops
    : (Array.isArray(m.dossier?.potentialDrops) && m.dossier.potentialDrops.length
        ? m.dossier.potentialDrops
        : ["Шкура", "Кости", "Сухожилия"]);

  return Object.freeze({
    id: m.id,
    name: m.name,
    category,
    description: cleanText(
      m.biology,
      `Обитатель региона «${habitatList[0]}». Приспособился выживать в суровых горных условиях.`
    ),
    rank,
    powerScale: power.multiplier,
    powerLevel: power.label,
    stage,
    stageLabel,
    stageRange: STAGE_NAMES,
    quality: "Обычное",
    qualityTiers: QUALITY_TIERS,
    conditionAndPotential: rank <= 2
      ? `Здоровая особь · Потенциал роста до ранга ${rank + 1}`
      : `Зрелая особь · Стабильная основа ранга ${rank}`,
    speciesRarity,
    speciesPrevalence: PREVALENCE_BY_RARITY[speciesRarity] || "Встречается локально",
    individualRarity: "Обычная",
    individualRarityRange: RARITY_TIERS,
    individualUniqueness: category === "Обычный зверь"
      ? "Типичная особь (вожаки и мутанты отличаются размерами, поведением и Гу)"
      : "Выделяется среди сородичей силой, окрасом или редким набором Гу",
    title: category === "Обычный зверь"
      ? "Без титула (возможен титул у вожака)"
      : `${category} · ${m.name}`,
    beastStanding: STANDING_BY_CATEGORY[category] || "Рядовой представитель",
    threatScale: THREAT_BY_RANK[rank] || THREAT_BY_RANK[1],
    worldImpact: rank <= 1
      ? "Влияет на локальную экосистему, численность добычи и безопасность троп."
      : rank === 2
        ? "Удерживает собственный участок и вытесняет более слабых хищников."
        : "Формирует вокруг логова опасную зону, влияющую на маршруты охотников и торговцев.",
    aspects: Object.freeze(aspects),
    weaknesses: Object.freeze(inferWeaknesses(aspects, m.dossier?.weaknesses)),
    resistances: Object.freeze(inferResistances(aspects)),
    guIds: Object.freeze(Array.isArray(m.guIds) ? [...m.guIds] : []),
    linkedAbilities: Object.freeze(
      linkedGu.length
        ? linkedGu.map((g) => `${g.name} (${g.role})`)
        : [`Инстинкты вида (${aspects.join(", ")})`]
    ),
    behavior: cleanText(m.combatBehavior, "Действует осторожно, оценивает силу противника и защищает свою территорию."),
    temperamentAndInstincts: cleanText(
      m.reproductionAndSocial,
      "Соблюдает осторожность, при тяжёлых ранах стремится скрыться в укрытии."
    ),
    habitat: Object.freeze(habitatList),
    diet: cleanText(m.diet, "Питается добычей своей среды обитания"),
    drops: Object.freeze(dropsList)
  });
}

export const ENRICHED_GU = Object.freeze(ALL_GU.map(buildEnrichedGu));
const guById = new Map(ENRICHED_GU.map((g) => [g.id, g]));

export const ENRICHED_MONSTERS = Object.freeze(ALL_MONSTERS.map((m) => buildEnrichedMonster(m, guById)));
const monsterById = new Map(ENRICHED_MONSTERS.map((m) => [m.id, m]));

export function getEnrichedMonster(id) {
  return monsterById.get(id) || null;
}

export function getEnrichedGu(id) {
  return guById.get(id) || null;
}
