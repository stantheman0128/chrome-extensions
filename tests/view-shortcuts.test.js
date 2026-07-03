'use strict';

// v1.19.0 — R/S keyboard view shortcuts + discard-risk hand-total badge.
// Drives createPanel()/render() inside jsdom (same approach as ui-smoke).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cst, document } = require('./helpers/setup');

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const KeyboardEvent = global.window.KeyboardEvent;

function pressKey(key, target) {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true });
  (target || document).dispatchEvent(ev);
}

const inStatsView = () =>
  !!document.querySelector('#cst-resources [data-res="s-block"]');

test('S and R keys switch between the Stats and Resources views', async () => {
  cst.resetState();
  cst.getPlayer('StanTheMan01', '#CF4449');
  cst.createPanel();
  cst.render();

  assert.equal(inStatsView(), false, 'starts in the Resources (cards) view');

  pressKey('s');
  await sleep(250); // the directional slide re-renders after ~160 ms
  assert.equal(inStatsView(), true, 'S switches to the Stats view');

  pressKey('R'); // uppercase must work too
  await sleep(250);
  assert.equal(inStatsView(), false, 'R switches back to the Resources view');
});

test('view keys are ignored while typing in an input (chat box)', async () => {
  assert.equal(inStatsView(), false);
  const input = document.createElement('input');
  document.body.appendChild(input);
  pressKey('s', input);
  await sleep(250);
  assert.equal(inStatsView(), false, 'typing "s" in an input must not switch views');
  input.remove();
});

test('view keys are ignored with modifier keys held (Ctrl+R etc.)', async () => {
  const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true });
  document.dispatchEvent(ev);
  await sleep(250);
  assert.equal(inStatsView(), false, 'Ctrl+S must not switch views');
});

test('C key collapses and expands the whole panel', async () => {
  cst.resetState();
  cst.getPlayer('StanTheMan01', '#CF4449');
  cst.createPanel();
  cst.render();

  const title = document.querySelector('#cst-title');
  assert.notEqual(title.style.display, 'none', 'panel starts expanded');

  pressKey('c');
  assert.equal(title.style.display, 'none', 'C collapses to the dice icon');

  pressKey('C'); // uppercase too
  assert.notEqual(title.style.display, 'none', 'C again expands it back');
});

test('C key is ignored while typing in an input', () => {
  const title = document.querySelector('#cst-title');
  assert.notEqual(title.style.display, 'none');
  const input = document.createElement('input');
  document.body.appendChild(input);
  pressKey('c', input);
  assert.notEqual(title.style.display, 'none', 'typing "c" must not collapse');
  input.remove();
});

test('P key toggles the pip mode (coverage ⇄ expected) and persists it', () => {
  cst.resetState();
  cst.getPlayer('StanTheMan01', '#CF4449');
  cst.createPanel();
  cst.render();

  assert.equal(cst.getUiState().pipMode, 'unweighted', 'starts in coverage mode');
  pressKey('p');
  assert.equal(cst.getUiState().pipMode, 'expected', 'P switches to expected cards/roll');
  assert.equal(JSON.parse(localStorage.getItem('colonist-stats-tracker:ui')).pipMode, 'expected',
    'the mode is persisted like the ⚅ click');
  pressKey('P'); // uppercase must work too
  assert.equal(cst.getUiState().pipMode, 'unweighted', 'P again switches back');
});

test('P key is ignored while typing in an input (chat box)', () => {
  const input = document.createElement('input');
  document.body.appendChild(input);
  pressKey('p', input);
  assert.equal(cst.getUiState().pipMode, 'unweighted', 'typing "p" must not toggle');
  input.remove();
});

test('P key is ignored while the panel is collapsed (like the other section keys)', () => {
  pressKey('c');   // collapse
  pressKey('p');
  assert.equal(cst.getUiState().pipMode, 'unweighted', 'no pip toggle while collapsed');
  pressKey('c');   // restore for later tests
});

// The hand-total badge is the last span inside the name cell (row's 1st child).
const handBadge = (name) => {
  const row = document.querySelector(`[data-prow="${name}"]`);
  return row && row.firstElementChild ? row.firstElementChild.lastElementChild : null;
};
const isRed = (el) => /#c0533a/i.test((el && el.getAttribute('style')) || '');

test('discard-risk badge follows the limit: 4-player table (limit 7) reddens above 7', () => {
  cst.resetState();
  // 4 players → headcount rule gives a discard limit of 7.
  const fat = cst.getPlayer('FatHand', '#CF4449');
  cst.giveResource(fat, 'grain', 5); cst.giveResource(fat, 'lumber', 3); // 8 cards
  const safe = cst.getPlayer('SafeHand', '#285FBD');
  cst.giveResource(safe, 'brick', 7); // exactly 7
  cst.getPlayer('P3', '#228103');
  cst.getPlayer('P4', '#CF6B2E');
  cst.render();

  assert.ok(handBadge('FatHand') && handBadge('SafeHand'), 'badges rendered');
  assert.equal(isRed(handBadge('FatHand')), true, '8 cards > limit 7 → red');
  assert.equal(isRed(handBadge('SafeHand')), false, '7 cards == limit → normal');
});

test('discard-risk badge follows the limit: 2-player table (limit 10) only reddens above 10', () => {
  cst.resetState();
  const a = cst.getPlayer('A', '#CF4449');   // 2 players → limit 10
  for (const r of ['grain', 'lumber', 'brick', 'wool', 'ore']) cst.giveResource(a, r, 2); // 10 cards
  const b = cst.getPlayer('B', '#285FBD');
  for (const r of ['grain', 'lumber', 'brick', 'wool', 'ore']) cst.giveResource(b, r, 2);
  cst.giveResource(b, 'grain', 1); // 11 cards
  cst.render();

  assert.equal(isRed(handBadge('A')), false, '10 cards == limit 10 → normal');
  assert.equal(isRed(handBadge('B')), true, '11 cards > limit 10 → red');
});
