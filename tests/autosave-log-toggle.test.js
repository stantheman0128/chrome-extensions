'use strict';

// The content-script side of the auto-download feature (1.148.0): a persisted
// uiState.autoSaveLog toggle (⋮ menu, default ON), and onGameWon scheduling a
// delayed __cstSaveReq post to the main-world inspector. The delay exists so the
// last frames (final trades / VP reveal) land in the harvest before the dump.
//
// Order matters: "default" must run before createPanel hydrates a seeded value,
// and createPanel can run only once per process (panel guard) — same in-file
// ordering convention as lifecycle.test.js.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cst, relayFullState } = require('./helpers/setup');

const UI_KEY = 'colonist-stats-tracker:ui';
const HISTORY_KEY = 'cst-history';

function mockStorage() {
  const store = { [HISTORY_KEY]: [] };
  global.chrome = {
    storage: { local: {
      get(keys, cb) { cb({ [HISTORY_KEY]: store[HISTORY_KEY] }); },
      set(obj) { Object.assign(store, obj); },
    } },
  };
  return store;
}

// jsdom delivers window.postMessage on a later macrotask — poll until the
// collector has what we need (ws-inspector-relay.test.js's waitFor convention).
function waitFor(got, count, maxTicks = 50) {
  return new Promise((resolve) => {
    let ticks = 0;
    const step = () => {
      if (got.length >= count || ticks >= maxTicks) return resolve();
      ticks += 1;
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
  });
}

test('autoSaveLog defaults ON (before any UI hydration)', () => {
  assert.equal(cst.getUiState().autoSaveLog, true);
});

test('createPanel hydrates a saved OFF back into uiState', () => {
  localStorage.setItem(UI_KEY, JSON.stringify({ autoSaveLog: false }));
  cst.createPanel();
  assert.equal(cst.getUiState().autoSaveLog, false, 'the persisted opt-out survives a reload');
});

test('the ⋮ menu item flips the toggle, persists it, and repaints its own label', () => {
  const btn = document.querySelector('#cst-menu button[data-act="autosave-log"]');
  assert.ok(btn, 'the ⋮ menu carries the auto-save toggle');
  assert.ok(btn.textContent.includes('☐'), 'label shows OFF (hydrated state)');

  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(cst.getUiState().autoSaveLog, true, 'click turns it on');
  assert.equal(JSON.parse(localStorage.getItem(UI_KEY)).autoSaveLog, true, 'and persists it');
  assert.ok(btn.textContent.includes('☑'), 'label repaints in place (menu stays open)');

  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(cst.getUiState().autoSaveLog, false, 'click again turns it off');
  assert.equal(JSON.parse(localStorage.getItem(UI_KEY)).autoSaveLog, false);
});

test('onGameWon schedules the save request when the toggle is ON', () => {
  mockStorage();
  cst.startNextGame();
  cst.getPlayer('Me', '#c00');
  cst.getUiState().autoSaveLog = true;
  cst.onGameWon('Me');
  assert.notEqual(cst.getAutoSaveLogTimer(), null, 'a delayed save is pending');
  delete global.chrome;
});

test('startNextGame cancels a pending save from the previous game', () => {
  cst.startNextGame();
  assert.equal(cst.getAutoSaveLogTimer(), null, 'the new game wiped the stale timer');
});

test('onGameWon schedules nothing when the toggle is OFF', () => {
  mockStorage();
  cst.getUiState().autoSaveLog = false;
  cst.onGameWon('Me');
  assert.equal(cst.getAutoSaveLogTimer(), null);
  delete global.chrome;
  cst.startNextGame();   // leave lifecycle clean for any later test
});

test('requestWsLogSave posts a trusted __cstSaveReq with a per-game filename', async () => {
  assert.equal(typeof cst.requestWsLogSave, 'function');
  // Seed the board's gameId through the real full-state path — without this the
  // filename silently falls back to 'cst-game-game-…' and the assertion below
  // would pass with the gameId plumbing completely broken (adversarial review
  // proved it by mutation: a gameId→gameID typo kept the whole suite green).
  relayFullState({
    gameSettings: { id: 'abc123' },
    gameState: { playerColor: 1, mapState: { tileHexStates: {}, tileCornerStates: {} }, playerStates: {} },
    playerUserStates: [{ selectedColor: 1, username: 'Me' }],
  });
  const got = [];
  const listener = (e) => {
    if (e.data && e.data.__cstSaveReq) got.push({ event: e, data: e.data });
  };
  window.addEventListener('message', listener);
  cst.state.gameEndTs = new Date(2026, 6, 2, 23, 30).getTime();
  cst.requestWsLogSave();
  await waitFor(got, 1);
  window.removeEventListener('message', listener);

  assert.equal(got.length, 1, 'exactly one save request posted');
  assert.equal(got[0].data.filename, 'cst-game-abc123-20260702-2330.json',
    'filename carries the LITERAL game id and the end-of-game stamp');
  assert.equal(cst.isTrustedCstPageMessage(got[0].event), true,
    'the request passes the same trust bar the inspector applies');
});
