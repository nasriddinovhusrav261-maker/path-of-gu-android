const elements = {
  title: document.getElementById("view-title"),
  description: document.getElementById("view-description"),
  actions: document.getElementById("scene-actions"),
  log: document.getElementById("log-message"),
  activity: document.getElementById("activity-text")
};

const screens = {
  home: {
    title: "Рынок трёх дорог",
    description: "Торговые ряды пробуждаются с первыми лучами солнца.",
    activity: "Мир продолжает жить своей жизнью.",
    actions: [
      ["Осмотреть рынок", "primary"],
      ["Поговорить с торговцами", ""],
      ["Исследовать окрестности", ""]
    ]
  },

  character: {
    title: "Досье персонажа",
    description: "Хусрав · Ранг 1 · Начальная ступень. Подробные характеристики будут подключены к игровой системе.",
    activity: "Личные сведения персонажа.",
    actions: [["Посмотреть характеристики", "primary"]]
  },

  cultivation: {
    title: "Путь культивации",
    description: "Ранг 1 · Начальная ступень. Эссенция: 4 / 100. Здесь будут методы культивации, прорывы и развитие.",
    activity: "Система культивации пока находится на этапе разработки.",
    actions: [["Изучить культивацию", "primary"]]
  },

  gu: {
    title: "Управление Gu",
    description: "Здесь будут активные Gu, кормление, размещение в апертуре, сочетания и совершенствование.",
    activity: "Управление Gu — прототип раздела.",
    actions: [["Открыть управление Gu", "primary"]]
  },

  inventory: {
    title: "Инвентарь",
    description: "Предметы, материалы, ресурсы и найденные сокровища.",
    activity: "Инвентарь пока не подключён к игровым данным.",
    actions: [["Просмотреть предметы", "primary"]]
  },

  construction: {
    title: "Строительство",
    description: "Будущая система строительства жилья, зданий, мастерских, защитных сооружений и владений.",
    activity: "Строительство — отдельная игровая система в разработке.",
    actions: [["Изучить строительство", "primary"]]
  },

  map: {
    title: "Карта мира",
    description: "Восточные равнины и окружающие земли. Здесь появятся открытые территории, поселения и маршруты.",
    activity: "Карта мира пока не подключена.",
    actions: [["Исследовать карту", "primary"]]
  },

  journal: {
    title: "Журнал",
    description: "Задания, события, путешествия, открытия, расследования и история персонажа.",
    activity: "Записи журнала пока не подключены.",
    actions: [["Открыть записи", "primary"]]
  },

  clan: {
    title: "Семья и клан",
    description: "Члены семьи, отношения, имущество, территория, финансы и развитие клана.",
    activity: "Система семьи и клана находится в разработке.",
    actions: [["Изучить семью и клан", "primary"]]
  },

  settings: {
    title: "Настройки",
    description: "Настройки интерфейса, звука, языка и управления.",
    activity: "Настройки игры будут добавлены отдельно.",
    actions: [["Открыть настройки", "primary"]]
  },

  skills: {
    title: "Навыки",
    description: "Боевые, исследовательские и вспомогательные навыки персонажа.",
    activity: "Система навыков пока не подключена.",
    actions: [["Изучить навыки", "primary"]]
  },

  professions: {
    title: "Профессии",
    description: "Ремесло, добыча ресурсов, исследования, торговля и другие занятия.",
    activity: "Профессии — прототип раздела.",
    actions: [["Посмотреть профессии", "primary"]]
  },

  collection: {
    title: "Коллекция Gu",
    description: "Каталог известных Gu, их происхождение, свойства и обнаруженные разновидности.",
    activity: "Коллекция пока не подключена.",
    actions: [["Открыть коллекцию", "primary"]]
  },

  battle: {
    title: "Сражения",
    description: "Подготовка, тактика, выбор Gu и пошаговое разрешение боевых действий.",
    activity: "Боевая система будет подключена отдельным этапом.",
    actions: [["Подготовиться к сражению", "primary"]]
  },

  shop: {
    title: "Магазин",
    description: "Торговые лавки, товары, цены и обмен ресурсами.",
    activity: "Торговая система пока не подключена.",
    actions: [["Посмотреть товары", "primary"]]
  },

  npcs: {
    title: "Мир и NPC",
    description: "Жители мира, персонажи, организации, отношения и события.",
    activity: "Система мира и NPC будет подключена позднее.",
    actions: [["Изучить окружение", "primary"]]
  },

  travel: {
    title: "Путешествия",
    description: "Маршруты, перемещение между территориями, исследования и путешествия.",
    activity: "Система путешествий пока не подключена.",
    actions: [["Изучить маршруты", "primary"]]
  }
};

const actionResponses = {
  "Осмотреть рынок":
    "Ты осматриваешь торговые ряды. Видны кузница, лавка травника и несколько торговцев.",

  "Поговорить с торговцами":
    "Торговцы заняты подготовкой лавок. Некоторые готовы начать разговор.",

  "Исследовать окрестности":
    "За торговыми рядами находятся дороги, ведущие к ближайшим поселениям.",

  "Посмотреть характеристики":
    "Досье Хусрава пока содержит основные сведения. Подробные характеристики подключим из игровой базы.",

  "Изучить культивацию":
    "Текущая ступень — начальная. Подробные методы и расчёты культивации ещё предстоит подключить.",

  "Открыть управление Gu":
    "Раздел управления Gu подготовлен. Игровые данные пока не подключены.",

  "Просмотреть предметы":
    "Инвентарь подготовлен как раздел интерфейса. Предметы пока не загружены.",

  "Изучить строительство":
    "Здесь в будущем можно будет управлять участками, зданиями, материалами и строительством владений.",

  "Исследовать карту":
    "Карта мира будет показывать известные территории и места, которые предстоит открыть.",

  "Открыть записи":
    "В журнале будут храниться задания, события, открытия и история путешествий.",

  "Изучить семью и клан":
    "Здесь появится управление членами семьи, имуществом и развитием клана.",

  "Открыть настройки":
    "Настройки пока находятся в разработке.",

  "Изучить навыки":
    "Навыки персонажа будут подключены к системе развития.",

  "Посмотреть профессии":
    "Здесь появятся профессии, уровни мастерства и профессиональные достижения.",

  "Открыть коллекцию":
    "Коллекция Gu будет содержать сведения об обнаруженных разновидностях.",

  "Подготовиться к сражению":
    "Система сражений будет использовать Gu, тактику, окружение и последовательность действий.",

  "Посмотреть товары":
    "Торговые товары и цены будут загружаться из игровой системы.",

  "Изучить окружение":
    "Здесь появятся сведения о жителях, NPC и происходящих событиях.",

  "Изучить маршруты":
    "Маршруты и путешествия будут связаны с картой и симуляцией мира."
};

function showLog(message) {
  elements.log.textContent = message;
}

function addSceneButton(label, primary = false) {
  const button = document.createElement("button");
  button.className = primary
    ? "action-button primary"
    : "action-button";

  button.textContent = label;
  button.addEventListener("click", () => gameAction(label));

  elements.actions.appendChild(button);
}

function gameAction(action) {
  const response = actionResponses[action] ||
    "Это действие пока не подключено к игровой системе.";

  showLog(response);
}

function setScreen(screenId) {
  const screen = screens[screenId];

  if (!screen) return;

  elements.title.textContent = screen.title;
  elements.description.textContent = screen.description;
  elements.activity.textContent = screen.activity;

  elements.actions.replaceChildren();

  screen.actions.forEach(([label, style]) => {
    addSceneButton(label, style === "primary");
  });

  if (screenId !== "home") {
    const backButton = document.createElement("button");

    backButton.className = "action-button";
    backButton.textContent = "Вернуться на главную";

    backButton.addEventListener("click", () => {
      setScreen("home");
    });

    elements.actions.appendChild(backButton);
  }

  document.querySelectorAll("[data-screen]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.screen === screenId
    );
  });

  showLog(`Открыт раздел: ${screen.title}.`);
}

document.querySelectorAll("[data-screen]").forEach(button => {
  button.addEventListener("click", () => {
    setScreen(button.dataset.screen);
  });
});

setScreen("home");

const startMenu = document.getElementById("start-menu");
const gameApp = document.getElementById("game-app");

document.querySelectorAll("[data-menu-action]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.menuAction;

    if (action === "continue") {
      startMenu.hidden = true;
      gameApp.hidden = false;
      setScreen("home");
    }

    if (action === "settings") {
      startMenu.hidden = true;
      gameApp.hidden = false;
      setScreen("settings");
    }
  });
});
