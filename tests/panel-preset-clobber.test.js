'use strict';

// v1.151.0 regression — "the panel forgets my saved Large size" (Stan).
//
// Root cause: the ResizeObserver's debounced preset write checks
// uiState.panelCollapsed at SCHEDULE time but fires 250ms later with a CAPTURED
// width. The collapse/expand toggle animates the host width (36px ⇄ preset), so
// an observer event from an animation frame — or one scheduled just before an
// auto-collapse (game end / lobby posture) — lands its write after the state
// changed and clobbers presets.large with a transient width. Next game start
// expands to the clobbered value → the panel comes back small.
//
// The fix: re-check state at WRITE time, read the LIVE width (not the captured
// frame), and ignore observer events inside the programmatic-animation window.

const { test } = require('node:test');
const assert = require('node:assert/strict');

// Install a capturable ResizeObserver BEFORE content.js is required — jsdom has
// none, so the panel's observer block is normally skipped entirely in tests.
let roCb = null;
global.ResizeObserver = class {
  constructor(cb) { roCb = cb; }
  observe() {}
};

const { cst, document } = require('./helpers/setup');

const UI_KEY = 'colonist-stats-tracker:ui';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const storedLargeWidth = () => {
  const ui = JSON.parse(localStorage.getItem(UI_KEY)) || {};
  return ui.presets && ui.presets.large && ui.presets.large.width;
};

// The collapse toggle lives on the drag handler: mousedown on the header (the
// 🎲 glyph) + mouseup without movement == a click, same path the user takes.
function mouseClick(target) {
  target.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
}

let host, glyph, fakeW = 560;

test('setup: panel with a saved 560px Large preset and a live-width stub', () => {
  cst.resetState();
  cst.getPlayer('StanTheMan01', '#CF4449');
  cst.createPanel();
  cst.render();
  assert.ok(roCb, 'the panel registered its ResizeObserver');
  host = document.getElementById('colonist-stats-tracker');
  glyph = host.querySelector('#cst-glyph');
  assert.ok(host && glyph);
  // jsdom has no layout — drive the width the observer reads.
  Object.defineProperty(host, 'offsetWidth', { get: () => fakeW, configurable: true });
  // Stan pressed "Save current as Large" at 560px.
  const ui = JSON.parse(localStorage.getItem(UI_KEY)) || {};
  ui.presets = { large: { left: 16, top: 16, width: 560 }, small: { left: 16, top: 16, width: 252 } };
  localStorage.setItem(UI_KEY, JSON.stringify(ui));
  assert.equal(storedLargeWidth(), 560);
});

test('a pending width write must NOT clobber the preset once the panel collapsed', async () => {
  fakeW = 150; roCb();          // an animation-frame resize observed while still expanded
  mouseClick(glyph);            // auto/manual collapse lands before the 250ms debounce fires
  assert.equal(cst.getUiState().panelCollapsed, true, 'panel is now collapsed');
  await sleep(350);             // let the debounced write elapse AFTER the collapse
  assert.equal(storedLargeWidth(), 560,
    'the stale scheduled write must not overwrite the saved Large preset');
});

test('mid-expand animation frames must NOT be recorded as the preset', async () => {
  mouseClick(glyph);            // collapsed → a click expands (starts the 36→560 animation)
  assert.equal(cst.getUiState().panelCollapsed, false, 'panel is expanding');
  fakeW = 300; roCb();          // an observer event from a transition frame
  await sleep(350);
  assert.equal(storedLargeWidth(), 560,
    'a transient animation width must not overwrite the saved Large preset');
});

test('a real user resize (after the animation settles) still saves the preset', async () => {
  await sleep(450);             // leave the programmatic-animation window
  fakeW = 600; roCb();          // corner drag to 600px
  await sleep(350);
  assert.equal(storedLargeWidth(), 600, 'genuine resizes keep updating the active preset');
});
