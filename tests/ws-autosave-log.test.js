'use strict';

// The inspector side of the auto-download feature (1.148.0): content.js posts a
// {__cstSaveReq, filename} window message at game end; ws-inspector (main world)
// answers by downloading its capture — the SAME dump __cstWS.save() has always
// produced by hand, now with a per-game filename. Also pins the cross-game
// harvest reset: colonist restarts gameLogState indices at 0 every game, so a
// stale logEntries map would shadow the whole next game behind the
// `!(k in logEntries)` dedupe (fine for the manual one-game captures this tool
// was built for, fatal for an every-game auto-save).
//
// Order matters in this file: the "nothing captured" test MUST run before any
// frame is fed — logEntries/buf are module state (same convention as
// lifecycle.test.js relying on in-process ordering).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
const window = dom.window;
global.window = window;
global.document = window.document;

const msgpack = require('../colonist-stats-tracker/msgpack.js');
window.__cstMsgpack = msgpack;
const { encode } = require('./helpers/msgpack-encode');

const inspector = require('../colonist-stats-tracker/ws-inspector.js');

// No createObjectURL under Node/jsdom; stub it and keep every Blob handed to it
// so a test can open the exact JSON the download would have carried. The
// inspector's bare `URL` resolves to Node's global (not window.URL) under the
// test harness — stub both so the resolution order can't silently change.
const savedBlobs = [];
const grabBlob = (blob) => { savedBlobs.push(blob); return 'blob:cst-test'; };
globalThis.URL.createObjectURL = grabBlob;
globalThis.URL.revokeObjectURL = () => {};
window.URL.createObjectURL = grabBlob;
window.URL.revokeObjectURL = () => {};

// Catch the download anchor's click at the document level (save() appends the <a>
// to <body> before clicking, so it bubbles). preventDefault keeps jsdom from
// attempting (and logging) a real navigation to the blob: URL.
const clicks = [];
document.addEventListener('click', (e) => {
  if (e.target && e.target.tagName === 'A') {
    clicks.push(e.target.download);
    e.preventDefault();
  }
});

function saveReq(filename) {
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { __cstSaveReq: true, filename },
  }));
}

function fullState(gameId, gameLogState) {
  return encode({
    id: '130',
    data: {
      type: 4,
      payload: {
        gameSettings: { id: gameId },
        gameState: { playerColor: 1, gameLogState },
        playerUserStates: [{ selectedColor: 1, username: 'Me', isBot: false }],
      },
    },
  });
}

test('a save request with nothing captured downloads nothing (no empty files)', () => {
  saveReq('cst-game-empty.json');
  assert.equal(clicks.length, 0, 'no anchor click before any frame was captured');
});

test('a save request downloads the capture under the requested filename', async () => {
  inspector.record('in', fullState('g1', { 0: { text: { type: 1, tag: 'g1-entry' } } }));
  saveReq('cst-game-g1-20260702-2330.json');

  assert.equal(clicks.length, 1, 'exactly one download anchor clicked');
  assert.equal(clicks[0], 'cst-game-g1-20260702-2330.json');
  const dump = JSON.parse(await savedBlobs[0].text());
  assert.equal(dump.log['0'].text.tag, 'g1-entry', 'the dump carries the harvested game log');
  assert.ok(dump.fullState, 'and the pinned full state (replayability)');
  assert.ok(Array.isArray(dump.frames) && dump.frames.length >= 1, 'and the frame buffer');
});

test('a save request without a filename (and console save()) keep the legacy name', () => {
  saveReq(undefined);
  assert.equal(clicks[1], 'cst-ws-frames.json', 'auto path falls back to the legacy name');
  window.__cstWS.save();
  assert.equal(clicks[2], 'cst-ws-frames.json', 'manual console path unchanged');
});

test('a NEW game\'s full state resets the log harvest (indices restart at 0)', () => {
  // game 2 arrives in the same tab session: same index 0, different game id
  inspector.record('in', fullState('g2', { 0: { text: { type: 1, tag: 'g2-entry' } } }));
  const log = window.__cstWS.allLog();
  assert.equal(log['0'].text.tag, 'g2-entry',
    'game 2\'s entry 0 must not be shadowed by game 1\'s stale entry 0');
  assert.equal(Object.keys(log).length, 1, 'game 1\'s harvest was dropped with its game');
});

test('a __cstDumpReq replies with the serialized capture instead of downloading', async () => {
  const got = [];
  const listener = (e) => { if (e.data && e.data.__cstDump) got.push(e.data.__cstDump); };
  window.addEventListener('message', listener);
  const clicksBefore = clicks.length;
  window.dispatchEvent(new window.MessageEvent('message', {
    data: { __cstDumpReq: true, filename: 'cst-game-g2-req.json' },
  }));
  await new Promise((resolve) => {
    let ticks = 0;
    const step = () => (got.length >= 1 || ticks++ >= 50) ? resolve() : setTimeout(step, 0);
    setTimeout(step, 0);
  });
  window.removeEventListener('message', listener);

  assert.equal(got.length, 1, 'one dump reply posted to the content script');
  assert.equal(got[0].filename, 'cst-game-g2-req.json', 'filename echoed for the download');
  const dump = JSON.parse(got[0].json);
  assert.ok(dump.log && Object.keys(dump.log).length >= 1, 'the reply carries the harvested log');
  assert.equal(clicks.length, clicksBefore, 'a dump request does NOT anchor-download anything');
});

test('a reconnect full state for the SAME game keeps the harvest intact', () => {
  inspector.record('in', encode({
    id: '130',
    data: { type: 91, payload: { diff: { gameLogState: { 1: { text: { type: 2, tag: 'g2-second' } } } } } },
  }));
  inspector.record('in', fullState('g2', { 0: { text: { type: 1, tag: 'g2-entry' } } }));   // re-sync, same id
  const log = window.__cstWS.allLog();
  assert.equal(Object.keys(log).length, 2, 'same-game re-sync must NOT wipe earlier entries');
  assert.equal(log['1'].text.tag, 'g2-second');
});
