'use strict';

// MV3 service worker (new in 1.149): the content script hands over the
// serialized WS capture and we land it in Downloads/colonist-logs/ via
// chrome.downloads — the only API that can target a subfolder (an anchor
// download always hits the Downloads root). Data URL because
// URL.createObjectURL does not exist in a service worker.
const FOLDER = 'colonist-logs/';

function handleMessage(msg, sender, sendResponse) {
  const req = msg && msg.cstDownload;
  if (!req || typeof req.json !== 'string' || typeof req.filename !== 'string') return false;
  // The filename is built by our own content script, but the message channel is
  // page-adjacent — strip separators so nothing can climb out of the folder.
  const leaf = req.filename.replace(/[\\/]/g, '_');
  let url;
  try {
    url = 'data:application/json;base64,' + Buffer2b64(req.json);
  } catch (e) {
    sendResponse({ ok: false, error: 'encode: ' + e });
    return true;
  }
  chrome.downloads.download({ url, filename: FOLDER + leaf, conflictAction: 'uniquify' }, (id) => {
    const err = chrome.runtime && chrome.runtime.lastError;
    sendResponse(err || id == null ? { ok: false, error: (err && err.message) || 'no download id' }
                                   : { ok: true, id });
  });
  return true;   // async sendResponse
}

// UTF-8 → base64 without atob/Buffer assumptions: btoa exists in both the
// worker and Node ≥16 test harness; TextEncoder handles the multibyte names.
function Buffer2b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  const CHUNK = 0x8000;   // avoid call-stack limits on multi-MB captures
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener(handleMessage);
}

// Node test harness (no chrome here at load time).
if (typeof module !== 'undefined' && module.exports) module.exports = { handleMessage, FOLDER };
