'use strict';

// The content-script side of the game-log download feature (1.148 auto-save,
// 1.149 button + service-worker routing). Stan's chosen flow: a header BUTTON
// downloads on demand (download == "I want this game analyzed"); the per-game
// auto-save stays available but defaults OFF. The dump travels
// inspector → content → service worker (chrome.downloads → Downloads/colonist-logs/),
// falling back to the inspector's legacy anchor download when the worker is
// unreachable.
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

function collect(flag) {
  const got = [];
  const listener = (e) => { if (e.data && e.data[flag]) got.push({ event: e, data: e.data }); };
  window.addEventListener('message', listener);
  return { got, stop: () => window.removeEventListener('message', listener) };
}

test('autoSaveLog defaults OFF (the button is the primary path since 1.149)', () => {
  assert.equal(cst.getUiState().autoSaveLog, false);
});

test('createPanel hydrates a saved opt-IN back into uiState', () => {
  localStorage.setItem(UI_KEY, JSON.stringify({ autoSaveLog: true }));
  cst.createPanel();
  assert.equal(cst.getUiState().autoSaveLog, true, 'the persisted opt-in survives a reload');
});

test('the ⋮ menu item flips the toggle, persists it, and repaints its own label', () => {
  const btn = document.querySelector('#cst-menu button[data-act="autosave-log"]');
  assert.ok(btn, 'the ⋮ menu carries the auto-save toggle');
  assert.ok(btn.textContent.includes('☑'), 'label shows ON (hydrated opt-in)');

  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(cst.getUiState().autoSaveLog, false, 'click turns it off');
  assert.equal(JSON.parse(localStorage.getItem(UI_KEY)).autoSaveLog, false, 'and persists it');
  assert.ok(btn.textContent.includes('☐'), 'label repaints in place (menu stays open)');

  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(cst.getUiState().autoSaveLog, true, 'click again turns it on');
  assert.equal(JSON.parse(localStorage.getItem(UI_KEY)).autoSaveLog, true);
});

test('the header 💾 button requests the inspector dump on click', async () => {
  const btn = document.querySelector('#cst-savelog');
  assert.ok(btn, 'the header carries the download-log button');
  const sink = collect('__cstDumpReq');
  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await waitFor(sink.got, 1);
  sink.stop();
  assert.equal(sink.got.length, 1, 'one dump request posted');
  assert.match(sink.got[0].data.filename, /^cst-game-.+\.json$/);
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

test('requestWsLogSave posts a trusted __cstDumpReq with a per-game filename', async () => {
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
  const sink = collect('__cstDumpReq');
  cst.state.gameEndTs = new Date(2026, 6, 2, 23, 30).getTime();
  cst.requestWsLogSave();
  await waitFor(sink.got, 1);
  sink.stop();

  assert.equal(sink.got.length, 1, 'exactly one dump request posted');
  assert.equal(sink.got[0].data.filename, 'cst-game-abc123-20260702-2330.json',
    'filename carries the LITERAL game id and the end-of-game stamp');
  assert.equal(cst.isTrustedCstPageMessage(sink.got[0].event), true,
    'the request passes the same trust bar the inspector applies');
});

test('a __cstDump reply is forwarded to the service worker for a foldered download', () => {
  const sent = [];
  global.chrome = {
    runtime: {
      lastError: undefined,
      sendMessage(msg, cb) { sent.push(msg); cb({ ok: true }); },
    },
  };
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { __cstDump: { filename: 'cst-game-abc123-x.json', json: '{"log":{}}' } },
  }));
  delete global.chrome;
  assert.equal(sent.length, 1, 'one runtime message to the worker');
  assert.equal(sent[0].cstDownload.filename, 'cst-game-abc123-x.json');
  assert.equal(sent[0].cstDownload.json, '{"log":{}}');
});

test('worker unreachable → falls back to the inspector anchor download', async () => {
  // no chrome.runtime at all (orphaned content script / worker dead)
  const sink = collect('__cstSaveReq');
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { __cstDump: { filename: 'cst-game-fb1.json', json: '{}' } },
  }));
  await waitFor(sink.got, 1);
  assert.equal(sink.got.length, 1, 'the legacy anchor path was requested');
  assert.equal(sink.got[0].data.filename, 'cst-game-fb1.json');

  // worker answered but refused (downloads API error) → same fallback
  global.chrome = {
    runtime: {
      lastError: undefined,
      sendMessage(msg, cb) { cb({ ok: false, error: 'boom' }); },
    },
  };
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { __cstDump: { filename: 'cst-game-fb2.json', json: '{}' } },
  }));
  delete global.chrome;
  await waitFor(sink.got, 2);
  sink.stop();
  assert.equal(sink.got.length, 2, 'a worker-side failure also falls back');
  assert.equal(sink.got[1].data.filename, 'cst-game-fb2.json');
});
