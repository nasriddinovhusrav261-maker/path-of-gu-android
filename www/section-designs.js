(function () {
  const originalRender = window.renderRichView;
  if (typeof originalRender !== "function") return;

  const escapeHtml = (value) => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const valueOrDash = (value) => value === undefined || value === null || value === "" ? "—" : escapeHtml(value);

  function sectionIntro(eyebrow, title, description, emblem) {
    return `
      <header class="designed-intro">
        <div class="designed-intro-copy">
          <span class="designed-eyebrow">${eyebrow}</span>
          <h2>${title}</h2>
          <p>${description}</p>
          <div class="designed-route-hint"><span></span> Выберите подраздел в меню слева</div>
        </div>
        <div class="designed-emblem" aria-hidden="true">${emblem}</div>
      </header>`;
  }

  function statTile(label, value, note) {
    return `<article class="designed-stat"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;
  }

  function characterScreen(state) {
    const p = state?.player || {};
    const name = valueOrDash(p.name);
    const rank = valueOrDash(p.rank);
    const stage = valueOrDash(p.stage);
    const age = valueOrDash(p.age);
    const talent = valueOrDash(p.talent);
    return `
      <div class="designed-section designed-character">
        <section class="dossier-cover">
          <img src="assets/illustrations/character-dossier.svg" alt="" aria-hidden="true">
          <div class="dossier-shade"></div>
          <div class="dossier-copy">
            <span class="designed-eyebrow">ЛИЧНОЕ ДОСЬЕ · КУЛЬТИВАТОР</span>
            <h2>${name}</h2>
            <p>Путь, происхождение и состояние персонажа</p>
            <div class="dossier-seals"><span>РАНГ ${rank}</span><span>СТУПЕНЬ ${stage} / 4</span></div>
          </div>
          <div class="dossier-mark" aria-hidden="true">命</div>
        </section>
        ${sectionIntro("ПРОФИЛЬ", "Сведения о персонаже", "Личное дело собрано в отдельные главы: происхождение, тело, душа и апертура.", "卷")}
        <div class="designed-stat-grid">
          ${statTile("Возраст", age, "лет")}
          ${statTile("Талант", talent, "уровень из сохранения")}
          ${statTile("Ранг", rank, "текущий ранг")}
          ${statTile("Ступень", stage, "из четырёх")}
        </div>
        <div class="designed-note"><span class="designed-note-mark">記</span><p>Это обзор досье. Подробные записи открываются через подразделы слева. Неизвестные сведения не заполняются вымышленными значениями.</p></div>
      </div>`;
  }

  function cultivationScreen(state) {
    const p = state?.player || {};
    const essence = Number(p.essence ?? 0);
    const max = Number(p.max_essence ?? 0);
    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round(essence / max * 100))) : 0;
    const rank = valueOrDash(p.rank);
    const stage = valueOrDash(p.stage);
    return `
      <div class="designed-section designed-cultivation">
        <section class="aperture-cover">
          <img src="assets/illustrations/cultivation-aperture.svg" alt="" aria-hidden="true">
          <div class="aperture-copy">
            <span class="designed-eyebrow">ВНУТРЕННИЙ МИР · АПЕРТУРА</span>
            <h2>Первобытное море</h2>
            <p>Состояние внутренней основы культиватора</p>
            <div class="aperture-value">${valueOrDash(p.essence)} <i>/</i> ${valueOrDash(p.max_essence)}</div>
            <div class="aperture-track"><span style="width:${pct}%"></span></div>
          </div>
        </section>
        ${sectionIntro("ПУТЬ КУЛЬТИВАЦИИ", "Ступень развития", "Ранг, стадия и внутренняя сущность отделены от методов, подготовки и восстановления.", "道")}
        <div class="cultivation-rank-panel">
          <div><span>ТЕКУЩИЙ РАНГ</span><strong>${rank}</strong></div>
          <div class="cultivation-rank-divider"></div>
          <div><span>ТЕКУЩАЯ СТУПЕНЬ</span><strong>${stage}<small> / 4</small></strong></div>
          <div class="cultivation-rank-seal" aria-hidden="true">修</div>
        </div>
        <div class="designed-note cultivation-note"><span class="designed-note-mark">氣</span><p>Показатели берутся из текущего игрового состояния. Этот экран пока представляет визуальный обзор и не добавляет новых правил культивации.</p></div>
      </div>`;
  }

  function inventoryScreen(state) {
    const p = state?.player || {};
    const items = [
      { symbol: "◈", name: "Первобытные камни", count: p.stones, note: "Валюта культиваторов", kind: "currency" },
      { symbol: "❧", name: "Травы", count: p.herbs, note: "Растительные материалы", kind: "herbs" },
      { symbol: "◇", name: "Мясо", count: p.meat, note: "Пищевые запасы", kind: "food" }
    ];
    return `
      <div class="designed-section designed-inventory">
        <section class="inventory-cover">
          <img src="assets/illustrations/inventory-archive.svg" alt="" aria-hidden="true">
          <div class="inventory-cover-shade"></div>
          <div class="inventory-cover-copy">
            <span class="designed-eyebrow">ЛИЧНЫЕ ЗАПАСЫ · ДОРОЖНОЕ СНАРЯЖЕНИЕ</span>
            <h2>Хранилище путника</h2>
            <p>Предметы, материалы и находки, собранные в пути</p>
          </div>
        </section>
        ${sectionIntro("ИНВЕНТАРЬ", "Содержимое запасов", "Категории и хранилище находятся в меню слева. Здесь показаны только известные поля текущего сохранения.", "藏")}
        <div class="inventory-item-grid">
          ${items.map(item => `
            <article class="inventory-item-card inventory-${item.kind}">
              <div class="inventory-item-symbol" aria-hidden="true">${item.symbol}</div>
              <div class="inventory-item-copy"><strong>${item.name}</strong><small>${item.note}</small></div>
              <div class="inventory-item-count"><span>КОЛИЧЕСТВО</span><b>${valueOrDash(item.count)}</b></div>
            </article>`).join("")}
        </div>
        <div class="designed-note inventory-note"><span class="designed-note-mark">簿</span><p>Это обзор известных запасов, а не полный список предметов. Неизвестные категории и отсутствующие данные не подменяются тестовыми предметами.</p></div>
      </div>`;
  }

  window.renderRichView = function (screenId, state, node) {
    originalRender(screenId, state, node);
    const container = document.getElementById("rich-content");
    if (!container) return;
    if (node) {
      const root = String(screenId || "").split(".")[0];
      const oldContent = container.innerHTML;
      const sectionNames = {
        character: "ДОСЬЕ КУЛЬТИВАТОРА",
        cultivation: "ВНУТРЕННИЙ ПУТЬ",
        collection: "АРХИВ ГУ",
        gu: "УПРАВЛЕНИЕ ГУ",
        equipment: "АРСЕНАЛ",
        encyclopedia: "ЗНАНИЯ О МИРЕ",
        inventory: "ЛИЧНЫЕ ЗАПАСЫ",
        map: "КАРТА МИРА",
        journal: "ЗАПИСИ ПУТЕШЕСТВЕННИКА",
        battle: "ТАКТИЧЕСКИЙ РАЗДЕЛ",
        professions: "МАСТЕРСКИЕ И РЕМЕСЛО",
        clan: "РОД И КЛАН",
        npcs: "ЖИТЕЛИ МИРА",
        construction: "ВЛАДЕНИЯ И ПОСТРОЙКИ",
        chronicle: "ЛЕТОПИСЬ",
        settings: "ПАРАМЕТРЫ ИГРЫ",
        assistant: "СПРАВОЧНЫЙ РАЗДЕЛ"
      };
      container.innerHTML = `
        <header class="subscreen-cover subscreen-${escapeHtml(root)}">
          <div class="subscreen-cover-mark" aria-hidden="true">${root === "cultivation" ? "道" : root === "character" ? "卷" : root === "inventory" ? "藏" : "記"}</div>
          <div>
            <span class="designed-eyebrow">${sectionNames[root] || "РАЗДЕЛ МИРА"}</span>
            <h2>${escapeHtml(node.title || "Подраздел")}</h2>
            <p>Отдельная страница подраздела. Данные и функции подключаются поэтапно.</p>
          </div>
          ${node.children?.length ? '<span class="subscreen-count">ЕСТЬ ВЛОЖЕННЫЕ КАТЕГОРИИ</span>' : ""}
        </header>
        <div class="subscreen-content">${oldContent}</div>`;
      return;
    }
    if (screenId === "character") container.innerHTML = characterScreen(state);
    else if (screenId === "cultivation") container.innerHTML = cultivationScreen(state);
    else if (screenId === "inventory") container.innerHTML = inventoryScreen(state);
  };

  const current = document.body.dataset.currentScreen || "home";
  window.renderRichView(current, window.__PATH_OF_GU_STATE__ || null, null);
})();