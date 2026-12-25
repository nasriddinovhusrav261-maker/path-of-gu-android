// Path of Gu — Rich thematic content views for ALL 18 sections & subsections
(function () {
  const chronicleEntries = [
    {
      time: "Начало",
      text: "Вы открываете глаза на рынке трёх дорог. Путь культиватора начинается с первого шага."
    }
  ];

  const uiSettings = {
    compact: false,
    sound: true,
    music: true,
    notifications: true,
    fontSize: "normal"
  };

  let toastTimer = null;
  // In-memory training encounter only; never written to the game database.
  let trainingBattleState = null;
  let selectedCatalogItemId = null;
  let selectedCatalogTab = "overview";
  let selectedMonsterId = null;

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    const el = document.getElementById("toast-banner");
    if (!el || !message) return;
    el.textContent = String(message);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  function getClockLabel() {
    const dayText = document.querySelector(".world-time > div")?.textContent?.trim();
    return dayText || "ЗАПИСЬ";
  }

  function addChronicleEntry(message, silent = false) {
    const text = String(message || "").trim();
    if (!text) return;

    const latest = chronicleEntries[0];
    if (!latest || latest.text !== text) {
      chronicleEntries.unshift({
        time: getClockLabel(),
        text
      });
      if (chronicleEntries.length > 80) {
        chronicleEntries.length = 80;
      }
    }

    if (!silent) {
      showToast(text);
    }

    const current = document.body.dataset.currentScreen || "home";
    if (current.split(".")[0] === "chronicle") {
      renderRichView(current, window.__PATH_OF_GU_STATE__ || null);
    }
  }

  function clearChronicle() {
    chronicleEntries.length = 0;
    addChronicleEntry("Летопись очищена. Новые события будут записываться сюда.", true);
    renderRichView(document.body.dataset.currentScreen || "chronicle", window.__PATH_OF_GU_STATE__ || null);
  }

  function meter(percent, variant = "") {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    return `<div class="meter"><div class="meter-fill ${variant}" style="width:${clamped}%"></div></div>`;
  }

  function heading(text) {
    return `<div class="section-heading"><span>${escapeHtml(text)}</span><i></i></div>`;
  }

  function metricCard(label, value, desc = "", progress = null, variant = "", highlight = false) {
    return `
      <div class="panel-card${highlight ? " highlight" : ""}">
        <div class="card-label">${escapeHtml(label)}</div>
        <div class="card-value${variant === "accent" ? " accent" : ""}">${escapeHtml(value)}</div>
        ${progress !== null ? meter(progress, variant === "gold" ? "gold" : variant === "danger" ? "danger" : "") : ""}
        ${desc ? `<div class="card-desc" style="margin-top:5px">${escapeHtml(desc)}</div>` : ""}
      </div>`;
  }

  function infoCard(title, desc, tags = [], highlight = false) {
    const tagHtml = tags
      .filter(Boolean)
      .map(([label, cls]) => `<span class="tag ${cls || ""}">${escapeHtml(label)}</span>`)
      .join("");
    return `
      <div class="panel-card${highlight ? " highlight" : ""}">
        <div class="card-title">${escapeHtml(title)}</div>
        <div class="card-desc">${escapeHtml(desc)}</div>
        ${tagHtml ? `<div class="card-meta">${tagHtml}</div>` : ""}
      </div>`;
  }

  function statRow(name, val, max = 25, variant = "gold") {
    const pct = Math.max(0, Math.min(100, (Number(val) / max) * 100));
    return `
      <div class="stat-row">
        <span>${escapeHtml(name)}</span>
        <div class="meter" style="margin-top:0"><div class="meter-fill ${variant}" style="width:${pct}%"></div></div>
        <b>${escapeHtml(val)}</b>
      </div>`;
  }

  function rankName(rank) {
    const map = {
      1: "Начальный мастер Гу",
      2: "Мастер Гу",
      3: "Опытный мастер Гу",
      4: "Великий мастер Гу",
      5: "Вершина смертного пути"
    };
    return map[rank] || `Ранг ${rank}`;
  }

  function has(str, ...words) {
    const lower = String(str || "").toLowerCase();
    return words.some((w) => lower.includes(w.toLowerCase()));
  }

  // ── 1. HOME ───────────────────────────────────────────────────────────────
  function buildHomeView(state) {
    const p = state?.player;
    const stats = state?.statistics;
    const stones = p?.stones ?? 500;
    const essence = p?.essence ?? 100;
    const maxEssence = p?.max_essence ?? 100;
    const health = p?.health ?? 100;
    const pctEss = maxEssence ? Math.round((essence / maxEssence) * 100) : 0;

    return `
      ${heading("Краткая сводка")}
      <div class="card-grid">
        ${metricCard("Камни сущности", `${stones}`, "Валюта культиваторов", null, "gold", true)}
        ${metricCard("Эссенция", `${essence} / ${maxEssence}`, "Готова к питанию Гу и культивации", pctEss)}
        ${metricCard("Здоровье", `${health} / 100`, health >= 70 ? "Тело в хорошем состоянии" : "Требуется отдых", health, health < 45 ? "danger" : "")}
        ${stats ? metricCard("Живой мир", `${stats.alive} NPC`, `Семей: ${stats.families} · В пути: ${stats.activeTrips}`) : metricCard("Локация", "Рынок трёх дорог", "Восточные равнины")}
      </div>
      ${heading("Быстрые переходы")}
      <div class="engine-strip">
        <button class="engine-btn" type="button" data-engine-action="cultivate">✧ Медитировать</button>
        <button class="engine-btn secondary" type="button" data-engine-action="travel">◇ Отправиться в путь</button>
        <button class="engine-btn secondary" type="button" data-jump-screen="gu">❖ Управление Gu</button>
        <button class="engine-btn secondary" type="button" data-jump-screen="chronicle">錄 Летопись (${chronicleEntries.length})</button>
      </div>
    `;
  }

  // ── 2. CHARACTER ──────────────────────────────────────────────────────────
  function buildCharacterView(state, key) {
    const p = state?.player;
    const stats = [
      ["Сила", p?.strength ?? 10],
      ["Ловкость", p?.agility ?? 10],
      ["Телосложение", p?.constitution ?? 10],
      ["Интеллект", p?.intelligence ?? 10],
      ["Восприятие", p?.perception ?? 10],
      ["Дух", p?.spirit ?? 10],
      ["Удача", p?.luck ?? 10]
    ];

    if (has(key, "душа")) {
      return `
        ${heading("Состояние души")}
        <div class="card-grid">
          ${metricCard("Основа души", "Спокойная", "Ясность ума помогает контролировать Гу", 82, "accent", true)}
          ${metricCard("Дух", `${p?.spirit ?? 10}`, "Устойчивость к духовному давлению", ((p?.spirit ?? 10) / 25) * 100)}
          ${metricCard("Восприятие", `${p?.perception ?? 10}`, "Чуткость к аномалиям и засадам", ((p?.perception ?? 10) / 25) * 100, "gold")}
        </div>
        ${heading("Развитие души")}
        <div class="card-grid wide">
          ${infoCard("Закалка воли", "Концентрация во время медитации и опасных боёв укрепляет душу.", [["Доступно", "gold"]])}
          ${infoCard("Шрамы души", "Тяжёлые поражения и срывы прорыва ослабляют контроль над Гу.", [["Нет повреждений", ""]])}
        </div>
      `;
    }

    if (has(key, "первобытная сущность", "эссенция")) {
      const rank = Number(p?.rank ?? 1);
      const stage = Number(p?.stage ?? 1);
      const essence = Number(p?.essence ?? 0);
      const maxEssence = Number(p?.max_essence ?? 0);
      const rankEssence = {
        1: ["Зелёная медная", "зелёная", "Начальный ранг смертного пути"],
        2: ["Красная стальная", "красная", "Эссенция второго ранга"],
        3: ["Белая серебряная", "серебристо-белая", "Эссенция третьего ранга"],
        4: ["Жёлтая золотая", "золотая", "Эссенция четвёртого ранга"],
        5: ["Пурпурная кристальная", "пурпурная", "Вершина смертного пути"]
      };
      const current = rankEssence[rank] || ["Бессмертная эссенция", "особая", "Отдельная система бессмертного пути"];
      const stageNames = ["Начальная", "Средняя", "Поздняя", "Пиковая"];
      const multipliers = {1:"×1",2:"×10",3:"×100",4:"×1 000",5:"×10 000"};
      const stageText = stageNames[Math.max(0, Math.min(3, stage - 1))];
      return `
        ${heading("Первобытная сущность персонажа")}
        <div class="card-grid">
          ${metricCard("Текущий запас", `${essence} / ${maxEssence}`, "Значения из текущего игрового сохранения", maxEssence ? essence / maxEssence * 100 : 0, "gold", true)}
          ${metricCard("Вид эссенции", current[0], `Цвет: ${current[1]}`, null, "accent")}
          ${metricCard("Стадия", stageText, "Качество эссенции внутри текущего ранга")}
          ${metricCard("Талант", p?.talent ?? "Не определён", "Влияет на природные возможности апертуры")}
        </div>
        ${heading("Пять видов смертной эссенции")}
        <div class="card-grid wide">
          ${Object.entries(rankEssence).map(([r, info]) => infoCard(
            `Ранг ${r} · ${info[0]}`,
            `Основной цвет: ${info[1]}. ${info[2]}.`,
            Number(r) === rank ? [["Текущий ранг", "gold"]] : []
          )).join("")}
        </div>
        ${heading("Четыре стадии качества")}
        <div class="card-grid wide">
          ${stageNames.map((name, i) => infoCard(
            `${i + 1}. ${name}`,
            i === 0 && rank === 1
              ? "Зелёная медная эссенция находится на начальной стадии."
              : i === 3 && rank === 1
                ? "На пике первого ранга зелёная медная эссенция приобретает чёрно-зелёный оттенок."
                : "По мере продвижения стадия повышает качество и концентрацию эссенции. Точный оттенок отображается как визуальный переход, а не отдельный вид эссенции.",
            i + 1 === stage ? [["Текущая стадия", "gold"]] : []
          )).join("")}
        </div>
        ${heading("Эквивалентная сила эссенции")}
        <div class="card-grid">
          ${Object.entries(multipliers).map(([r, value]) => infoCard(
            `Ранг ${r}`,
            `${value} относительно базовой единицы первого ранга.`,
            Number(r) === rank ? [["Текущий ранг", "gold"]] : []
          )).join("")}
        </div>
        <div class="panel-card">
          <div class="card-title">Как это влияет на Гу</div>
          <div class="card-desc">Ранг и качество самого Гу не повышаются автоматически вместе со стадией владельца. Качество эссенции влияет на возможность активации, расход, поддержание и эффективность способности — только в тех пределах, которые предусмотрены конкретным Гу.</div>
        </div>
        ${heading("Восстановление, камни и передача")}
        <div class="card-grid wide">
          ${infoCard("Естественное восстановление", "Эссенция постепенно восстанавливается в апертуре. Скорость зависит от таланта и состояния апертуры. При полном запасе восстановление прекращается; в бою оно не должно мгновенно восполнять большие расходы.", [["Пассивный процесс", "green"]])}
          ${infoCard("Первобытные камни", "Камень содержит ограниченный запас природной эссенции. При поглощении запас камня уменьшается; пустой камень нельзя выдать за полный. Поглощение не может превысить свободную вместимость апертуры.", [["Конечный ресурс", "gold"]])}
          ${infoCard("Передача между культиваторами", "Свободная передача чужой эссенции не считается базовым действием. Нужен совместимый метод или особый Гу; метод определяет потери и ограничения. Передача не повышает ранг получателя.", [["Требуется метод", ""]])}
          ${infoCard("После смерти владельца", "Остаток эссенции не превращается автоматически в первобытные камни. Он рассеивается или становится непригодным для обычного использования, если особая способность не задаёт иной результат.", [["Без автоматической добычи", ""]])}
        </div>
        <div class="panel-card">
          <div class="card-title">Важно о рангах VI–IX</div>
          <div class="card-desc">После пятого смертного ранга начинается бессмертный путь. Бессмертная эссенция — отдельная система, её нельзя считать простым продолжением смертной цветовой шкалы.</div>
        </div>
      `;
    }

    if (has(key, "аппертура", "состояние апертуры")) {
      const ess = p?.essence ?? 0;
      const max = p?.max_essence ?? 0;
      const rank = p?.rank ?? 1;
      const stage = p?.stage ?? 1;
      return `
        ${heading("Внутренняя апертура")}
        <div class="card-grid">
          ${metricCard("Первобытное море", `${ess} / ${max}`, `Ранг ${rank} · ${["Начальная","Средняя","Поздняя","Пиковая"][stage - 1] || "Стадия не определена"} стадия`, max ? Math.round((ess / max) * 100) : 0, "gold", true)}
          ${metricCard("Талант", p?.talent ?? "Не определён", "Влияет на природную вместимость и восстановление")}
          ${metricCard("Состояние апертуры", "Не проверено", "Повреждения и особые изменения будут показаны после подключения диагностики")}
        </div>
        ${heading("Как устроено первобытное море")}
        <div class="card-grid wide">
          ${infoCard("Вместимость", "Это предел эссенции, которую может удерживать апертура. Она зависит от таланта, состояния апертуры и специальных методов. Стадия сама по себе не увеличивает вместимость автоматически.", [["Отдельно от качества", "gold"]])}
          ${infoCard("Текущий запас", "Число показывает, сколько эссенции доступно сейчас. Расход на активацию Гу и культивацию уменьшает именно текущий запас.", [["Динамическое значение", ""]])}
          ${infoCard("Скорость восстановления", "Естественное восстановление идёт со временем. Его скорость зависит от таланта и состояния апертуры; особые Гу и методы могут менять её при наличии соответствующего эффекта.", [["Со временем", "green"]])}
          ${infoCard("Стены апертуры", "Стены удерживают первобытное море. Повреждение или нестабильность апертуры может ограничить хранение и восстановление эссенции. Числовые эффекты повреждений пока не заданы.", [["Без выдуманных чисел", ""]])}
        </div>
      `;
    }

    if (has(key, "тело")) {
      const hp = p?.health ?? 100;
      return `
        ${heading("Физическое состояние")}
        <div class="card-grid">
          ${metricCard("Здоровье", `${hp} / 100`, hp >= 70 ? "Раны отсутствуют" : "Требуется лечение", hp, hp < 45 ? "danger" : "")}
          ${metricCard("Сила", `${p?.strength ?? 10}`, "Физический натиск и выносливость", ((p?.strength ?? 10) / 25) * 100, "gold")}
          ${metricCard("Ловкость", `${p?.agility ?? 10}`, "Скорость реакции и уклонения", ((p?.agility ?? 10) / 25) * 100)}
          ${metricCard("Телосложение", `${p?.constitution ?? 10}`, "Запас сил и сопротивление ядам", ((p?.constitution ?? 10) / 25) * 100)}
        </div>
        ${heading("Особенности и трансформации")}
        <div class="card-grid wide">
          ${infoCard("Смертное тело", "Обычное тело культиватора, способное вмещать и питать Гу.", [["Норма", ""]])}
          ${infoCard("Трансформации", "Особые Гу и техники способны навсегда менять плоть и кости.", [["Нет активных", ""]])}
        </div>
      `;
    }

    if (has(key, "внешность")) {
      return `
        ${heading("Облик персонажа")}
        <div class="card-grid wide">
          ${infoCard(p?.name ?? "Путник", `Возраст: ${p?.age ?? 15} лет. Одежда простого странника, незаметная среди торговцев и клановых учеников.`, [["Неприметный вид", ""], ["Ранг 1", "gold"]], true)}
          ${infoCard("Осанка и взгляд", "Спокойный взгляд и ровное дыхание выдают дисциплинированного ученика.", [["Аура скрыта", ""]])}
        </div>
      `;
    }

    if (has(key, "характеристики")) {
      return `
        ${heading("Все характеристики")}
        <div class="panel-card">
          <div class="stat-list">
            ${stats.map(([label, val]) => statRow(label, val, 25)).join("")}
          </div>
        </div>
        <div class="engine-strip">
          <button class="engine-btn secondary" type="button" data-engine-action="profile">◉ Обновить досье</button>
        </div>
      `;
    }

    return `
      ${heading("Профиль культиватора")}
      <div class="card-grid">
        ${metricCard("Имя", p?.name ?? "Путник", p?.family ? `Род: ${p.family}` : "Свободный путник", null, "gold", true)}
        ${metricCard("Возраст", `${p?.age ?? 15} лет`, `Талант: ${p?.talent ?? "Не определён"}`)}
        ${metricCard("Ранг", rankName(p?.rank ?? 1), `Ступень ${p?.stage ?? 1} / 4`)}
        ${metricCard("Здоровье", `${p?.health ?? 100} / 100`, "Физическое состояние", p?.health ?? 100)}
      </div>
      ${heading("Базовые параметры")}
      <div class="panel-card">
        <div class="stat-list">
          ${stats.map(([label, val]) => statRow(label, val, 25)).join("")}
        </div>
      </div>
      <div class="engine-strip">
        <button class="engine-btn secondary" type="button" data-engine-action="profile">◉ Обновить досье</button>
      </div>
    `;
  }

  // ── 3. CULTIVATION ────────────────────────────────────────────────────────
  function buildCultivationView(state, key) {
    const p = state?.player;
    const rank = p?.rank ?? 1;
    const stage = p?.stage ?? 1;
    const essence = p?.essence ?? 100;
    const maxEssence = p?.max_essence ?? 100;
    const cost = state?.cultivation?.cost ?? (12 + rank * 7 + stage * 3);
    const pctEss = maxEssence ? Math.round((essence / maxEssence) * 100) : 0;
    const canCultivate = essence >= cost;

    const actionStrip = `
      <div class="engine-strip">
        <button class="engine-btn" type="button" data-engine-action="cultivate">✧ Культивировать (${cost} эсс.)</button>
        <button class="engine-btn secondary" type="button" data-jump-screen="gu">❖ Перейти к Гу</button>
      </div>`;

    if (has(key, "методы")) {
      return `
        ${heading("Методы культивации")}
        <div class="card-grid wide">
          ${infoCard("Дыхание первобытного моря", "Базовая техника очищения стенок апертуры за счёт циркуляции первобытной эссенции.", [["Активен", "gold"], ["Ранг 1", ""]], true)}
          ${infoCard("Погружение в апертуру", "Ускоряет восстановление сущности во время спокойного отдыха и медитации.", [["Доступен", ""], ["Восстановление", ""]])}
          ${infoCard("Натиск волны", "Интенсивная тренировка стен апертуры. Выше шанс прорыва, но выше расход сущности.", [["Подготовка", "gold"], ["Риск: средний", "warn"]])}
        </div>
        ${actionStrip}
      `;
    }

    if (has(key, "ступени", "ранги")) {
      const ranks = [
        [1, "Начальный мастер Гу", "Зелёная медь"],
        [2, "Мастер Гу", "Красное железо"],
        [3, "Опытный мастер Гу", "Белое серебро"],
        [4, "Великий мастер Гу", "Жёлтое золото"],
        [5, "Вершина смертного пути", "Пурпурный кристалл"]
      ];
      return `
        ${heading("Лестница смертных рангов")}
        <div class="card-grid">
          ${ranks.map(([r, name, ess]) => infoCard(
            `Ранг ${r} · ${name}`,
            `Эссенция: ${ess}`,
            r === rank ? [["Текущий", "gold"], [`Ступень ${stage}/4`, ""]] : r < rank ? [["Пройден", ""]] : [["Впереди", ""]],
            r === rank
          )).join("")}
        </div>
      `;
    }

    if (has(key, "подготовка")) {
      return `
        ${heading("Условия для прорыва")}
        <div class="card-grid">
          ${metricCard("Эссенция", `${essence} / ${maxEssence}`, canCultivate ? "Достаточно для попытки" : `Не хватает ${cost - essence}`, pctEss, canCultivate ? "" : "danger")}
          ${metricCard("Здоровье тела", `${p?.health ?? 100} / 100`, "Стабильное состояние повышает безопасность", p?.health ?? 100)}
          ${metricCard("Стоимость шага", `${cost} эсс.`, "Текущий расход на 1 попытку", null, "gold")}
        </div>
        ${actionStrip}
      `;
    }

    if (has(key, "прорыв")) {
      return `
        ${heading("Оценка прорыва")}
        <div class="card-grid wide">
          ${infoCard(
            `${rankName(rank)} · Ступень ${stage} → ${stage < 4 ? stage + 1 : "новый ранг"}`,
            canCultivate
              ? `Апертура готова к попытке прорыва. Требуется ${cost} первобытной эссенции. Шанс успеха: 65%.`
              : `Недостаточно эссенции. Накопи ещё ${cost - essence} ед. перед прорывом.`,
            [canCultivate ? ["Готово", "gold"] : ["Нужна эссенция", "warn"], ["Шанс ~65%", ""]],
            canCultivate
          )}
          ${infoCard("Стены апертуры", "При каждой удачной попытке стенки укрепляются, приближая переход на следующую ступень.", [["Прогресс", ""]])}
        </div>
        ${actionStrip}
      `;
    }

    if (has(key, "восстановление")) {
      return `
        ${heading("Восстановление сил")}
        <div class="card-grid wide">
          ${infoCard("Медитация тишины", "Мягко восстанавливает первобытную эссенцию в море апертуры.", [["Эссенция +", ""]])}
          ${infoCard("Отдых с травами", `Запас трав: ${p?.herbs ?? 0}. Помогают укрепить тело и восстановить здоровье.`, [["Здоровье +", "gold"]])}
          ${infoCard("Укрепление души", "После тяжёлых сражений или прорывов душа требует покоя.", [["Душа", ""]])}
        </div>
      `;
    }

    return `
      ${heading("Состояние апертуры")}
      <div class="card-grid">
        ${metricCard("Ранг", `${rank}`, rankName(rank), null, "gold", true)}
        ${metricCard("Ступень", `${stage} / 4`, "Внутри текущего ранга", stage * 25)}
        ${metricCard("Первобытная эссенция", `${essence} / ${maxEssence}`, `Попытка: ${cost} эссенции`, pctEss)}
        ${metricCard("Шанс успеха", "65%", canCultivate ? "Можно начинать попытку" : "Недостаточно эссенции", 65, canCultivate ? "accent" : "danger")}
      </div>
      ${actionStrip}
    `;
  }

  // ── 4. COLLECTION ─────────────────────────────────────────────────────────
  function buildCollectionView(key) {
    if (has(key, "открытия")) {
      return `
        ${heading("Недавние открытия")}
        <div class="card-grid wide">
          ${infoCard("Наблюдения за природой", "Изучай диких Гу в лесах, горах и на рынках, чтобы пополнять каталог.", [["Исследование", "gold"]])}
          ${infoCard("Редкие разновидности", "Скрытые формы и мутации встречаются у древних кланов и в тайных долинах.", [["Редкость", ""]])}
        </div>
      `;
    }
    return `
      ${heading("Сводка коллекции Гу")}
      <div class="card-grid">
        ${metricCard("Обнаружено", "0", "Известных разновидностей", 0, "gold", true)}
        ${metricCard("В апертуре", "0", "Прирученных червей Гу", 0)}
        ${metricCard("Утрачено", "0", "Погибло или продано")}
      </div>
      ${heading("Записи каталога")}
      <div class="card-grid wide">
        ${infoCard("Путь Лунного Света", "Классический атакующий вид, популярный среди молодых мастеров Гу.", [["Ранг 1", "gold"], ["Не найден", ""]])}
        ${infoCard("Белая Нефритовая Кожа", "Защитный Гу, придающий телу прочность камня на время боя.", [["Ранг 1", ""], ["Не найден", ""]])}
        ${infoCard("Личинка Духовной Весны", "Вспомогательный вид для работы с первобытными камнями.", [["Ранг 1", ""], ["Не найден", ""]])}
      </div>
    `;
  }

  // ── 5. GU MANAGEMENT ──────────────────────────────────────────────────────
  function buildGuView(key) {
    if (has(key, "кормление")) {
      return `
        ${heading("Режим кормления Гу")}
        <div class="card-grid">
          ${metricCard("Требуют пищи", "0", "Все активные Гу в порядке", 100, "accent")}
          ${metricCard("Запас корма", "Стандарт", "Проверяй травы и мясо в инвентаре", null, "gold")}
        </div>
        <div class="card-grid wide">
          ${infoCard("Правило выживания", "Любой Гу погибает от голода. Регулярно планируй закупки редких ингредиентов.", [["Важно", "warn"]])}
          ${infoCard("Расписание", "Здесь появится график кормления для каждого прирученного червя Гу.", [["План", ""]])}
        </div>
      `;
    }
    if (has(key, "подчинение")) {
      return `
        ${heading("Подчинение диких Гу")}
        <div class="card-grid wide">
          ${infoCard("Дикие Гу", "При обнаружении дикого Гу подави его волю собственной первобытной эссенцией.", [["Процесс", "gold"]])}
          ${infoCard("Сопротивление", "Чем выше ранг Гу, тем сильнее его воля и тем больше эссенции требуется.", [["Риск", "warn"]])}
        </div>
      `;
    }
    if (has(key, "слияние")) {
      return `
        ${heading("Очистка и слияние Гу")}
        <div class="card-grid wide">
          ${infoCard("Известные рецепты", "Рецепты слияния объединяют двух или более Гу для создания редкого вида.", [["Рецепты: 0", "gold"]])}
          ${infoCard("Шанс неудачи", "Провал слияния может уничтожить часть материалов или ранить культиватора.", [["Опасно", "warn"]])}
        </div>
      `;
    }
    if (has(key, "комбинации")) {
      return `
        ${heading("Боевые комбинации")}
        <div class="card-grid wide">
          ${infoCard("Синергия путей", "Сочетай атакующий, защитный и двигательный Гу, чтобы закрывать слабые места.", [["Тактика", "gold"]])}
          ${infoCard("Сохранённые связки", "Пока нет сохранённых комбинаций. Добавь Гу в слоты апертуры.", [["Пусто", ""]])}
        </div>
      `;
    }
    return `
      ${heading("Слоты в апертуре")}
      <div class="card-grid wide">
        ${infoCard("Слот 1 · Свободен", "Активный атакующий Гу для быстрого применения в столкновении.", [["Атака", "gold"]], true)}
        ${infoCard("Слот 2 · Свободен", "Защитный или укрепляющий Гу для снижения урона.", [["Защита", ""]])}
        ${infoCard("Слот 3 · Свободен", "Вспомогательный Гу для передвижения, разведки или лечения.", [["Поддержка", ""]])}
      </div>
      ${heading("Уход и развитие")}
      <div class="card-grid">
        ${infoCard("Кормление", "Регулярная пища поддерживает здоровье и силу каждого Гу.", [["Важно", "warn"]])}
        ${infoCard("Подчинение", "Преврати дикого червя Гу в своего верного слугу.", [["Воля", ""]])}
        ${infoCard("Слияние", "Создавай Гу более высокого ранга по редким рецептам.", [["Алхимия", "gold"]])}
      </div>
    `;
  }

  // ── 6. EQUIPMENT ──────────────────────────────────────────────────────────
  function buildEquipmentView(key) {
    if (has(key, "оружие")) {
      return `
        ${heading("Слоты оружия")}
        <div class="card-grid wide">
          ${infoCard("Правая рука · Пусто", "Клинок, жезл или посох для усиления атак в ближнем бою.", [["Основное", "gold"]])}
          ${infoCard("Левая рука · Пусто", "Лёгкий кинжал, щит или вспомогательный фокус.", [["Дополнительное", ""]])}
        </div>
      `;
    }
    if (has(key, "одежда")) {
      return `
        ${heading("Слоты одежды")}
        <div class="card-grid wide">
          ${infoCard("Верхняя одежда · Походный халат", "Простая ткань путника, защищает от ветра и дорожной пыли.", [["Обычное", ""]], true)}
          ${infoCard("Нижняя одежда · Дорожные сапоги", "Удобная обувь для долгих переходов по равнинам.", [["Обычное", ""]])}
        </div>
      `;
    }
    if (has(key, "артефакты", "аксессуары")) {
      return `
        ${heading("Аксессуары и артефакты")}
        <div class="card-grid wide">
          ${infoCard("Амулет · Пусто", "Талисманы оберегают душу или ускоряют восстановление эссенции.", [["Слот", "gold"]])}
          ${infoCard("Кольцо · Пусто", "Редкие кольца расширяют хранилище или дают скрытые бонусы.", [["Слот", ""]])}
        </div>
      `;
    }
    return `
      ${heading("Сводка экипировки")}
      <div class="card-grid">
        ${metricCard("Экипировано", "2 / 6", "Базовая одежда путника", 33, "gold", true)}
        ${metricCard("Защита", "Низкая", "Улучшается одеждой и Гу")}
        ${metricCard("Артефакты", "0", "Не обнаружены")}
      </div>
      ${heading("Активные слоты")}
      <div class="card-grid wide">
        ${infoCard("Оружие · Не выбрано", "Можно приобрести у кузнеца на рынке трёх дорог.", [["Свободно", ""]])}
        ${infoCard("Одежда · Походный халат", "Лёгкая, неприметная, подходит для странствий.", [["Надето", "gold"]])}
        ${infoCard("Аксессуары · Пусто", "Амулеты, кольца и знаки принадлежности к клану.", [["Свободно", ""]])}
      </div>
    `;
  }

  // ── 7. ENCYCLOPEDIA ───────────────────────────────────────────────────────
  function buildEncyclopediaView(key) {
    const sections = {
      существа: [
        ["Дикий вепрь", "Обычный зверь равнин. Опасен стаями, источник мяса.", ["Опасность: низкая", ""]],
        ["Каменный волк", "Хищник горных перевалов с твёрдой шкурой.", ["Опасность: средняя", "warn"]]
      ],
      материалы: [
        ["Целебные травы", "Основа настоев и восстановления здоровья.", ["Растение", ""]],
        ["Первобытные камни", "Концентрированная эссенция в кристаллической форме.", ["Валюта", "gold"]]
      ],
      техники: [
        ["Дыхание апертуры", "Фундаментальная практика для всех учеников.", ["Культивация", "gold"]],
        ["Шаг ветра", "Техника быстрого перемещения для ухода от засад.", ["Движение", ""]]
      ],
      места: [
        ["Восточные равнины", "Благодатный регион с развитыми торговыми дорогами.", ["Регион", "gold"]],
        ["Рынок трёх дорог", "Узел встреч торговцев, охотников и бродячих мастеров.", ["Поселение", ""]]
      ],
      явления: [
        ["Прилив эссенции", "Сезонное усиление природной энергии в долинах.", ["Аномалия", "gold"]],
        ["Горный туман", "Затрудняет видимость и скрывает диких Гу.", ["Природа", ""]]
      ]
    };

    const matchedKey = Object.keys(sections).find((k) => has(key, k));
    if (matchedKey === "существа") {
      const bestiary = window.__PATH_OF_GU_BESTIARY__;
      const monsters = bestiary?.ALL_MONSTERS || [];
      const guEntries = bestiary?.ALL_GU || [];
      const selected = monsters.find((entry) => entry.id === selectedMonsterId) || null;
      const guForSelected = selected
        ? guEntries.filter((entry) => selected.guIds.includes(entry.id))
        : [];
      const list = monsters.map((entry) => `
        <button class="panel-card" type="button" data-monster-id="${escapeHtml(entry.id)}" style="text-align:left;width:100%;cursor:pointer">
          <div class="card-title">${escapeHtml(entry.id)} · ${escapeHtml(entry.name)}</div>
          <div class="card-desc">Ранг ${entry.rank} · ${escapeHtml(entry.speciesRarity)} · ${escapeHtml(entry.aspects.join(", "))}</div>
          <div class="card-meta"><span class="tag">${escapeHtml(entry.habitat[0] || "Среда не указана")}</span><span class="tag">${entry.guIds.length} связанных Гу</span></div>
        </button>`).join("");
      const detail = selected ? `
        ${heading(selected.name)}
        <div class="panel-card">
          <div class="card-meta"><span class="tag gold">${escapeHtml(selected.id)}</span><span class="tag">Ранг ${selected.rank}</span><span class="tag">${escapeHtml(selected.speciesRarity)}</span><span class="tag">Качество 1–7</span></div>
          <p class="card-desc"><b>Биология:</b> ${escapeHtml(selected.biology)}</p>
          <p class="card-desc"><b>Аспекты:</b> ${escapeHtml(selected.aspects.join(", "))}</p>
          <p class="card-desc"><b>Места обитания:</b> ${escapeHtml(selected.habitat.join("; "))}</p>
          <p class="card-desc"><b>Питание:</b> ${escapeHtml(selected.diet)}</p>
          <p class="card-desc"><b>Размножение и социальная структура:</b> ${escapeHtml(selected.reproductionAndSocial)}</p>
          <p class="card-desc"><b>Поведение в бою:</b> ${escapeHtml(selected.combatBehavior)}</p>
          <p class="card-desc"><b>Качество и редкость:</b> ${escapeHtml(selected.dossier.qualityAndRarity)}</p>
          <p class="card-desc"><b>Анатомия:</b> ${escapeHtml(selected.dossier.anatomy)}</p>
          <p class="card-desc"><b>Характеристики:</b> ${escapeHtml(selected.dossier.characteristics)}</p>
          <p class="card-desc"><b>Культивация:</b> ${escapeHtml(selected.dossier.cultivation)}</p>
          <p class="card-desc"><b>Врождённые способности:</b> ${escapeHtml(selected.dossier.innateAbilities)}</p>
          <p class="card-desc"><b>Сопротивления:</b> ${escapeHtml(selected.dossier.resistances)}</p>
          <p class="card-desc"><b>Слабости:</b> ${escapeHtml(selected.dossier.weaknesses)}</p>
          <p class="card-desc"><b>Экология:</b> ${escapeHtml(selected.dossier.ecology)}</p>
          <p class="card-desc"><b>Размножение:</b> ${escapeHtml(selected.dossier.reproduction)}</p>
          <p class="card-desc"><b>Социальная структура:</b> ${escapeHtml(selected.dossier.socialStructure)}</p>
          <p class="card-desc"><b>Боевой ИИ:</b> ${escapeHtml(selected.dossier.combatAI)}</p>
          <p class="card-desc"><b>Добыча:</b> ${escapeHtml(selected.drops.join("; "))}</p>
          <p class="card-desc"><b>Приручение:</b> ${escapeHtml(selected.dossier.taming)}</p>
          <p class="card-desc"><b>Эволюция:</b> ${escapeHtml(selected.dossier.evolution)}</p>
          <p class="card-desc"><b>События мира:</b> ${escapeHtml(selected.dossier.worldEvents)}</p>
          <p class="card-desc"><b>Роль в игре:</b> ${escapeHtml(selected.dossier.gameplayRole)}</p>
          <p class="card-desc"><b>Статус:</b> Каталожное досье; боевые числа и баланс не утверждены.</p>
        </div>
        ${heading("Связанные Гу")}
        <div class="card-grid wide">
          ${guForSelected.map((gu) => infoCard(
            `${gu.id} · ${gu.name}`,
            `Эффект: ${gu.function} Классификация: ${gu.dossier.classification} Питание: ${gu.dossier.foodType} Количество: ${gu.dossier.foodAmount} Интервал: ${gu.dossier.feedingInterval} Хранение: ${gu.dossier.storageTime} Синтез: ${gu.dossier.synthesis} Содержание: ${gu.dossier.upkeep} Активация: ${gu.dossier.activation} Совместимость: ${gu.dossier.compatibility} Использование человеком: ${gu.dossier.usesByHumans} Животными: ${gu.dossier.usesByAnimals} Другими монстрами: ${gu.dossier.usesByMonsters} Ограничения: ${gu.dossier.limitations}`,
            [[`Связанный вид: ${selected.id}`, "gold"], [gu.rarity, ""]]
          )).join("")}
        </div>
        <div class="engine-strip"><button class="engine-btn secondary" type="button" data-clear-monster>← К списку существ</button></div>
      ` : "";
      return `
        ${heading("Бестиарий первой горы · Ранги I–II")}
        <div class="card-grid">
          ${metricCard("Виды существ", String(monsters.length), "Каталог BST-001–BST-055", null, "gold", true)}
          ${metricCard("Связанные Гу", String(guEntries.length), "Каталог GU-001–GU-098")}
          ${metricCard("Баланс", "Черновой", "Числа и активация не утверждены")}
        </div>
        ${detail}
        ${selected ? "" : `<div class="card-grid wide">${list}</div>`}
      `;
    }
    if (matchedKey) {
      return `
        ${heading(`Энциклопедия · ${matchedKey}`)}
        <div class="card-grid wide">
          ${sections[matchedKey].map(([t, d, tag]) => infoCard(t, d, [tag])).join("")}
        </div>
      `;
    }

    return `
      ${heading("Собрание знаний о мире")}
      <div class="card-grid">
        ${metricCard("Разделы", "6", "Гу, существа, материалы, техники, места, явления", null, "gold", true)}
        ${metricCard("Открыто записей", "10", "Пополняется по мере путешествий", 25)}
      </div>
      ${heading("Основные темы")}
      <div class="card-grid wide">
        ${infoCard("Виды Гу", "Строение, способности, рацион питания и рецепты слияния.", [["Каталог", "gold"]])}
        ${infoCard("Существа и звери", "Повадки, места обитания и ценность трофеев.", [["Бестиарий", ""]])}
        ${infoCard("Явления мира", "Природные и мистические аномалии, влияющие на путь.", [["Тайны", ""]])}
      </div>
    `;
  }

  // ── 8. INVENTORY ──────────────────────────────────────────────────────────
  function buildInventoryView(state, key) {
    const p = state?.player;
    const stones = p?.stones ?? 0;
    const herbs = p?.herbs ?? 0;
    const meat = p?.meat ?? 0;
    const catalog = window.__PATH_OF_GU_ITEM_CATALOG__;
    const allItems = catalog?.ITEMS ?? [];
    const category = has(key, "минералы") ? "mineral"
      : has(key, "растительные", "травы") ? "plant"
      : has(key, "материалы существ") ? "creature"
      : has(key, "материалы производства", "обработанные материалы") ? "processed"
      : has(key, "расходные", "еда", "лекарства") ? "consumable"
      : has(key, "инструменты", "снаряжение") ? "tool"
      : has(key, "оружие") ? "weapon"
      : has(key, "броня", "защита") ? "armor"
      : has(key, "украшения", "аксессуары") ? "accessory"
      : has(key, "артефакты", "реликвии") ? "artifact"
      : has(key, "свитки", "талисманы") ? "scroll"
      : null;
    const items = category ? (catalog?.getItems({ category }) ?? []) : allItems;
    const selected = catalog?.getItemById(selectedCatalogItemId) ?? null;

    if (has(key, "хранилище")) {
      return `
        ${heading("Личное хранилище")}
        <div class="card-grid">
          ${metricCard("Свободные ячейки", "Не подключено", "Вместимость хранилища ещё не утверждена")}
          ${metricCard("Предметы в сохранении", "Не подключено", "Каталог не добавляет вещи персонажу автоматически")}
        </div>
        ${infoCard("Безопасность сохранения", "Каталог описывает виды предметов. Фактические запасы персонажа будут подключены отдельно после проектирования инвентарной базы.", [["Сохранение не изменяется", "gold"]])}
      `;
    }

    if (has(key, "расходные")) {
      return `
        ${heading("Еда, лекарства и расходники")}
        <div class="card-grid wide">
          ${metricCard("Травы", `${herbs}`, "Текущее значение из сохранения")}
          ${metricCard("Мясо", `${meat}`, "Текущее значение из сохранения")}
        </div>
        ${selected ? renderCatalogItemDetails(selected) : ""}
        <div class="catalog-grid">${(catalog?.getItems({ category: "consumable" }) ?? []).map(renderCatalogItem).join("")}</div>
        <p class="muted">Каталог не выдаёт эти предметы персонажу автоматически. Игровые эффекты и рецепты утверждаются отдельно.</p>
      `;
    }

    if (has(key, "особые")) {
      const specialItems = (catalog?.getItems({ category: "artifact" }) ?? []).concat(catalog?.getItems({ category: "scroll" }) ?? []);
      return `
        ${heading("Артефакты, реликвии, свитки и талисманы")}
        ${selected ? renderCatalogItemDetails(selected) : ""}
        <div class="catalog-grid">${specialItems.map(renderCatalogItem).join("")}</div>
      `;
    }

    if (category && !has(key, "все предметы")) {
      return `
        ${heading(category === "mineral" ? "Минералы и материалы первой горы" : "Каталог: " + (items[0]?.categoryLabel ?? "предметы"))}
        <div class="catalog-summary">
          <span>Записей в этой категории: ${items.length}</span>
          <span>Общий план: ${catalog?.ITEM_CATALOG_TARGET ?? 400}</span>
        </div>
        ${selected ? renderCatalogItemDetails(selected) : ""}
        <div class="catalog-grid">
          ${items.length ? items.map(renderCatalogItem).join("") : '<div class="hint-box">В этой подкатегории пока нет записей. Материалы будут добавляться по мере разработки каталога.</div>'}
        </div>
      `;
    }

    return `
      ${heading("Каталог предметов первой горы")}
      <div class="card-grid">
        ${metricCard("Добавлено в каталог", String(allItems.length), "Все категории каталога", null, "gold", true)}
        ${metricCard("Цель каталога", String(catalog?.ITEM_CATALOG_TARGET ?? 400), "Предметы и снаряжение")}
        ${metricCard("Предметы у персонажа", "Не подключено", "Каталог не выдаёт предметы в инвентарь")}
      </div>
      <div class="catalog-summary">
        <span>Редкость · ранг · качество</span>
        <span>Качество предметного экземпляра: 1–6</span>
      </div>
      ${selected ? renderCatalogItemDetails(selected) : ""}
      <div class="catalog-grid">
        ${allItems.map(renderCatalogItem).join("")}
      </div>
      <p class="muted">Каталог содержит 400 типов предметов. Выбор карточки открывает подробное досье; записи каталога не означают, что предмет уже принадлежит персонажу.</p>
    `;
  }

  function renderCatalogItem(item) {
    const rarityClass = ({
      "Обычная": "",
      "Необычная": "green",
      "Редкая": "blue",
      "Эпическая": "purple",
      "Легендарная": "gold",
      "Мифическая": "red"
    })[item.rarity] ?? "";
    return `
      <button class="catalog-item" type="button" data-item-id="${escapeHtml(item.id)}">
        <span class="catalog-item-id">${escapeHtml(item.id)}</span>
        <strong>${escapeHtml(item.name)}</strong>
        <span class="catalog-tags">
          <span class="tag ${rarityClass}">${escapeHtml(item.rarity)}</span>
          <span class="tag">Ранг ${item.rank}</span>
          <span class="tag">Качество 1–6</span>
        </span>
      </button>
    `;
  }

  function renderCatalogItemDetails(item) {
    const tabs = [
      ["overview", "Обзор"],
      ["use", "Использование"],
      ["origin", "Происхождение"],
      ["properties", "Свойства"],
      ["storage", "Хранение"],
      ["craft", "Изготовление"]
    ];
    const d = item.dossier || {};
    const content = {
      overview: `<p>${escapeHtml(item.description)}</p><p><b>Редкость:</b> ${escapeHtml(item.rarity)} · <b>Ранг:</b> ${escapeHtml(item.rank)}</p><p><b>Внешний вид:</b> ${escapeHtml(d.appearance || "Сведения пока не изучены.")}</p><p><b>Особенность:</b> ${escapeHtml(item.property || "Не установлена.")}</p>`,
      use: `<p><b>Основное применение:</b> ${escapeHtml(d.usage || item.uses?.join(", ") || "Неизвестно.")}</p><p><b>Способы использования:</b> ${escapeHtml((item.uses || []).join(", ") || "Нет подтверждённых сведений.")}</p><p><b>Ограничения:</b> ${escapeHtml(d.limitations || "Не установлены.")}</p>`,
      origin: `<p><b>Происхождение:</b> ${escapeHtml(d.origin || "Неизвестно.")}</p><p><b>Места обнаружения:</b> ${escapeHtml((item.locations || []).join(", ") || "Неизвестны.")}</p><p><b>Получение:</b> ${escapeHtml(d.acquisition || "Сведения отсутствуют.")}</p>`,
      properties: `<p><b>Свойства:</b> ${escapeHtml(d.properties || item.property || "Не исследованы.")}</p><p><b>Совместимость и требования:</b> ${escapeHtml(d.limitations || "Пока не определены.")}</p><p><b>Связанные системы:</b> ${escapeHtml(d.linked || "Нет данных.")}</p>`,
      storage: `<p><b>Хранение:</b> ${escapeHtml(d.storage || "Правила хранения пока не определены.")}</p><p><b>Торговля:</b> ${escapeHtml(d.economy || "Торговые сведения отсутствуют.")}</p><p><b>Обслуживание:</b> ${escapeHtml(d.maintenance || "Не требуется или не изучено.")}</p>`,
      craft: `<p><b>Обработка:</b> ${escapeHtml(d.processing || "Не изучена.")}</p><p><b>Рецепты и изготовление:</b> ${escapeHtml(d.recipes || "Рецепты пока неизвестны.")}</p><p class="muted">${escapeHtml(d.recipeStatus || "Статус рецепта не определён.")}</p>`
    };
    return `
      <div class="item-inspect-backdrop" data-close-item>
        <section class="item-inspect" role="dialog" aria-modal="true" aria-label="Информация о предмете" data-item-dialog>
          <header class="item-inspect-header">
            <div><span class="catalog-item-id">${escapeHtml(item.id)}</span><h3>${escapeHtml(item.name)}</h3><div class="catalog-tags"><span class="tag gold">${escapeHtml(item.rarity)}</span><span class="tag">Ранг ${item.rank}</span></div></div>
            <button class="engine-btn secondary" type="button" data-close-item aria-label="Закрыть">✕</button>
          </header>
          <nav class="item-inspect-tabs" aria-label="Информация о предмете">
            ${tabs.map(([id,label]) => `<button type="button" class="item-inspect-tab ${selectedCatalogTab === id ? "active" : ""}" data-item-tab="${id}" aria-selected="${selectedCatalogTab === id}">${label}</button>`).join("")}
          </nav>
          <div class="item-inspect-content">${content[selectedCatalogTab] || content.overview}</div>
          <footer class="item-inspect-footer"><span class="muted">Запись каталога · Не означает владение предметом</span><button class="engine-btn secondary" type="button" data-close-item>Закрыть</button></footer>
        </section>
      </div>
    `;
  }

  // ── 9. MAP / TRAVEL ───────────────────────────────────────────────────────
  function buildMapView(state, key) {
    const s = state?.statistics;
    if (has(key, "маршруты", "путешествия")) {
      return `
        ${heading("Доступные маршруты")}
        <div class="card-grid wide">
          ${infoCard("Тракт к рынку", "Утоптанная дорога, охраняется патрулями мелких кланов.", [["1 день пути", "gold"], ["Низкий риск", ""]], true)}
          ${infoCard("Тропа через перевал", "Быстрее, но встречаются дикие звери и горный туман.", [["1 день пути", ""], ["Средний риск", "warn"]])}
        </div>
        <div class="engine-strip">
          <button class="engine-btn" type="button" data-engine-action="travel">◇ Отправиться в путь (+1 день)</button>
        </div>
      `;
    }

    return `
      ${heading("Известные земли")}
      <div class="card-grid wide">
        ${infoCard("Восточные равнины", "Широкие торговые пути, зелёные холмы и множество мелких кланов.", [["Текущий регион", "gold"], ["Безопасно", ""]], true)}
        ${infoCard("Рынок трёх дорог", "Шумный перекрёсток, где встречаются странствующие культиваторы и торговцы.", [["Поселение", ""]])}
        ${infoCard("Горные перевалы", "Туманные тропы, скрывающие редкие травы и диких Гу.", [["Опасность: средняя", "warn"]])}
      </div>
      ${s ? `<div class="card-grid">
        ${metricCard("Живых NPC", `${s.alive}`, "Действуют в мире")}
        ${metricCard("Семей", `${s.families}`, "Роды и кланы")}
        ${metricCard("В пути", `${s.activeTrips}`, "Активные путешествия NPC")}
      </div>` : ""}
      <div class="engine-strip">
        <button class="engine-btn" type="button" onclick="window.location.href='map-preview.html'">山 Открыть карту «Первая гора»</button>
        <button class="engine-btn secondary" type="button" data-engine-action="travel">◇ Отправиться в путь (+1 день)</button>
      </div>
    `;
  }

  // ── 10. JOURNAL ───────────────────────────────────────────────────────────
  function buildJournalView(key) {
    if (has(key, "контракты")) {
      return `
        ${heading("Контракты и поручения")}
        <div class="card-grid wide">
          ${infoCard("Доска объявлений", "Торговцы и кланы регулярно ищут сопровождающих и сборщиков трав.", [["Нет активных", ""]])}
          ${infoCard("Репутация исполнителя", "Выполненные заказы открывают доступ к редким товарам.", [["Нейтрально", "gold"]])}
        </div>
      `;
    }
    if (has(key, "расследования")) {
      return `
        ${heading("Текущие расследования")}
        <div class="card-grid wide">
          ${infoCard("Улики отсутствуют", "Осматривай локации и разговаривай с местными жителями, чтобы находить тайны.", [["Пусто", ""]])}
        </div>
      `;
    }
    return `
      ${heading("Сводка журнала")}
      <div class="card-grid">
        ${metricCard("Активные задания", "0", "Изучи рынок трёх дорог", null, "gold")}
        ${metricCard("Контракты", "0", "Поручения NPC и кланов")}
        ${metricCard("Открытия", "1", "Стартовая локация")}
      </div>
      ${heading("Текущая цель")}
      ${infoCard("Первые шаги культиватора", "Накопи эссенцию, проведи первые попытки культивации и осмотри окрестности рынка.", [["В процессе", "gold"]], true)}
    `;
  }

  // ── 11. BATTLE ────────────────────────────────────────────────────────────
  function buildBattleView(state, key) {
    const p = state?.player;
    const engine = window.__PATH_OF_GU_BATTLE_ENGINE__;
    const version = engine?.BATTLE_ENGINE_VERSION || "не подключён";

    if (has(key, "тактика")) {
      return `
        ${heading("Текущий статус боевых правил")}
        <div class="card-grid wide">
          ${infoCard("Тактические правила", "Финальные правила урона, стоимости действий, боевых дистанций и поведения противников ещё не утверждены. Поэтому игра не будет подставлять выдуманные значения.", [["Правила не утверждены", "warn"]])}
          ${infoCard("Безопасность сохранения", "Тренировочное столкновение существует только в памяти интерфейса. Оно не записывает изменения в SQLite и сохранение персонажа.", [["Сохранение не изменяется", "gold"]])}
        </div>
      `;
    }

    const battle = trainingBattleState;
    const player = battle?.participants.find(item => item.id === "training-player");
    const opponent = battle?.participants.find(item => item.id === "training-opponent");
    const active = battle?.activeParticipantId === "training-player";
    const opponentActive = battle?.activeParticipantId === "training-opponent";
    const log = (battle?.events ?? []).filter(event => event.type === "action_recorded");
    const logHtml = log.length
      ? log.map((event, index) => {
          const actorName = event.actorId === "training-player" ? "Игрок" : "Противник";
          return `<div class="list-row"><span>${index + 1}. ${actorName}: ${escapeHtml(event.payload.label || event.actionType)}</span><span class="muted">Действие</span></div>`;
        }).join("")
      : '<p class="muted">Пока нет записанных действий.</p>';

    return `
      ${heading("Тренировочное столкновение")}
      <div class="card-grid">
        ${metricCard("Версия ядра", version, "Подключённый модуль", null, "gold", true)}
        ${metricCard("Состояние", !battle ? "Не начат" : active ? "Ход игрока" : opponentActive ? "Ход противника" : "Ход не активен", "Только тестовый режим")}
        ${metricCard("Записанные действия", String(log.length), "Без урона и затрат")}
      </div>
      <div class="card-grid wide">
        ${infoCard("Игрок", escapeHtml(player?.name || p?.name || "Игрок"), [["Левая сторона", "gold"]])}
        ${infoCard("Учебный противник", escapeHtml(opponent?.name || "Противник"), [["Правая сторона", ""]])}
      </div>
      <div class="section-actions">
        ${!battle ? '<button class="engine-btn" type="button" data-training-action="start">Начать тренировочный бой</button>' : ""}
        ${battle && active ? `
          <button class="engine-btn" type="button" data-training-action="observe">Осмотреть противника</button>
          <button class="engine-btn secondary" type="button" data-training-action="prepare">Подготовиться</button>
          <button class="engine-btn secondary" type="button" data-training-action="end">Завершить ход</button>
        ` : ""}
        ${battle && opponentActive ? '<button class="engine-btn" type="button" data-training-action="enemy-end">Завершить тестовый ход противника</button>' : ""}
        ${battle && !active && !opponentActive ? '<button class="engine-btn" type="button" data-training-action="next">Продолжить ход игрока</button>' : ""}
        ${battle ? '<button class="engine-btn secondary" type="button" data-training-action="reset">Сбросить тренировку</button>' : ""}
      </div>
      ${heading("Журнал тренировочного боя")}
      <div class="content-card">${logHtml}</div>
      <p class="muted">Это проверка переключения ходов и записи событий. Противник пока не действует самостоятельно. Урон, здоровье, эссенция и исход боя не рассчитываются. Данные существуют только до перезагрузки приложения.</p>
    `;
  }

  // ── 12. PROFESSIONS ───────────────────────────────────────────────────────
  function buildProfessionsView(key) {
    if (has(key, "рецепты")) {
      return `
        ${heading("Рецепты и схемы")}
        <div class="card-grid wide">
          ${infoCard("Простой отвар трав", "Восстанавливает здоровье при помощи обычных лечебных трав.", [["Алхимия", "gold"]])}
          ${infoCard("Базовые схемы построек", "Открываются при изучении строительного дела и плотничества.", [["Ремесло", ""]])}
        </div>
      `;
    }
    return `
      ${heading("Профессиональные пути")}
      <div class="card-grid wide">
        ${infoCard("Алхимия", "Варка пилюль и настоев для восстановления тела и эссенции.", [["Уровень 0", ""], ["Не изучено", ""]])}
        ${infoCard("Очистка Гу", "Слияние и улучшение червей Гу с помощью редких рецептов.", [["Уровень 0", "gold"], ["Престижно", ""]])}
        ${infoCard("Травничество", "Поиск и сбор редких растений в диких регионах.", [["Уровень 0", ""], ["Сбор", ""]])}
        ${infoCard("Торговля", "Выгодные сделки, оценка товаров и поиск редких лотов.", [["Уровень 0", ""], ["Доход", ""]])}
      </div>
    `;
  }

  // ── 13. CLAN ──────────────────────────────────────────────────────────────
  function buildClanView(state, key) {
    const p = state?.player;
    if (has(key, "финансы")) {
      return `
        ${heading("Казна и финансы")}
        <div class="card-grid">
          ${metricCard("Личные камни", `${p?.stones ?? 500}`, "Доступно сейчас", null, "gold", true)}
          ${metricCard("Казна клана", "0", "Род ещё не основан")}
          ${metricCard("Доход в месяц", "0", "Торговля и владения")}
        </div>
      `;
    }
    return `
      ${heading("Род и наследие")}
      <div class="card-grid">
        ${metricCard("Принадлежность", p?.family || "Вольный путник", "Личный статус", null, "gold", true)}
        ${metricCard("Репутация", "Неизвестен", "В восточных равнинах")}
        ${metricCard("Владения", "0", "Нет земель под контролем")}
      </div>
      ${heading("Взаимоотношения")}
      <div class="card-grid wide">
        ${infoCard("Семья", "Здесь будут отображаться родственники, наследники и доверенные люди.", [["Связи", ""]])}
        ${infoCard("Дипломатия", "Союзы, соперники и договоры с местными кланами и сектами.", [["Политика", "gold"]])}
      </div>
    `;
  }

  // ── 14. NPCS ──────────────────────────────────────────────────────────────
  function buildNpcsView(state, key) {
    const s = state?.statistics;
    return `
      ${heading("Живой мир")}
      <div class="card-grid">
        ${metricCard("Живых NPC", `${s?.alive ?? "—"}`, "Участвуют в симуляции", null, "gold", true)}
        ${metricCard("Семей и родов", `${s?.families ?? "—"}`, "Активные династии")}
        ${metricCard("Связей", `${s?.relations ?? "—"}`, "Родственные и деловые")}
        ${metricCard("В пути", `${s?.activeTrips ?? "—"}`, "Путешествуют прямо сейчас")}
      </div>
      ${heading(key || "Люди поблизости")}
      <div class="card-grid wide">
        ${infoCard("Торговцы рынка", "Обычные жители и мелкие культиваторы, торгующие травами и припасами.", [["Рынок трёх дорог", "gold"]])}
        ${infoCard("Странники", "Некоторые несут слухи о далёких событиях и диких Гу.", [["Слухи", ""]])}
      </div>
    `;
  }

  // ── 15. CONSTRUCTION ──────────────────────────────────────────────────────
  function buildConstructionView() {
    return `
      ${heading("Владения и постройки")}
      <div class="card-grid">
        ${metricCard("Участки", "0", "Нет собственной земли", null, "gold")}
        ${metricCard("Активные стройки", "0", "Проекты не начаты")}
        ${metricCard("Работники", "0", "Найм доступен в поселениях")}
      </div>
      ${heading("Планируемые объекты")}
      <div class="card-grid wide">
        ${infoCard("Хижина культиватора", "Спокойное место для медитации и хранения личных вещей.", [["Жильё", "gold"]])}
        ${infoCard("Сад трав", "Позволяет выращивать лечебные растения прямо на участке.", [["Ресурсы", ""]])}
        ${infoCard("Склад и защита", "Оберегает запасы от грабителей и диких зверей.", [["Оборона", ""]])}
      </div>
    `;
  }

  // ── 16. CHRONICLE (DEDICATED!) ────────────────────────────────────────────
  function buildChronicleView(key) {
    if (has(key, "история мира")) {
      return `
        ${heading("Эпохи и история мира")}
        <div class="card-grid wide">
          ${infoCard("Эпоха кланов", "Множество родов делят плодородные земли и борются за ресурсы.", [["Текущая эпоха", "gold"]], true)}
          ${infoCard("Древние легенды", "Рассказы о забытых мастерах Гу высокого ранга и утраченных рецептах.", [["Предания", ""]])}
        </div>
      `;
    }

    const entriesHtml = chronicleEntries.length
      ? chronicleEntries
          .map(
            (entry) => `
          <div class="chronicle-entry">
            <div class="chronicle-time">${escapeHtml(entry.time)}</div>
            <div class="chronicle-text">${escapeHtml(entry.text)}</div>
          </div>`
          )
          .join("")
      : `<div class="hint-box">Летопись пока пуста. Совершай действия в мире, и они появятся здесь.</div>`;

    return `
      <div class="chronicle-toolbar">
        <div class="chronicle-count">Записей: ${chronicleEntries.length}</div>
        <button class="engine-btn secondary" type="button" data-clear-chronicle>Очистить летопись</button>
      </div>
      <div class="chronicle-list">
        ${entriesHtml}
      </div>
    `;
  }

  // ── 17. SETTINGS ──────────────────────────────────────────────────────────
  function buildSettingsView() {
    return `
      ${heading("Параметры интерфейса")}
      <div class="card-grid wide">
        <div class="panel-card">
          <div class="card-title">Звуковые эффекты</div>
          <div class="card-desc">Короткие отклики при нажатии кнопок и игровых событиях.</div>
          <div class="engine-strip" style="margin-top:8px">
            <button class="engine-btn ${uiSettings.sound ? "" : "secondary"}" type="button" data-toggle-setting="sound">${uiSettings.sound ? "Включены" : "Выключены"}</button>
          </div>
        </div>
        <div class="panel-card">
          <div class="card-title">Всплывающие уведомления</div>
          <div class="card-desc">Короткие сообщения при действиях вместо нижней полосы.</div>
          <div class="engine-strip" style="margin-top:8px">
            <button class="engine-btn ${uiSettings.notifications ? "" : "secondary"}" type="button" data-toggle-setting="notifications">${uiSettings.notifications ? "Включены" : "Выключены"}</button>
          </div>
        </div>
        <div class="panel-card highlight">
          <div class="card-title">Локальное сохранение</div>
          <div class="card-desc">Прогресс хранится прямо на твоём устройстве в базе SQLite.</div>
          <div class="card-meta"><span class="tag gold">Активно</span></div>
        </div>
      </div>
    `;
  }

  // ── 18. ASSISTANT ─────────────────────────────────────────────────────────
  function buildAssistantView(key) {
    return `
      ${heading(key || "Советы путнику")}
      <div class="card-grid wide">
        ${infoCard("Как развиваться быстрее", "Следи за уровнем эссенции в разделе «Культивация» и не пропускай восстановление перед прорывом.", [["Совет", "gold"]], true)}
        ${infoCard("Где смотреть историю", "Все события мира и твои действия сохраняются в отдельном разделе «Летопись» внизу.", [["Навигация", ""]])}
        ${infoCard("Удобный интерфейс", "Все подразделы теперь собраны в панели слева — сразу видны без прокрутки.", [["Управление", ""]])}
      </div>
      <div class="engine-strip">
        <button class="engine-btn" type="button" data-jump-screen="cultivation">✧ К культивации</button>
        <button class="engine-btn secondary" type="button" data-jump-screen="chronicle">錄 Открыть летопись</button>
      </div>
    `;
  }

  // ── DISPATCHER ────────────────────────────────────────────────────────────
  function renderRichView(screenId, state, node = null) {
    const container = document.getElementById("rich-content");
    if (!container) return;

    const rootId = String(screenId || "home").split(".")[0];
    const key = node?.title || screenId || "";

    const builders = {
      home: () => buildHomeView(state),
      character: () => buildCharacterView(state, key),
      cultivation: () => buildCultivationView(state, key),
      collection: () => buildCollectionView(key),
      gu: () => buildGuView(key),
      equipment: () => buildEquipmentView(key),
      encyclopedia: () => buildEncyclopediaView(key),
      inventory: () => buildInventoryView(state, key),
      map: () => buildMapView(state, key),
      travel: () => buildMapView(state, key),
      journal: () => buildJournalView(key),
      battle: () => buildBattleView(state, key),
      professions: () => buildProfessionsView(key),
      clan: () => buildClanView(state, key),
      npcs: () => buildNpcsView(state, key),
      construction: () => buildConstructionView(),
      chronicle: () => buildChronicleView(key),
      settings: () => buildSettingsView(),
      assistant: () => buildAssistantView(key)
    };

    const fn = builders[rootId];
    container.innerHTML = fn ? fn() : buildHomeView(state);
  }

  // Respect notification setting when flashing toast
  const origShowToast = showToast;
  showToast = function (message) {
    if (!uiSettings.notifications) return;
    origShowToast(message);
  };

  // Delegate clicks inside #rich-content
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const monsterBtn = target.closest("[data-monster-id]");
    if (monsterBtn) {
      selectedMonsterId = monsterBtn.dataset.monsterId;
      renderRichView(document.body.dataset.currentScreen || "encyclopedia", window.__PATH_OF_GU_STATE__ || null);
      return;
    }
    if (target.closest("[data-clear-monster]")) {
      selectedMonsterId = null;
      renderRichView(document.body.dataset.currentScreen || "encyclopedia", window.__PATH_OF_GU_STATE__ || null);
      return;
    }

    const itemBtn = target.closest("[data-item-id]");
    if (itemBtn) {
      selectedCatalogItemId = itemBtn.dataset.itemId;
      selectedCatalogTab = "overview";
      renderRichView(document.body.dataset.currentScreen || "inventory", window.__PATH_OF_GU_STATE__ || null);
      return;
    }

    const itemTab = target.closest("[data-item-tab]");
    if (itemTab) {
      selectedCatalogTab = itemTab.dataset.itemTab;
      renderRichView(document.body.dataset.currentScreen || "inventory", window.__PATH_OF_GU_STATE__ || null);
      return;
    }

    if (target.closest("[data-close-item]")) {
      selectedCatalogItemId = null;
      renderRichView(document.body.dataset.currentScreen || "inventory", window.__PATH_OF_GU_STATE__ || null);
      return;
    }

    const jumpBtn = target.closest("[data-jump-screen]");
    if (jumpBtn && typeof window.setScreen === "function") {
      window.setScreen(jumpBtn.dataset.jumpScreen);
      return;
    }

    if (target.closest("[data-clear-chronicle]")) {
      clearChronicle();
      return;
    }

    const trainingBtn = target.closest("[data-training-action]");
    if (trainingBtn) {
      const action = trainingBtn.dataset.trainingAction;
      const core = window.__PATH_OF_GU_BATTLE_ENGINE__;
      try {
        if (!core) throw new Error("Боевой движок не подключён");
        if (action === "start") {
          trainingBattleState = core.createBattleState({
            id: `training-${Date.now()}`,
            participants: [
              { id: "training-player", name: window.__PATH_OF_GU_STATE__?.player?.name || "Игрок", team: "player" },
              { id: "training-opponent", name: "Учебный противник", team: "opponent" }
            ]
          });
          trainingBattleState = core.beginParticipantTurn(trainingBattleState, "training-player");
        } else if (action === "observe" || action === "prepare") {
          if (!trainingBattleState || trainingBattleState.activeParticipantId !== "training-player") return;
          trainingBattleState = core.recordBattleAction(trainingBattleState, {
            type: action === "observe" ? "observe" : "prepare",
            actorId: "training-player",
            payload: { label: action === "observe" ? "Осмотр противника" : "Подготовка" }
          });
        } else if (action === "end") {
          if (!trainingBattleState || trainingBattleState.activeParticipantId !== "training-player") return;
          trainingBattleState = core.endParticipantTurn(trainingBattleState, "training-player");
          trainingBattleState = core.beginParticipantTurn(trainingBattleState, "training-opponent");
        } else if (action === "enemy-end") {
          if (!trainingBattleState || trainingBattleState.activeParticipantId !== "training-opponent") return;
          trainingBattleState = core.endParticipantTurn(trainingBattleState, "training-opponent");
          trainingBattleState = core.beginParticipantTurn(trainingBattleState, "training-player");
        } else if (action === "next") {
          if (!trainingBattleState || trainingBattleState.activeParticipantId !== null) return;
          trainingBattleState = core.beginParticipantTurn(trainingBattleState, "training-player");
        } else if (action === "reset") {
          trainingBattleState = null;
        }
        renderRichView(document.body.dataset.currentScreen || "battle", window.__PATH_OF_GU_STATE__ || null);
      } catch (error) {
        showToast(`Не удалось выполнить действие: ${error.message}`);
      }
      return;
    }

    const toggleBtn = target.closest("[data-toggle-setting]");
    if (toggleBtn) {
      const name = toggleBtn.dataset.toggleSetting;
      if (name in uiSettings) {
        uiSettings[name] = !uiSettings[name];
        renderRichView(document.body.dataset.currentScreen || "settings", window.__PATH_OF_GU_STATE__ || null);
      }
    }
  });

  window.addChronicleEntry = addChronicleEntry;
  window.renderRichView = renderRichView;
  window.getChronicleEntries = () => chronicleEntries.slice();
})();
