import { initDatabase } from './core/db.js';
import * as Game from './core/game.js';
import * as BattleEngine from './battle/engine.mjs';
import * as ItemCatalog from './data/items.catalog.mjs';
import * as BestiaryCatalog from './data/bestiary.rank1.mjs';

let database = null;
let state = null;
let busy = false;
let installed = false;

// Expose the isolated battle core to the existing rich-view layer.
// This connects the module to the APK bundle without touching save data.
window.__PATH_OF_GU_BATTLE_ENGINE__ = BattleEngine;
window.__PATH_OF_GU_ITEM_CATALOG__ = ItemCatalog;
window.__PATH_OF_GU_BESTIARY__ = BestiaryCatalog;

function text(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = String(value);
}

function showLog(message, silent = false) {
  if (typeof window.addChronicleEntry === 'function') {
    window.addChronicleEntry(message, silent);
    return;
  }
  const element = document.getElementById('log-message');
  if (!element) return;

  element.textContent = String(message);
  element.style.whiteSpace = 'pre-line';
}

function currentScreen() {
  return document.querySelector('[data-screen].active')
    ?.dataset.screen || 'home';
}

function setResource(element, iconText, value) {
  if (!element) return;

  const icon = document.createElement('span');
  icon.textContent = iconText;

  element.replaceChildren(
    icon,
    document.createTextNode(` ${value}`)
  );
}

function refreshTopbar() {
  if (!state) return;

  const player = state.player;
  const calendar = state.world.calendar;

  text('.player-name', player.name);
  text(
    '.player-rank',
    `${Game.getRankName(player.rank)} · Ступень ${player.stage}/4`
  );

  const avatar = document.querySelector('.player-avatar');
  if (avatar) {
    avatar.textContent = [...String(player.name)][0] || 'Х';
  }

  const resources = document.querySelectorAll(
    '.resources .resource'
  );

  setResource(resources[0], '◈', player.stones);
  setResource(
    resources[1],
    '✧',
    `${player.essence} / ${player.max_essence}`
  );
  setResource(resources[2], '♧', `${player.health} / 100`);

  text('.world-time > div', `ДЕНЬ ${state.world.day}`);
  text(
    '.world-time > span',
    `Год ${calendar.year} · ${calendar.season} · ` +
    `Месяц ${calendar.month}, день ${calendar.dayOfMonth}`
  );

  text('.location-name', player.region);
  text('.location-detail', player.location);
}

function refreshScreen() {
  if (!state) return;

  const player = state.player;
  const statistics = state.statistics;
  const screen = currentScreen();

  if (screen === 'home') {
    text('#view-title', player.location);
    text(
      '#view-description',
      `${player.region}. Мир продолжает жить своей жизнью.`
    );
    text(
      '#activity-text',
      `Живых NPC: ${statistics.alive} · ` +
      `Семей: ${statistics.families} · День ${state.world.day}`
    );
  }

  if (screen === 'character') {
    text('#view-title', 'Досье персонажа');
    text(
      '#view-description',
      `${player.name} · ${player.age} лет · ${player.family}. ` +
      `Талант: ${player.talent}.`
    );
    text(
      '#activity-text',
      `Ранг ${player.rank} · Ступень ${player.stage}/4 · ` +
      `Здоровье ${player.health}/100`
    );
  }

  if (screen === 'cultivation') {
    text('#view-title', 'Путь культивации');
    text(
      '#view-description',
      `${Game.getRankName(player.rank)} · ` +
      `ступень ${player.stage}/4. ` +
      `Эссенция: ${player.essence}/${player.max_essence}.`
    );
    text(
      '#activity-text',
      `Стоимость попытки: ${state.cultivation.cost} эссенции.`
    );
  }

  if (screen === 'inventory') {
    text('#view-title', 'Инвентарь');
    text(
      '#view-description',
      `Первобытные камни: ${player.stones}.`
    );
    text(
      '#activity-text',
      `Травы: ${player.herbs} · Мясо: ${player.meat}`
    );
  }

  if (screen === 'travel') {
    text('#view-title', 'Путешествия');
    text(
      '#view-description',
      `Ты находишься: ${player.region} — ${player.location}.`
    );
    text(
      '#activity-text',
      'В текущем прототипе переход ведёт в другую локацию региона и продвигает мир на один день.'
    );

    const firstAction = document.querySelector(
      '#scene-actions .action-button'
    );

    if (firstAction) {
      firstAction.textContent = 'Отправиться в путь';
    }
  }

  if (screen === 'npcs' || screen === 'map') {
    text(
      '#activity-text',
      `Живых NPC: ${statistics.alive} · ` +
      `Семей: ${statistics.families} · ` +
      `Активных путешествий NPC: ${statistics.activeTrips}`
    );
  }

  window.__PATH_OF_GU_STATE__ = state;
  if (typeof window.renderRichView === 'function') {
    window.renderRichView(document.body.dataset.currentScreen || screen, state, null);
  }
}

async function reloadState() {
  state = await Game.loadGameState(database.query);
  window.__PATH_OF_GU_STATE__ = state;
  refreshTopbar();
  refreshScreen();
}

async function openGame(menuAction, menuButton) {
  if (busy) return;

  busy = true;
  if (menuButton) menuButton.disabled = true;

  try {
    database = await initDatabase();
    state = await Game.loadGameState(database.query);

    const startMenu = document.getElementById('start-menu');
    const gameApp = document.getElementById('game-app');

    if (startMenu) startMenu.hidden = true;
    if (gameApp) gameApp.hidden = false;

    const requestedScreen =
      menuAction === 'settings' ? 'settings' : 'home';

    if (typeof window.setScreen === 'function') {
      window.setScreen(requestedScreen);
    }

    refreshTopbar();
    refreshScreen();

    if (menuAction === 'load-game') {
      showLog(
        `Загружено локальное сохранение. День мира: ${state.world.day}.`
      );
    } else if (menuAction === 'settings') {
      showLog('Открыты настройки. Сохранение мира не изменено.');
    } else {
      showLog(
        `Мир загружен. День ${state.world.day}. ` +
        `Живых NPC: ${state.statistics.alive}.`
      );
    }
  } catch (error) {
    console.error('[Path of Gu] Не удалось открыть игру:', error);

    const message =
      'Не удалось открыть локальное сохранение. ' +
      'Оно не перезаписывалось. ' +
      (error?.message || '');

    showLog(message);
    window.alert(message);
  } finally {
    busy = false;
    if (menuButton) menuButton.disabled = false;
  }
}

async function runAction(button, action) {
  if (busy) return;

  if (!database || !state) {
    showLog('Сначала открой игру через меню.');
    return;
  }

  busy = true;
  button.disabled = true;

  let message;

  try {
    message = await action();
  } catch (error) {
    console.error('[Path of Gu] Действие не выполнено:', error);
    showLog(
      'Действие не выполнено. ' +
      'Проверь состояние сохранения и повтори попытку.'
    );
    busy = false;
    button.disabled = false;
    return;
  }

  try {
    await reloadState();
    showLog(message);
  } catch (error) {
    console.error('[Path of Gu] Ошибка обновления интерфейса:', error);
    showLog(
      'Действие выполнено, но не удалось обновить отображение. ' +
      'Перезапусти игру и проверь сохранение.'
    );
  } finally {
    busy = false;
    button.disabled = false;
  }
}

function onDocumentClick(event) {
  const target = event.target instanceof Element
    ? event.target
    : event.target?.parentElement;

  if (!target) return;

  const menuButton = target.closest('[data-menu-action]');

  if (menuButton) {
    const menuAction = menuButton.dataset.menuAction;

    if (
      menuAction === 'continue' ||
      menuAction === 'load-game' ||
      menuAction === 'settings'
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void openGame(menuAction, menuButton);
      return;
    }

    if (menuAction === 'new-game') {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.alert(
        'Создание отдельных миров ещё разрабатывается. ' +
        'Текущее сохранение не будет сброшено.'
      );
      return;
    }

    if (menuAction === 'exit') {
      event.preventDefault();
      event.stopImmediatePropagation();

      if (Capacitor?.getPlatform?.() === 'android' && App?.exitApp) {
        void App.exitApp().catch((error) => {
          console.error('[Path of Gu] Не удалось закрыть приложение:', error);
          window.alert('Не удалось закрыть приложение.');
        });
      } else {
        window.alert('Выход доступен в Android-приложении.');
      }
      return;
    }
  }

  const engineBtn = target.closest('[data-engine-action]');
  if (engineBtn) {
    const engineAction = engineBtn.dataset.engineAction;
    let action = null;

    if (engineAction === 'cultivate') {
      action = async () => {
        const result = await Game.cultivate(database);
        return result.message;
      };
    } else if (engineAction === 'travel') {
      action = async () => {
        const result = await Game.travel(database);
        const date = result.calendar;
        return (
          `Ты прибыл в ${result.destination}.\n` +
          `День ${result.day} · год ${date.year} · ${date.season}.`
        );
      };
    } else if (engineAction === 'profile') {
      action = async () => Game.getCharacterProfile(state.player);
    } else if (engineAction === 'inventory') {
      action = async () =>
        `Первобытные камни: ${state.player.stones}\n` +
        `Травы: ${state.player.herbs}\n` +
        `Мясо: ${state.player.meat}`;
    }

    if (action) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void runAction(engineBtn, action);
    }
    return;
  }

  const button = target.closest(
    '#scene-actions .action-button'
  );

  if (!button || button.dataset.subscreen) return;

  const label = button.textContent.trim();

  if (label === 'Вернуться на главную' || label === 'К списку раздела') return;

  const screen = currentScreen();
  let action = null;

  if (screen === 'travel') {
    action = async () => {
      const result = await Game.travel(database);
      const date = result.calendar;

      return (
        `Ты прибыл в ${result.destination}.\n` +
        `День ${result.day} · год ${date.year} · ${date.season}.`
      );
    };
  } else if (
    screen === 'home' &&
    label === 'Исследовать окрестности'
  ) {
    action = async () => {
      const result = await Game.travel(database);

      return (
        `Ты прибыл в ${result.destination}. ` +
        `Наступил день ${result.day}.`
      );
    };
  }

  if (!action) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  void runAction(button, action);
}

export function startPathOfGuClient(App, Capacitor) {
  if (installed) return;
  installed = true;

  if (Capacitor?.getPlatform?.() === 'android' && App?.addListener) {
    void App.addListener('backButton', () => {
      const startMenu = document.getElementById('start-menu');

      if (startMenu && !startMenu.hidden) {
        void App.exitApp().catch((error) => {
          console.error('[Path of Gu] Не удалось закрыть приложение:', error);
        });
        return;
      }

      const screen = document.body.dataset.currentScreen || 'home';

      if (screen !== 'home') {
        if (typeof window.goBack === 'function') {
          window.goBack();
        }
        return;
      }

      void App.exitApp().catch((error) => {
        console.error('[Path of Gu] Не удалось закрыть приложение:', error);
      });
    }).catch((error) => {
      console.error('[Path of Gu] Не удалось подключить Android Back:', error);
    });
  }

  document.addEventListener('click', onDocumentClick, true);

  const originalSetScreen = window.setScreen;

  if (typeof originalSetScreen === 'function') {
    window.setScreen = function (screenId) {
      const result = originalSetScreen.call(this, screenId);
      refreshScreen();
      return result;
    };
  }

  if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(() => refreshScreen());

    document.querySelectorAll('[data-screen]').forEach((button) => {
      observer.observe(button, {
        attributes: true,
        attributeFilter: ['class']
      });
    });
  }
}
