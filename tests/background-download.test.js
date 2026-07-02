'use strict';

// The MV3 service worker (background.js, new in 1.149): lands the serialized WS
// capture in Downloads/colonist-logs/ via chrome.downloads — the only API that
// can target a subfolder (an anchor download always hits the Downloads root).

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { handleMessage, FOLDER } = require('../colonist-stats-tracker/background.js');

function mockChrome() {
  const calls = [];
  global.chrome = {
    runtime: { lastError: undefined },
    downloads: {
      download(opts, cb) { calls.push(opts); cb(41); },
    },
  };
  return calls;
}

test('a cstDownload message lands in the colonist-logs/ subfolder, uniquified', () => {
  const calls = mockChrome();
  const responses = [];
  const async = handleMessage(
    { cstDownload: { filename: 'cst-game-abc123-20260702-2330.json', json: '{"log":{}}' } },
    {}, (r) => responses.push(r));
  assert.equal(async, true, 'keeps the message channel open for the async response');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].filename, FOLDER + 'cst-game-abc123-20260702-2330.json');
  assert.equal(calls[0].conflictAction, 'uniquify');
  assert.match(calls[0].url, /^data:application\/json;base64,/);
  assert.equal(Buffer.from(calls[0].url.split(',')[1], 'base64').toString('utf8'), '{"log":{}}',
    'the data URL round-trips the exact JSON');
  assert.deepEqual(responses, [{ ok: true, id: 41 }]);
  delete global.chrome;
});

test('path separators in the filename cannot escape the folder', () => {
  const calls = mockChrome();
  handleMessage({ cstDownload: { filename: '..\\..\\evil/x.json', json: '{}' } }, {}, () => {});
  assert.equal(calls.length, 1);
  assert.ok(calls[0].filename.startsWith(FOLDER), 'stays under colonist-logs/');
  assert.ok(!/[\\/]/.test(calls[0].filename.slice(FOLDER.length)),
    'no separators survive in the leaf name');
  delete global.chrome;
});

test('a downloads-API error is reported back (so the content script can fall back)', () => {
  const responses = [];
  global.chrome = {
    runtime: { lastError: { message: 'Download canceled' } },
    downloads: { download(opts, cb) { cb(undefined); } },
  };
  handleMessage({ cstDownload: { filename: 'x.json', json: '{}' } }, {}, (r) => responses.push(r));
  assert.equal(responses.length, 1);
  assert.equal(responses[0].ok, false);
  delete global.chrome;
});

test('unrelated messages are ignored (returns false, no download)', () => {
  const calls = mockChrome();
  assert.equal(handleMessage({ somethingElse: 1 }, {}, () => {}), false);
  assert.equal(handleMessage({ cstDownload: { filename: 42, json: '{}' } }, {}, () => {}), false);
  assert.equal(calls.length, 0);
  delete global.chrome;
});
