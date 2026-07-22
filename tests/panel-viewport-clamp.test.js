'use strict';

// v1.152.0 regression — "the panel doesn't show up any more" (Stan, 2026-07-23).
//
// Root cause: the panel position was written straight through on every path
// (createPanel's cssText, applyPreset, the drag mousemove) with no viewport
// bound, and the result is persisted as a preset. So any position that later
// falls outside the window survives reloads forever. Stan's stored large preset
// was top:822 against an 825px-tall window: 3 visible pixels out of a 447px
// panel, indistinguishable from "the extension is broken".
//
// It does not take a deliberate drag off-screen to get there — shrinking the
// window, opening the bookmarks bar or changing the browser zoom is enough to
// strand a position that was on-screen when it was saved.
//
// The fix: one clamp helper that every position write goes through, plus a
// window resize handler so a position that is stranded by a viewport change is
// pulled back instead of waiting for the user to find it.

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { cst, document } = require('./helpers/setup');

const UI_KEY = 'colonist-stats-tracker:ui';

// jsdom reports 0 for every layout box. panel-preset-clobber.test.js stubs the
// host element directly, but createPanel measures the panel while building it —
// before a test can reach the element — so the stub has to live on the prototype
// and key off the panel's id. Every other element keeps reporting 0.
let panelW = 0, panelH = 0;
function stubSize(w, h) { panelW = w; panelH = h; }
for (const prop of ['offsetWidth', 'offsetHeight']) {
  Object.defineProperty(window.HTMLElement.prototype, prop, {
    configurable: true,
    get() {
      if (this.id !== 'colonist-stats-tracker') return 0;
      return prop === 'offsetWidth' ? panelW : panelH;
    },
  });
}

function setViewport(w, h) {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
}

const pos = (el) => ({
  left: Math.round(parseFloat(el.style.left) || 0),
  top: Math.round(parseFloat(el.style.top) || 0),
});

// Stan's exact numbers: a 563x447 panel parked at 1123,822 in a 1707x825 window.
const STRANDED = { left: 1123, top: 822, width: 563 };
const PANEL_H = 447;

let host;

test('setup: a stored preset that is off-screen for the current window', () => {
  setViewport(1707, 825);
  stubSize(STRANDED.width, PANEL_H);   // must be in place before createPanel measures
  localStorage.setItem(UI_KEY, JSON.stringify({
    presets: { large: STRANDED, small: { left: 16, top: 37, width: 252 } },
  }));
  cst.resetState();
  cst.createPanel();
  host = document.getElementById('colonist-stats-tracker');
  assert.ok(host, 'the panel was created');
});

test('createPanel must not place the panel outside the viewport', () => {
  // Before the fix this is top:822 against an 825px window — 3 visible pixels.
  const p = pos(host);
  assert.ok(p.top + PANEL_H <= window.innerHeight,
    `panel bottom ${p.top + PANEL_H} must fit inside the ${window.innerHeight}px window (got top ${p.top})`);
  assert.ok(p.left + STRANDED.width <= window.innerWidth,
    `panel right ${p.left + STRANDED.width} must fit inside the ${window.innerWidth}px window`);
  assert.ok(p.top >= 0 && p.left >= 0, 'panel must not sit above/left of the viewport origin');
});

test('shrinking the window pulls a now-stranded panel back into view', () => {
  host.style.left = '900px';
  host.style.top = '600px';
  stubSize(563, 447);
  setViewport(900, 500);            // window got shorter and narrower
  window.dispatchEvent(new window.Event('resize'));
  const p = pos(host);
  assert.ok(p.top + 447 <= 500, `panel bottom ${p.top + 447} must fit the new 500px height`);
  assert.ok(p.left + 563 <= 900, `panel right ${p.left + 563} must fit the new 900px width`);
});

test('dragging cannot strand the panel off-screen', () => {
  setViewport(1200, 800);
  stubSize(400, 300);
  host.style.left = '100px';
  host.style.top = '100px';
  const header = host.querySelector('#cst-header');
  assert.ok(header, 'the drag handle exists');
  header.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, clientX: 150, clientY: 120 }));
  // Yank the pointer far past the bottom-right corner.
  window.dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true, clientX: 5000, clientY: 5000 }));
  const p = pos(host);
  assert.ok(p.top + 300 <= 800, `dragged panel bottom ${p.top + 300} must stay inside the 800px window`);
  assert.ok(p.left + 400 <= 1200, `dragged panel right ${p.left + 400} must stay inside the 1200px window`);
  window.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
});

test('a position that already fits is left exactly where it is', () => {
  setViewport(1600, 900);
  stubSize(500, 400);
  host.style.left = '200px';
  host.style.top = '150px';
  window.dispatchEvent(new window.Event('resize'));
  assert.deepEqual(pos(host), { left: 200, top: 150 },
    'clamping must not nudge a panel that is already fully visible');
});

test('a panel taller/wider than the window pins to the origin rather than vanishing', () => {
  setViewport(400, 300);
  stubSize(600, 500);
  host.style.left = '250px';
  host.style.top = '250px';
  window.dispatchEvent(new window.Event('resize'));
  assert.deepEqual(pos(host), { left: 0, top: 0 },
    'an oversized panel must pin to 0,0 so its header stays grabbable');
});
