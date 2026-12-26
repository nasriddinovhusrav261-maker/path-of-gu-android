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
    const stones = p?.stones;
    const essence = p?.essence;
    const maxEssence = p?.max_essence;
    const health = p?.health;
    const pctEss = Number.isFinite(Number(essence)) && Number(maxEssence) > 0
      ? Math.round((Number(essence) / Number(maxEssence)) * 100)
      : null;
    const location = p?.location || "Местоположение не загружено";
    const region = p?.region || "Регион не загружен";

    return `
      ${heading("Состояние персонажа")}
      <div class="card-grid">
        ${metricCard("Первобытные камни", stones ?? "—", p ? "Доступная валюта" : "Игровые данные не загружены", null, "gold", true)}
        ${metricCard("Эссенция", p ? `${essence} / ${maxEssence}` : "—", p ? "Запас первобытной эссенции" : "Нет данных сохранения", pctEss)}
        ${metricCard("Состояние тела", health ?? "—", p ? (health >= 70 ? "Состояние стабильное" : "Требуется восстановление") : "Нет данных сохранения", p ? health : null, p && health < 45 ? "danger" : "")}
        ${metricCard("Местоположение", location, region)}
        ${stats ? metricCard("Жители мира", `${stats.alive} NPC`, `Семей: ${stats.families} · В пути: ${stats.activeTrips}`) : metricCard("Живой мир", "—", "Статистика мира не загружена")}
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
    const known = (value) => value !== null && value !== undefined && value !== "";
    const show = (value, suffix = "") => known(value) ? `${value}${suffix}` : "—";
    const statFields = [
      ["Сила", "strength"],
      ["Ловкость", "agility"],
      ["Телосложение", "constitution"],
      ["Интеллект", "intelligence"],
      ["Восприятие", "perception"],
      ["Дух", "spirit"],
      ["Удача", "luck"]
    ];
    const availableStats = p
      ? statFields.filter(([, field]) => known(p[field]))
      : [];
    const statList = availableStats.length
      ? `<div class="panel-card"><div class="stat-list">${availableStats.map(([label, field]) => `
          <div class="character-stat-row">
            <span>${escapeHtml(label)}</span>
            <strong>${show(p[field])}</strong>
          </div>`).join("")}</div></div>`
      : infoCard("Характеристики не загружены", "Когда игровые данные персонажа будут доступны, здесь появятся подтверждённые значения.");

    if (!p) {
      return `
        ${heading("Досье персонажа")}
        <div class="card-grid wide">
          ${infoCard("Нет данных персонажа", "Сохранение ещё не передало сведения в этот раздел. Перезагрузи игру или проверь загрузку сохранения.", [["Ожидание данных", "warn"]], true)}
        </div>
      `;
    }

    if (has(key, "душа")) {
      const soulStats = availableStats.filter(([, field]) => field === "spirit" || field === "perception");
      return `
        ${heading("Духовные характеристики")}
        ${soulStats.length ? `
          <div class="card-grid">
            ${soulStats.map(([label, field]) => metricCard(label, show(p[field]), "Значение из данных персонажа")).join("")}
          </div>
        ` : infoCard("Нет подтверждённых данных", "Отдельный уровень души и её повреждения пока не хранятся в профиле персонажа. Здесь не показываются вымышленные показатели.")}
        ${heading("Состояние души")}
        ${infoCard("Система повреждений души", "Покажет травмы, восстановление и влияние на контроль Гу после подключения соответствующих игровых данных.", [["Информация пока не подключена", "warn"]])}
      `;
    }

    if (has(key, "аппертура")) {
      const essence = p.essence;
      const maxEssence = p.max_essence;
      const pct = Number.isFinite(Number(essence)) && Number(maxEssence) > 0
        ? Math.max(0, Math.min(100, Number(essence) / Number(maxEssence) * 100))
        : null;
      return `
        ${heading("Сведения об апертуре")}
        <div class="card-grid">
          ${metricCard("Ранг", known(p.rank) ? rankName(Number(p.rank)) : "—", "Текущий ранг культиватора", null, "gold", true)}
          ${metricCard("Ступень", show(p.stage, " / 4"), "Ступень внутри текущего ранга")}
          ${metricCard("Первобытная эссенция", known(essence) && known(maxEssence) ? `${show(essence)} / ${show(maxEssence)}` : "—", "Текущий запас", pct)}
          ${metricCard("Талант", show(p.talent), "Значение из профиля персонажа")}
        </div>
        <div class="hint-box">Управление медитацией, расходом эссенции и прорывом находится в разделе «Культивация». Здесь отображаются только сведения о персонаже.</div>
        <div class="engine-strip">
          <button class="engine-btn" type="button" data-jump-screen="cultivation">Перейти к культивации</button>
        </div>
      `;
    }

    if (has(key, "тело")) {
      return `
        ${heading("Физическое состояние")}
        <div class="card-grid">
          ${metricCard("Здоровье", show(p.health, " / 100"), "Текущее значение из сохранения", known(p.health) ? Math.max(0, Math.min(100, Number(p.health))) : null, known(p.health) && Number(p.health) < 45 ? "danger" : "")}
        </div>
        ${heading("Физические характеристики")}
        ${availableStats.length ? `
          <div class="card-grid">
            ${availableStats.filter(([, field]) => ["strength", "agility", "constitution"].includes(field)).map(([label, field]) => metricCard(label, show(p[field]), "Значение из данных персонажа")).join("") || infoCard("Нет данных", "Физические характеристики ещё не заполнены.")}
          </div>
        ` : infoCard("Нет данных", "Физические характеристики ещё не загружены.")}
        ${heading("Травмы и эффекты")}
        ${infoCard("Сведения о травмах", "Подробные травмы, болезни и временные эффекты появятся здесь после подключения этих данных к профилю.", [["Не подключено", "warn"]])}
      `;
    }

    if (has(key, "внешность")) {
      return `
        ${heading("Внешность персонажа")}
        ${infoCard("Внешний облик", "В текущем сохранении нет структурированных данных о лице, телосложении, одежде и внешних особенностях. Не буду подменять их случайным описанием.", [["Ожидает систему внешности", "warn"]], true)}
      `;
    }

    if (has(key, "характеристики")) {
      return `
        ${heading("Характеристики")}
        ${statList}
        <div class="hint-box">Здесь отображаются только значения, которые действительно получены из сохранения. Шкалы и скрытые пределы не предполагаются.</div>
      `;
    }

    const location = [p.region, p.location].filter(known).join(" · ");
    return `
      ${heading("Досье культиватора")}
      <div class="card-grid">
        ${metricCard("Имя", show(p.name), known(p.family) ? `Семья: ${escapeHtml(p.family)}` : "Семья не указана", null, "gold", true)}
        ${metricCard("Возраст", show(p.age, " лет"), "Возраст персонажа")}
        ${metricCard("Талант", show(p.talent), "Показатель из сохранения")}
        ${metricCard("Ранг", known(p.rank) ? rankName(Number(p.rank)) : "—", known(p.stage) ? `Ступень ${show(p.stage)} / 4` : "Ступень не указана")}
        ${metricCard("Здоровье", show(p.health, " / 100"), "Физическое состояние", known(p.health) ? Math.max(0, Math.min(100, Number(p.health))) : null)}
        ${metricCard("Местоположение", location || "—", "Текущий регион и локация")}
      </div>
      ${heading("Базовые характеристики")}
      ${statList}
      <div class="engine-strip">
        <button class="engine-btn secondary" type="button" data-engine-action="profile">Открыть текстовое досье</button>
      </div>
    `;
  }

  // ── 3. CULTIVATION ────────────────────────────────────────────────────────
  function buildCultivationView(state, key) {
    const p = state?.player;
    const rank = p?.rank ?? 1;
    const stage = p?.stage ?? 1;
    const essence = p?.essence ?? 0;
    const maxEssence = p?.max_essence ?? 0;
    const cultivation = state?.cultivation;
    const cost = cultivation?.cost != null && Number.isFinite(Number(cultivation.cost)) ? Number(cultivation.cost) : null;
    const successChance = cultivation?.successChance != null && Number.isFinite(Number(cultivation.successChance)) ? Number(cultivation.successChance) : null;
    const successPct = successChance === null ? null : Math.round(successChance * 100);
    const stagesPerRank = cultivation?.stagesPerRank ?? null;
    const pctEss = maxEssence > 0 ? Math.round((essence / maxEssence) * 100) : 0;
    const canCultivate = cultivation?.canCultivate === true;
    const atMaxRank = cultivation?.atMaxRank === true;

    const actionStrip = `
      <div class="engine-strip">
        <button class="engine-btn" type="button" data-engine-action="cultivate" ${canCultivate ? "" : "disabled"}>${atMaxRank ? "Максимальный ранг достигнут" : `✧ Культивировать (${cost === null ? "—" : cost} эсс.)`}</button>
        <button class="engine-btn secondary" type="button" data-jump-screen="gu">❖ Перейти к Гу</button>
      </div>`;

    if (has(key, "методы")) {
      return `
        ${heading("Методы культивации")}
        <div class="card-grid wide">
          ${infoCard("Дыхание первобытного моря", "Планируемая базовая техника. Пока не реализована и не влияет на шанс или стоимость культивации.", [["Активен", "gold"], ["Ранг 1", ""]], true)}
          ${infoCard("Погружение в апертуру", "Планируемый метод. Восстановление эссенции ещё не подключено.", [["Доступен", ""], ["Восстановление", ""]])}
          ${infoCard("Натиск волны", "Планируемый метод. Отдельные модификаторы шанса и расхода пока не реализованы.", [["Подготовка", "gold"], ["Риск: средний", "warn"]])}
        </div>
        ${actionStrip}
      `;
    }

    if (has(key, "ступени", "ранги")) {
      const maxRank = cultivation?.maxRank ?? null;
      const ranks = maxRank
        ? Array.from({ length: maxRank }, (_, index) => index + 1)
        : [];
      return `
        ${heading("Лестница смертных рангов")}
        <div class="card-grid">
          ${ranks.map(r => infoCard(
            `Ранг ${r} · ${rankName(r)}`,
            r === rank
              ? `Текущая ступень: ${stage}/${stagesPerRank ?? "—"}`
              : r < rank ? "Этот ранг уже пройден." : "Следующий этап пути.",
            r === rank ? [["Текущий", "gold"]] : r < rank ? [["Пройден", ""]] : [["Впереди", ""]],
            r === rank
          )).join("")}
        </div>
      `;
    }

    if (has(key, "подготовка")) {
      return `
        ${heading("Условия для прорыва")}
        <div class="card-grid">
          ${metricCard("Эссенция", `${essence} / ${maxEssence}`, canCultivate ? "Достаточно для попытки" : `Не хватает ${cost === null ? "—" : cost - essence}`, pctEss, canCultivate ? "" : "danger")}
          ${metricCard("Здоровье тела", `${p?.health ?? "—"}${p?.health == null ? "" : " / 100"}`, p?.health == null ? "Данные о состоянии тела не загружены" : "Текущее значение из сохранения", p?.health ?? null)}
          ${metricCard("Стоимость шага", `${cost === null ? "—" : cost + " эсс."}`, "Текущий расход на 1 попытку", null, "gold")}
        </div>
        ${actionStrip}
      `;
    }

    if (has(key, "прорыв")) {
      return `
        ${heading("Оценка прорыва")}
        <div class="card-grid wide">
          ${infoCard(
            `${rankName(rank)} · Ступень ${stage} → ${stage < stagesPerRank ? stage + 1 : "новый ранг"}`,
            canCultivate
              ? `Апертура готова к попытке прорыва. Требуется ${cost} первобытной эссенции. Шанс успеха: ${successPct === null ? "не рассчитан" : successPct + "%"}.`
              : `Недостаточно эссенции. Накопи ещё ${cost === null ? "—" : cost - essence} ед. перед прорывом.`,
            [canCultivate ? ["Готово", "gold"] : ["Нужна эссенция", "warn"], [successPct === null ? "Шанс не рассчитан" : `Шанс ${successPct}%`, ""]],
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
          ${infoCard("Медитация тишины", "Планируемая механика. Сейчас не восстанавливает эссенцию.", [["Эссенция +", ""]])}
          ${infoCard("Отдых с травами", `Запас трав: ${p?.herbs ?? "—"}. Влияние трав на здоровье ещё не реализовано.`, [["Здоровье +", "gold"]])}
          ${infoCard("Укрепление души", "Планируемая механика. Восстановление души пока не подключено.", [["Душа", ""]])}
        </div>
      `;
    }

    return `
      ${heading("Состояние апертуры")}
      <div class="card-grid">
        ${metricCard("Ранг", `${rank}`, rankName(rank), null, "gold", true)}
        ${metricCard("Ступень", `${stage} / ${stagesPerRank ?? "—"}`, "Внутри текущего ранга", stagesPerRank ? Math.round(stage / stagesPerRank * 100) : null)}
        ${metricCard("Первобытная эссенция", `${essence} / ${maxEssence}`, `Попытка: ${cost === null ? "не рассчитана" : cost + " эссенции"}`, pctEss)}
        ${metricCard("Шанс успеха", successPct === null ? "—" : `${successPct}%`, canCultivate ? "Можно начинать попытку" : "Недостаточно эссенции", successPct, canCultivate ? "accent" : "danger")}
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
    const stones = p?.stones ?? 500;
    const herbs = p?.herbs ?? 0;
    const meat = p?.meat ?? 0;

    if (has(key, "хранилище")) {
      return `
        ${heading("Личное хранилище")}
        <div class="card-grid">
          ${metricCard("Свободные ячейки", "12 / 20", "Дорожная сумка путника", 60, "gold", true)}
          ${metricCard("Общий вес", "Лёгкий", "Скорость передвижения не снижена", 25)}
        </div>
        ${infoCard("Сортировка", "Храни редкие материалы отдельно от расходников для быстрого доступа в бою.", [["Удобство", ""]])}
      `;
    }

    if (has(key, "расходные")) {
      return `
        ${heading("Расходные предметы")}
        <div class="card-grid wide">
          ${metricCard("Травы", `${herbs}`, "Используются для лечения ран и алхимии", null, "accent")}
          ${metricCard("Мясо", `${meat}`, "Восстанавливает силы и кормит плотоядных Гу")}
        </div>
      `;
    }

    return `
      ${heading("Личные запасы")}
      <div class="card-grid">
        ${metricCard("Первобытные камни", `${stones}`, "Основная валюта и источник эссенции", null, "gold", true)}
        ${metricCard("Травы", `${herbs}`, "Для лечения и алхимии")}
        ${metricCard("Мясо", `${meat}`, "Питание в дороге и для Гу")}
        ${metricCard("Свободные ячейки", "12 / 20", "Место в дорожной сумке", 60)}
      </div>
      ${heading("Быстрое действие")}
      <div class="engine-strip">
        <button class="engine-btn secondary" type="button" data-engine-action="inventory">▧ Сверить запасы</button>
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
        <button class="engine-btn" type="button" data-engine-action="travel">◇ Отправиться в путь (+1 день)</button>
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
    if (has(key, "тактика")) {
      return `
        ${heading("Боевые принципы")}
        <div class="card-grid wide">
          ${infoCard("Оценка противника", "Всегда учитывай ранг и количество Гу врага до начала схватки.", [["Разведка", "gold"]])}
          ${infoCard("Сохранение эссенции", "Мастер Гу без сущности — обычная цель. Не трать всё на первый удар.", [["Ресурсы", ""]])}
          ${infoCard("Отступление", "Побег ради выживания — обычная мудрость на пути бессмертного.", [["Выживание", "warn"]])}
        </div>
      `;
    }
    return `
      ${heading("Боевая готовность")}
      <div class="card-grid">
        ${metricCard("Здоровье", `${p?.health ?? 100} / 100`, "Состояние тела", p?.health ?? 100)}
        ${metricCard("Эссенция", `${p?.essence ?? 100} / ${p?.max_essence ?? 100}`, "Топливо для Гу", p?.max_essence ? Math.round(((p.essence ?? 0) / p.max_essence) * 100) : 100, "gold")}
        ${metricCard("Активные Гу", "0 / 3", "Слоты свободны", 0, "danger")}
      </div>
      ${heading("Подготовка")}
      <div class="card-grid wide">
        ${infoCard("Боевой план", "Назначь атакующих и защитных Гу в разделе «Управление Gu» перед опасными походами.", [["Рекомендация", "gold"]], true)}
        ${infoCard("История сражений", "Победы, поражения и отступления будут записываться автоматически.", [["Схваток: 0", ""]])}
      </div>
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
  function buildAssistantView() {
    return `
      ${heading("Дополнительные разделы")}
      <div class="card-grid wide">
        ${infoCard("Персонаж и имущество", "Экипировка и навыки содержат дополнительные сведения о развитии персонажа.", [["Дополнение", ""]])}
        ${infoCard("Знания и открытия", "Коллекция Гу, энциклопедия и Летопись собирают обнаруженные сведения и историю.", [["Справочники", "gold"]], true)}
        ${infoCard("Жизнь поселения", "Профессии, торговля, жители, семья и клан относятся к повседневной жизни мира.", [["Мир", ""]])}
        ${infoCard("Управление владениями", "Строительство и настройки доступны отдельно и не занимают место на основной панели.", [["Управление", ""]])}
      </div>
      <div class="hint-box">Выбери нужный раздел в списке слева. Если система ещё не подключена, игра должна прямо сообщать об этом.</div>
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

    const jumpBtn = target.closest("[data-jump-screen]");
    if (jumpBtn && typeof window.setScreen === "function") {
      window.setScreen(jumpBtn.dataset.jumpScreen);
      return;
    }

    if (target.closest("[data-clear-chronicle]")) {
      clearChronicle();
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
