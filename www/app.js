(() => {
"use strict";

// Initialize navigation before any event handler can call it.
const navigationStack = [];
const elements = {
  title: document.getElementById("view-title"),
  description: document.getElementById("view-description"),
  actions: document.getElementById("scene-actions"),
  log: document.getElementById("log-message"),
  activity: document.getElementById("activity-text"),
  kicker: document.getElementById("page-kicker"),
  category: document.getElementById("page-category"),
  back: document.getElementById("page-back")
};

const screens = {
  home: {
    title: "Рынок трёх дорог",
    kicker: "ВОСТОЧНЫЕ РАВНИНЫ",
    category: "МИР ПРОДОЛЖАЕТ ЖИТЬ",
    description: "Торговые ряды пробуждаются с первыми лучами солнца.",
    activity: "Мир продолжает жить своей жизнью.",
    actions: [["Осмотреть рынок", "primary"], ["Поговорить с торговцами", ""], ["Исследовать окрестности", ""]]
  },
  character: {
    title: "Досье персонажа",
    kicker: "ЛИЧНОЕ ДЕЛО КУЛЬТИВАТОРА",
    category: "ПРОИСХОЖДЕНИЕ · СОСТОЯНИЕ · ХАРАКТЕРИСТИКИ",
    description: "Личные сведения, семья, талант, ранг, физическое состояние и подтверждённые характеристики.",
    activity: "Данные персонажа загружаются из текущего сохранения.",
    actions: []
  },
  cultivation: {
    title: "Путь культивации",
    kicker: "РАЗВИТИЕ КУЛЬТИВАТОРА",
    category: "АПЕРТУРА И ПЕРВОБЫТНОЕ МОРЕ",
    description: "Ранг, ступень, первобытная сущность, методы культивации и прорывы.",
    activity: "Состояние культивации загружается из игрового сохранения.",
    actions: [["Изучить культивацию", "primary"]]
  },
  gu: {
    title: "Управление Гу",
    kicker: "ГУ-ЧЕРВИ",
    category: "АПЕРТУРА · КОРМЛЕНИЕ · СОЧЕТАНИЯ",
    description: "Активные Гу, хранение в апертуре, кормление, свойства и сочетания.",
    activity: "Управление Гу — отдельная игровая система.",
    actions: [["Открыть управление Gu", "primary"]]
  },
  inventory: {
    title: "Инвентарь",
    kicker: "ЛИЧНОЕ ИМУЩЕСТВО",
    category: "ПРЕДМЕТЫ И МАТЕРИАЛЫ",
    description: "Ресурсы, материалы, расходуемые предметы, находки и сокровища.",
    activity: "Содержимое инвентаря будет отображаться из игрового сохранения.",
    actions: [["Просмотреть предметы", "primary"]]
  },
  construction: {
    title: "Строительство",
    kicker: "ВЛАДЕНИЯ И ЗЕМЛЯ",
    category: "ЗДАНИЯ · УЧАСТКИ · МАСТЕРСКИЕ",
    description: "Участки, жильё, мастерские, защитные сооружения и развитие владений.",
    activity: "Строительство — отдельная игровая система в разработке.",
    actions: [["Изучить строительство", "primary"]]
  },
  map: {
    title: "Карта мира",
    kicker: "ВОСТОЧНЫЕ РАВНИНЫ",
    category: "ТЕРРИТОРИИ И ОТКРЫТИЯ",
    description: "Известные земли, поселения, дороги, природные области и скрытые места.",
    activity: "Карта мира пока не подключена.",
    actions: [["Исследовать карту", "primary"]]
  },
  journal: {
    title: "Журнал",
    kicker: "ЛЕТОПИСЬ ПУТЕШЕСТВЕННИКА",
    category: "ЗАДАНИЯ · СОБЫТИЯ · ОТКРЫТИЯ",
    description: "Задания, события, путешествия, открытия, расследования и история персонажа.",
    activity: "Записи журнала пока не подключены.",
    actions: [["Открыть записи", "primary"]]
  },
  clan: {
    title: "Семья и клан",
    kicker: "РОД И НАСЛЕДИЕ",
    category: "ЧЛЕНЫ СЕМЬИ · ТЕРРИТОРИЯ · ФИНАНСЫ",
    description: "Родственные связи, члены семьи, имущество, земли и развитие клана.",
    activity: "Система семьи и клана находится в разработке.",
    actions: [["Изучить семью и клан", "primary"]]
  },
  settings: {
    title: "Настройки",
    kicker: "ПАРАМЕТРЫ ИГРЫ",
    category: "ИНТЕРФЕЙС И УПРАВЛЕНИЕ",
    description: "Параметры интерфейса, звука, языка и управления.",
    activity: "Настройки пока находятся в разработке.",
    actions: [["Открыть настройки", "primary"]]
  },
  skills: {
    title: "Навыки",
    kicker: "ОПЫТ И МАСТЕРСТВО",
    category: "БОЕВЫЕ · ИССЛЕДОВАТЕЛЬСКИЕ · ВСПОМОГАТЕЛЬНЫЕ",
    description: "Навыки персонажа, освоенные приёмы, знания и профессиональные умения.",
    activity: "Система навыков пока не подключена.",
    actions: [["Изучить навыки", "primary"]]
  },
  professions: {
    title: "Профессии",
    kicker: "ЗАНЯТИЯ И РЕМЕСЛО",
    category: "ДОБЫЧА · СОЗДАНИЕ · ИССЛЕДОВАНИЯ",
    description: "Профессии, уровни мастерства, ремесло, добыча ресурсов и исследования.",
    activity: "Профессии — прототип раздела.",
    actions: [["Посмотреть профессии", "primary"]]
  },
  collection: {
    title: "Коллекция Гу",
    kicker: "ЗНАНИЯ О ГУ",
    category: "КАТАЛОГ ОБНАРУЖЕННЫХ ВИДОВ",
    description: "Известные Гу, их происхождение, свойства, редкость и обнаруженные разновидности.",
    activity: "Коллекция пока не подключена.",
    actions: [["Открыть коллекцию", "primary"]]
  },
  battle: {
    title: "Сражения",
    kicker: "ПОДГОТОВКА К СТОЛКНОВЕНИЮ",
    category: "ГУ · ТАКТИКА · ОКРУЖЕНИЕ",
    description: "Подготовка, выбор Гу, тактические решения и ход боевого столкновения.",
    activity: "Боевая система будет подключена отдельным этапом.",
    actions: [["Подготовиться к сражению", "primary"]]
  },
  shop: {
    title: "Торговля",
    kicker: "РЫНОК И ОБМЕН",
    category: "ТОВАРЫ · ЦЕНЫ · ТОРГОВЦЫ",
    description: "Торговые лавки, товары, цены, сделки и обмен ресурсами.",
    activity: "Торговая система пока не подключена.",
    actions: [["Посмотреть товары", "primary"]]
  },
  npcs: {
    title: "Мир и NPC",
    kicker: "ЖИТЕЛИ ЖИВОГО МИРА",
    category: "ЛЮДИ · СЕМЬИ · ОРГАНИЗАЦИИ",
    description: "Жители мира, персонажи, семьи, организации, отношения и события.",
    activity: "Система мира и NPC будет подключена позднее.",
    actions: [["Изучить окружение", "primary"]]
  },
  travel: {
    title: "Путешествия",
    kicker: "ДОРОГИ И МАРШРУТЫ",
    category: "ПЕРЕМЕЩЕНИЕ И ИССЛЕДОВАНИЕ",
    description: "Маршруты, перемещение между территориями, исследования и путешествия.",
    activity: "Здесь отображаются доступные направления и сведения о пути.",
    actions: [["Изучить маршруты", "primary"]]
  }
};

Object.assign(screens, {
  equipment: {
    title: "Экипировка",
    kicker: "СНАРЯЖЕНИЕ КУЛЬТИВАТОРА",
    category: "ПРЕДМЕТЫ И СНАРЯЖЕНИЕ",
    description: "Оружие, одежда, артефакты и другие предметы экипировки.",
    activity: "Система экипировки пока не подключена.",
    actions: [["Открыть слоты экипировки", "primary"]]
  },
  encyclopedia: {
    title: "Энциклопедия",
    kicker: "ЗНАНИЯ О МИРЕ",
    category: "СОБРАННЫЕ СВЕДЕНИЯ",
    description: "Записи о существах, Гу, материалах, техниках и явлениях мира.",
    activity: "Энциклопедическая база пока не подключена.",
    actions: [["Открыть записи", "primary"]]
  },
  chronicle: {
    title: "Летопись",
    kicker: "ХОД ИСТОРИИ",
    category: "СОБЫТИЯ МИРА",
    description: "История мира, значимые события и последствия решений.",
    activity: "Система летописи пока не подключена.",
    actions: [["Посмотреть события", "primary"]]
  },
  assistant: {
    title: "Ещё",
    kicker: "ДОПОЛНИТЕЛЬНЫЕ СИСТЕМЫ",
    category: "СПРАВОЧНИКИ · ИСТОРИЯ · УПРАВЛЕНИЕ",
    description: "Дополнительные разделы мира. Основные игровые действия остаются на главной панели.",
    activity: "Выбери дополнительный раздел. Недоступные системы будут обозначены честно, без имитации работающих функций.",
    actions: []
  }
});

const actionResponses = {
  "Осмотреть рынок": "Ты осматриваешь торговые ряды. Видны кузница, лавка травника и несколько торговцев.",
  "Поговорить с торговцами": "Торговцы заняты подготовкой лавок. Некоторые готовы начать разговор.",
  "Исследовать окрестности": "За торговыми рядами находятся дороги, ведущие к ближайшим поселениям.",
  "Посмотреть характеристики": "Досье персонажа содержит основные сведения. Подробные характеристики загружаются из игрового сохранения.",
  "Изучить культивацию": "Открой сведения о ранге, ступени и первобытной сущности персонажа.",
  "Открыть управление Gu": "Раздел управления Гу подготовлен. Игровые данные пока не подключены.",
  "Просмотреть предметы": "Инвентарь подготовлен как отдельная страница. Предметы загружаются из игрового сохранения.",
  "Изучить строительство": "Здесь можно будет управлять участками, зданиями, материалами и владениями.",
  "Исследовать карту": "Карта мира будет показывать известные территории и места, которые предстоит открыть.",
  "Открыть записи": "В журнале будут храниться задания, события, открытия и история путешествий.",
  "Изучить семью и клан": "Здесь появится управление членами семьи, имуществом и развитием клана.",
  "Открыть настройки": "Настройки пока находятся в разработке.",
  "Изучить навыки": "Навыки персонажа будут подключены к системе развития.",
  "Посмотреть профессии": "Здесь появятся профессии, уровни мастерства и профессиональные достижения.",
  "Открыть коллекцию": "Коллекция Гу будет содержать сведения об обнаруженных разновидностях.",
  "Подготовиться к сражению": "Система сражений будет использовать Гу, тактику, окружение и последовательность действий.",
  "Посмотреть товары": "Торговые товары и цены будут загружаться из игровой системы.",
  "Изучить окружение": "Здесь появятся сведения о жителях, NPC и происходящих событиях.",
  "Изучить маршруты": "Маршруты и путешествия будут связаны с картой и симуляцией мира."
};

function showLog(message, silent = false) {
  if (typeof window.addChronicleEntry === "function") {
    window.addChronicleEntry(message, silent);
  }
}

function addSceneButton(label, primary = false) {
  const button = document.createElement("button");
  button.className = primary ? "action-button primary" : "action-button";
  button.textContent = label;
  button.dataset.action = label;
  elements.actions.appendChild(button);
}

function gameAction(action) {
  showLog(actionResponses[action] || "Это действие пока не подключено к игровой системе.", false);
}

// Обработка действий всех динамически создаваемых кнопок.
elements.actions.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || !elements.actions.contains(button)) return;

  if (button.dataset.rootScreen) {
    setScreen(button.dataset.rootScreen);
    return;
  }

  if (button.dataset.subscreen) {
    navigateTo(button.dataset.subscreen);
    return;
  }

  if (button.dataset.action) {
    gameAction(button.dataset.action);
  }
});



const sectionNavigation = {
  character: ["Основные сведения", "Душа", "Апертура", "Тело", "Внешность", "Характеристики"],
  cultivation: ["Состояние культивации", "Методы", "Ступени и ранги", "Подготовка", "Прорыв", "Восстановление"],
  collection: ["Известные Гу", "Открытия", "Записи коллекции"],
  gu: ["Гу в апертуре", "Активные Гу", "Кормление", "Подчинение", "Слияние", "Боевые комбинации"],
  equipment: ["Слоты экипировки", "Оружие", "Одежда", "Аксессуары", "Артефакты"],
  encyclopedia: ["Гу", "Существа", "Материалы", "Техники", "Места", "Явления"],
  inventory: ["Все предметы", "Расходные предметы", "Материалы", "Особые предметы", "Хранилище"],
  map: ["Общая карта мира", "Территории", "Поселения", "Места и объекты", "Маршруты и путешествия"],
  journal: ["Задания", "Контракты", "События", "Путешествия", "Открытия", "Расследования"],
  battle: ["Подготовка", "Тактика", "Применение Гу", "Боевой инвентарь", "История сражений"],
  professions: ["Профессии", "Работа", "Рецепты и схемы", "Материалы", "Исследования"],
  clan: ["Участники", "Семья", "Территории", "Финансы", "Управление", "Отношения"],
  npcs: ["Окружение", "Знакомые", "Отношения", "Организации", "События мира"],
  construction: ["Владения", "Постройки", "Проекты", "Ресурсы", "Работники"],
  chronicle: ["История мира", "Хронология событий", "Личная история", "Архив записей"],
  settings: ["Игровые настройки", "Интерфейс", "Звук", "Уведомления", "Доступность"],
  assistant: ["Поиск", "Планирование", "Вопросы о мире", "Помощь по игре"]
};

const nestedNavigation = {
  "character.Душа": [
    ["state", "Состояние души"],
    ["stats", "Характеристики"],
    ["development", "Развитие"],
    ["soul-history", "История изменений"]
  ],
  "character.Аппертура": [
    ["state", "Состояние апертуры"],
    ["essence", "Первобытная сущность"],
    ["walls", "Стены апертуры"],
    ["aperture-history", "История изменений"]
  ],
  "character.Тело": [
    ["stats", "Физические характеристики"],
    ["features", "Особенности тела"],
    ["transformations", "Трансформации"],
    ["body-history", "История изменений"]
  ]
  ,
  "cultivation.Методы": [
    ["available", "Доступные методы"],
    ["current", "Текущий метод"],
    ["effects", "Эффекты и ограничения"],
    ["learning", "Изучение методов"]
  ],
  "cultivation.Подготовка": [
    ["conditions", "Необходимые условия"],
    ["resources", "Ресурсы"],
    ["body", "Состояние тела"],
    ["soul", "Состояние души"],
    ["aperture", "Состояние апертуры"]
  ],
  "cultivation.Прорыв": [
    ["assessment", "Оценка готовности"],
    ["requirements", "Требования"],
    ["process", "Процесс прорыва"],
    ["results", "Последствия и результаты"],
    ["history", "История попыток"]
  ],
  "cultivation.Восстановление": [
    ["essence", "Восстановление сущности"],
    ["body", "Восстановление тела"],
    ["soul", "Восстановление души"],
    ["methods", "Способы восстановления"]
  ],
  "gu.Кормление": [
    ["diet", "Пища и предпочтения"],
    ["requirements", "Потребности Гу"],
    ["schedule", "План кормления"],
    ["history", "История кормления"]
  ],
  "gu.Подчинение": [
    ["wild", "Дикие Гу"],
    ["process", "Процесс подчинения"],
    ["resistance", "Сопротивление"],
    ["history", "История подчинения"]
  ],
  "gu.Слияние": [
    ["recipes", "Известные рецепты"],
    ["requirements", "Требования"],
    ["materials", "Материалы"],
    ["process", "Процесс слияния"],
    ["history", "История слияний"]
  ],
  "gu.Боевые комбинации": [
    ["saved", "Сохранённые комбинации"],
    ["create", "Создание комбинации"],
    ["compatibility", "Совместимость Гу"],
    ["testing", "Проверка комбинаций"]
  ],
  "equipment.Оружие": [
    ["right", "Правая рука"],
    ["left", "Левая рука"],
    ["properties", "Свойства оружия"],
    ["weapon-repair", "Ремонт и улучшение"]
  ],
  "equipment.Одежда": [
    ["upper", "Верхняя одежда"],
    ["lower", "Нижняя одежда"],
    ["defense", "Защитные свойства"],
    ["clothing-repair", "Ремонт и улучшение"]
  ],
  "equipment.Аксессуары": [
    ["amulets", "Амулеты"],
    ["rings", "Кольца"],
    ["other", "Другие аксессуары"]
  ],
  "equipment.Артефакты": [
    ["equipped", "Установленные артефакты"],
    ["properties", "Особые свойства"],
    ["activation", "Активация"],
    ["repair", "Обслуживание"]
  ],
  "map.Территории": [
    ["states", "Государства и империи"],
    ["regions", "Регионы"],
    ["borders", "Границы"],
    ["control", "Контроль территорий"]
  ],
  "map.Поселения": [
    ["cities", "Города"],
    ["villages", "Деревни"],
    ["districts", "Районы"],
    ["facilities", "Объекты поселений"]
  ],
  "map.Места и объекты": [
    ["known", "Известные места"],
    ["discovered", "Обнаруженные места"],
    ["resources", "Ресурсные объекты"],
    ["danger", "Опасные территории"]
  ],
  "map.Маршруты и путешествия": [
    ["routes", "Известные маршруты"],
    ["journey", "Текущее путешествие"],
    ["transport", "Способы передвижения"],
    ["risks", "Опасности пути"]
  ],
  "battle.Подготовка": [
    ["opponent", "Противник"],
    ["scouting", "Разведка"],
    ["equipment", "Экипировка"],
    ["resources", "Боевые ресурсы"]
  ],
  "battle.Тактика": [
    ["plans", "Боевые планы"],
    ["positioning", "Позиционирование"],
    ["environment", "Окружение"],
    ["retreat", "Отступление"]
  ],
  "battle.Применение Гу": [
    ["active", "Активные Гу"],
    ["combinations", "Комбинации"],
    ["costs", "Затраты сущности"],
    ["compatibility", "Совместимость"]
  ],
  "professions.Профессии": [
    ["active", "Мои профессии"],
    ["available", "Доступные профессии"],
    ["levels", "Уровни мастерства"],
    ["history", "Профессиональная история"]
  ],
  "professions.Работа": [
    ["current", "Текущая работа"],
    ["orders", "Заказы"],
    ["income", "Доходы"],
    ["experience", "Опыт профессии"]
  ],
  "professions.Рецепты и схемы": [
    ["known", "Известные рецепты"],
    ["blueprints", "Чертежи и схемы"],
    ["requirements", "Требования"],
    ["discovery", "Изучение рецептов"]
  ],
  "professions.Исследования": [
    ["projects", "Проекты исследований"],
    ["materials", "Материалы"],
    ["findings", "Открытия"],
    ["records", "Записи исследований"]
  ]
  ,
  "collection.Известные Гу": [
    ["discovered", "Обнаруженные Гу"],
    ["owned", "Принадлежащие мне Гу"],
    ["lost", "Утраченные Гу"],
    ["details", "Сведения о Гу"]
  ],
  "collection.Открытия": [
    ["new", "Новые открытия"],
    ["rare", "Редкие разновидности"],
    ["origins", "Происхождение"],
    ["records", "История открытий"]
  ],
  "collection.Записи коллекции": [
    ["catalog", "Каталог"],
    ["observations", "Наблюдения"],
    ["research", "Исследования"],
    ["unknown", "Неизученные сведения"]
  ],
  "encyclopedia.Гу": [
    ["species", "Виды Гу"],
    ["abilities", "Способности"],
    ["feeding", "Питание"],
    ["refinement", "Усовершенствование и слияние"]
  ],
  "encyclopedia.Существа": [
    ["species", "Виды существ"],
    ["habitats", "Места обитания"],
    ["behavior", "Поведение"],
    ["threats", "Уровни опасности"]
  ],
  "encyclopedia.Материалы": [
    ["plants", "Растения"],
    ["minerals", "Минералы"],
    ["components", "Компоненты"],
    ["properties", "Свойства материалов"]
  ],
  "encyclopedia.Техники": [
    ["cultivation", "Методы культивации"],
    ["combat", "Боевые техники"],
    ["movement", "Техники передвижения"],
    ["special", "Особые техники"]
  ],
  "encyclopedia.Места": [
    ["settlements", "Поселения"],
    ["landmarks", "Знаковые места"],
    ["secret", "Тайные места"],
    ["dangerous", "Опасные места"]
  ],
  "encyclopedia.Явления": [
    ["natural", "Природные явления"],
    ["mystical", "Мистические явления"],
    ["anomalies", "Аномалии"],
    ["historical", "Исторические явления"]
  ],
  "inventory.Все предметы": [
    ["equipment", "Экипировка"],
    ["materials", "Материалы"],
    ["consumables", "Расходные предметы"],
    ["special", "Особые предметы"]
  ],
  "inventory.Расходные предметы": [
    ["medicine", "Лекарства"],
    ["food", "Пища"],
    ["essence", "Средства восстановления"],
    ["other", "Прочие расходники"]
  ],
  "inventory.Материалы": [
    ["plants", "Растительные материалы"],
    ["minerals", "Минералы"],
    ["monster", "Материалы существ"],
    ["crafting", "Материалы производства"]
  ],
  "inventory.Хранилище": [
    ["personal", "Личное хранилище"],
    ["capacity", "Вместимость"],
    ["sorting", "Сортировка"],
    ["history", "История хранения"]
  ],
  "journal.Задания": [
    ["active", "Активные задания"],
    ["available", "Доступные задания"],
    ["completed", "Завершённые задания"],
    ["failed", "Проваленные задания"]
  ],
  "journal.Контракты": [
    ["npc", "Контракты NPC"],
    ["organizations", "Контракты организаций"],
    ["accepted", "Принятые контракты"],
    ["history", "История контрактов"]
  ],
  "journal.События": [
    ["world", "События мира"],
    ["local", "Местные события"],
    ["personal", "Личные события"],
    ["upcoming", "Предстоящие события"]
  ],
  "journal.Расследования": [
    ["active", "Текущие расследования"],
    ["clues", "Улики и сведения"],
    ["people", "Связанные лица"],
    ["conclusions", "Выводы"]
  ],
  "clan.Участники": [
    ["members", "Состав клана"],
    ["roles", "Должности"],
    ["contributions", "Вклад участников"],
    ["discipline", "Дисциплина"]
  ],
  "clan.Финансы": [
    ["treasury", "Казна"],
    ["income", "Доходы"],
    ["expenses", "Расходы"],
    ["trade", "Торговля"]
  ],
  "clan.Управление": [
    ["laws", "Правила и законы"],
    ["decisions", "Решения"],
    ["territory", "Управление территориями"],
    ["development", "Развитие владений"]
  ],
  "clan.Отношения": [
    ["alliances", "Союзы"],
    ["rivals", "Соперники"],
    ["reputation", "Репутация"],
    ["diplomacy", "Дипломатия"]
  ],
  "npcs.Окружение": [
    ["nearby", "Люди поблизости"],
    ["residents", "Местные жители"],
    ["travelers", "Путешественники"],
    ["events", "События вокруг"]
  ],
  "npcs.Знакомые": [
    ["known", "Известные персонажи"],
    ["new", "Новые знакомства"],
    ["contacts", "Полезные связи"],
    ["history", "История встреч"]
  ],
  "npcs.Отношения": [
    ["friends", "Друзья"],
    ["family", "Семейные связи"],
    ["hostile", "Враждебные отношения"],
    ["reputation", "Отношение ко мне"]
  ],
  "npcs.Организации": [
    ["clans", "Кланы"],
    ["sects", "Секты"],
    ["business", "Торговые организации"],
    ["other", "Другие организации"]
  ]
  ,
  "construction.Владения": [
    ["properties", "Мои владения"],
    ["territories", "Территории"],
    ["ownership", "Права собственности"],
    ["management", "Управление владениями"]
  ],
  "construction.Постройки": [
    ["buildings", "Существующие постройки"],
    ["facilities", "Функциональные объекты"],
    ["condition", "Состояние построек"],
    ["improvements", "Улучшения"]
  ],
  "construction.Проекты": [
    ["active", "Активные проекты"],
    ["planning", "Планирование"],
    ["requirements", "Требования и ресурсы"],
    ["history", "История строительства"]
  ],
  "construction.Ресурсы": [
    ["available", "Доступные ресурсы"],
    ["materials", "Строительные материалы"],
    ["workers", "Рабочая сила"],
    ["expenses", "Затраты"]
  ],
  "construction.Работники": [
    ["employees", "Список работников"],
    ["specialists", "Специалисты"],
    ["tasks", "Распределение задач"],
    ["payment", "Оплата труда"]
  ],
  "chronicle.История мира": [
    ["eras", "Эпохи"],
    ["civilizations", "Цивилизации"],
    ["wars", "Войны и конфликты"],
    ["discoveries", "Великие открытия"]
  ],
  "chronicle.Хронология событий": [
    ["world", "События мира"],
    ["regional", "События регионов"],
    ["local", "Местные события"],
    ["timeline", "Временная шкала"]
  ],
  "chronicle.Личная история": [
    ["life", "Жизненный путь"],
    ["achievements", "Достижения"],
    ["relationships", "Важные отношения"],
    ["transformations", "Изменения персонажа"]
  ],
  "chronicle.Архив записей": [
    ["documents", "Документы"],
    ["discoveries", "Записи открытий"],
    ["events", "Записи событий"],
    ["personal", "Личные записи"]
  ],
  "settings.Игровые настройки": [
    ["language", "Язык"],
    ["gameplay", "Игровой процесс"],
    ["difficulty", "Сложность"],
    ["world", "Настройки мира"]
  ],
  "settings.Интерфейс": [
    ["layout", "Расположение элементов"],
    ["display", "Отображение"],
    ["navigation", "Навигация"],
    ["accessibility", "Удобство использования"]
  ],
  "settings.Звук": [
    ["music", "Музыка"],
    ["effects", "Звуковые эффекты"],
    ["volume", "Громкость"]
  ],
  "settings.Уведомления": [
    ["world", "События мира"],
    ["tasks", "Задания"],
    ["social", "Социальные события"],
    ["system", "Системные уведомления"]
  ],
  "settings.Доступность": [
    ["text", "Размер текста"],
    ["contrast", "Контрастность"],
    ["motion", "Анимации"],
    ["controls", "Управление"]
  ],
  "assistant.Поиск": [
    ["places", "Поиск мест"],
    ["people", "Поиск людей"],
    ["items", "Поиск предметов"],
    ["information", "Поиск сведений"]
  ],
  "assistant.Планирование": [
    ["goals", "Цели"],
    ["routes", "Маршруты"],
    ["resources", "Планирование ресурсов"],
    ["tasks", "Планы действий"]
  ],
  "assistant.Вопросы о мире": [
    ["history", "История мира"],
    ["cultivation", "Культивация"],
    ["gu", "Знания о Гу"],
    ["people", "Персонажи и организации"]
  ],
  "assistant.Помощь по игре": [
    ["mechanics", "Игровые механики"],
    ["interface", "Навигация по игре"],
    ["tips", "Подсказки"],
    ["guide", "Руководство"]
  ]
};

function makeNavigationNode(parentId, id, title, rootId = parentId) {
  // Historical stable-ID key contains a spelling variant; keep it only for lookup.
  const oldFullId = `${parentId}.${id}`.replace("character.апертура", "character.аппертура");
  const stableIds = window.PATH_OF_GU_NAVIGATION_IDS;

  if (!stableIds || !stableIds[oldFullId]) {
    throw new Error(`Не найден постоянный ID навигации: ${oldFullId}`);
  }

  const nested = nestedNavigation[`${rootId}.${title}`] || [];

  return {
    id: stableIds[oldFullId],
    title,
    children: nested.map(([childId, childTitle]) =>
      makeNavigationNode(oldFullId, childId, childTitle, rootId)
    )
  };
}

const navigationTree = Object.fromEntries(
  Object.entries(sectionNavigation).map(([sectionId, labels]) => [
    sectionId,
    labels.map(label =>
      makeNavigationNode(
        sectionId,
        label.toLowerCase().replace(/\s+/g, "-"),
        label
      )
    )
  ])
);

// Stable IDs are looked up directly: translated labels must never determine
// whether a button opens. This also supports nested IDs with arbitrary depth.
const navigationNodes = new Map();
function indexNavigation(nodes) {
  for (const node of nodes) {
    navigationNodes.set(node.id, node);
    indexNavigation(node.children || []);
  }
}
Object.values(navigationTree).forEach(indexNavigation);

function findNavigationNode(screenId) {
  return navigationNodes.get(String(screenId)) || null;
}

function renderScreen(screenId) {
  const rootId = screenId.split(".")[0];
  const screen = screens[rootId];
  if (!screen) return;

  const node = findNavigationNode(screenId);
  if (screenId !== rootId && !node) return;

  document.body.dataset.currentScreen = screenId;

  elements.title.textContent = node ? node.title : screen.title;
  elements.description.textContent = node
    ? "Подраздел открыт. Его игровые данные будут подключены отдельно."
    : screen.description;
  elements.activity.textContent = node
    ? "Этот подраздел пока не подключён к игровой системе."
    : screen.activity;
  elements.kicker.textContent = screen.kicker;
  elements.category.textContent = node ? screen.title : screen.category;

  elements.back.hidden = screenId === "home";
  if (screenId !== "home") elements.back.textContent = "‹ Назад";

  elements.actions.replaceChildren();

  const sidebarLabel = document.getElementById("sidebar-label");
  if (sidebarLabel) {
    sidebarLabel.textContent = screenId === "home"
      ? "ДЕЙСТВИЯ"
      : node
        ? "КАТЕГОРИИ"
        : "ПОДРАЗДЕЛЫ";
  }

  const children = node ? node.children : navigationTree[screenId];

  if (screenId === "assistant" && !node) {
    const extraSections = [
      ["equipment", "Экипировка", "Слоты и надетые предметы"],
      ["journal", "Журнал", "Задания, контракты и открытия"],
      ["chronicle", "Летопись", "История персонажа и мира"],
      ["collection", "Коллекция Гу", "Известные и обнаруженные Гу"],
      ["encyclopedia", "Энциклопедия", "Существа, материалы и места"],
      ["professions", "Профессии", "Работа, ремесло и добыча"],
      ["shop", "Торговля", "Рынки и торговые предложения"],
      ["npcs", "Мир и NPC", "Жители, семьи и отношения"],
      ["clan", "Семья и клан", "Родственные связи и организация"],
      ["construction", "Строительство", "Владения и постройки"],
      ["skills", "Навыки", "Освоенные умения"],
      ["settings", "Настройки", "Интерфейс и параметры"]
    ];

    extraSections.forEach(([id, title, description]) => {
      const button = document.createElement("button");
      button.className = "action-button";
      button.textContent = title;
      button.title = description;
      button.dataset.rootScreen = id;
      elements.actions.appendChild(button);
    });
  } else if (children && children.length) {
    children.forEach(child => {
      const button = document.createElement("button");
      button.className = "action-button";
      button.textContent = child.title;
      button.dataset.subscreen = child.id;
      elements.actions.appendChild(button);
    });
  } else if (!node) {
    screen.actions.forEach(([label, style]) => {
      addSceneButton(label, style === "primary");
    });
  } else {
    // Leaf subsection: offer quick return button inside sidebar for convenience
    const backBtn = document.createElement("button");
    backBtn.className = "action-button";
    backBtn.textContent = "К списку раздела";
    backBtn.addEventListener("click", goBack);
    elements.actions.appendChild(backBtn);
  }

  if (typeof window.renderRichView === "function") {
    try {
      window.renderRichView(screenId, window.__PATH_OF_GU_STATE__ || null, node);
    } catch (error) {
      console.error("[Path of Gu] Ошибка раздела", screenId, error);
      const content = document.getElementById("rich-content");
      if (content) content.textContent = "Не удалось отобразить раздел. Данные сохранения не изменены.";
      elements.activity.textContent = "Ошибка отображения: " + (error?.message || "неизвестная ошибка");
    }
  }

  document.querySelectorAll("[data-screen]").forEach(button => {
    const active = button.dataset.screen === rootId;
    button.classList.toggle("active", active);
    if (active && button.scrollIntoView) {
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  showLog(
    screenId === "home"
      ? "Вы находитесь на рынке трёх дорог."
      : `Открыт раздел: ${node ? node.title : screen.title}.`,
    true
  );
}

function setScreen(screenId) {
  if (!screens[screenId]) return;
  navigationStack.length = 0;
  renderScreen(screenId);
}

function navigateTo(screenId) {
  if (!findNavigationNode(screenId)) return;

  const currentScreen = document.body.dataset.currentScreen || "home";
  if (screenId === currentScreen) return;

  navigationStack.push(currentScreen);
  renderScreen(screenId);
}

function goBack() {
  renderScreen(navigationStack.pop() || "home");
}

window.setScreen = setScreen;
window.goBack = goBack;

document.querySelectorAll("[data-screen]").forEach(button => {
  button.addEventListener("click", () => setScreen(button.dataset.screen));
});

document.querySelectorAll("[data-back-home]").forEach(button => {
  button.addEventListener("click", goBack);
});

document.querySelectorAll("[data-menu-action]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.menuAction;
    if (action === "continue" || action === "load-game") {
      document.getElementById("start-menu").hidden = true;
      document.getElementById("game-app").hidden = false;
      setScreen("home");
    }
    if (action === "settings") {
      document.getElementById("start-menu").hidden = true;
      document.getElementById("game-app").hidden = false;
      setScreen("settings");
    }
  });
});


window.goBack = goBack;
setScreen("home");

})();
