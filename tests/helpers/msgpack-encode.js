'use strict';

// Minimal MessagePack encoder — the inverse of msgpack.js's decoder, only the
// types colonist frames use (str/int/float/bool/nil/array/map). Numeric keys in
// colonist's index maps are strings on the wire, matching JSON object keys.
// Shared by every test that feeds REAL bytes through ws-inspector's pipeline
// (extracted from ws-inspector-relay.test.js). Callers should round-trip each
// frame through the production decoder before trusting it — see roundTrip there.
function encode(value) {
  const out = [];
  const u32 = (n) => out.push((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
  function writeStr(s) {
    const bytes = Buffer.from(s, 'utf-8');
    const n = bytes.length;
    if (n <= 0x1f) out.push(0xa0 | n);
    else if (n <= 0xff) out.push(0xd9, n);
    else if (n <= 0xffff) out.push(0xda, (n >> 8) & 0xff, n & 0xff);
    else { out.push(0xdb); u32(n); }
    for (const b of bytes) out.push(b);
  }
  function write64(prefix, big) {
    out.push(prefix);
    const buf = Buffer.alloc(8);
    prefix === 0xcf ? buf.writeBigUInt64BE(big, 0) : buf.writeBigInt64BE(big, 0);
    for (const b of buf) out.push(b);
  }
  function writeInt(n) {
    if (n >= 0 && n <= 0x7f) { out.push(n); return; }
    if (n < 0 && n >= -32) { out.push(n & 0xff); return; }
    if (n >= 0 && n <= 0xff) { out.push(0xcc, n); return; }
    if (n >= 0 && n <= 0xffff) { out.push(0xcd, (n >> 8) & 0xff, n & 0xff); return; }
    if (n >= 0 && n <= 0xffffffff) { out.push(0xce); u32(n >>> 0); return; }
    if (n >= 0) { write64(0xcf, BigInt(n)); return; }       // uint64 (e.g. startTime)
    if (n >= -128) { out.push(0xd0, n & 0xff); return; }
    if (n >= -32768) { out.push(0xd1, (n >> 8) & 0xff, n & 0xff); return; }
    if (n >= -2147483648) { out.push(0xd2); u32(n >>> 0); return; }
    write64(0xd3, BigInt(n));                                // int64
  }
  function writeFloat(n) {
    out.push(0xcb);
    const buf = Buffer.alloc(8); buf.writeDoubleBE(n, 0);
    for (const b of buf) out.push(b);
  }
  function write(v) {
    if (v === null || v === undefined) { out.push(0xc0); return; }
    if (typeof v === 'boolean') { out.push(v ? 0xc3 : 0xc2); return; }
    if (typeof v === 'number') { Number.isInteger(v) ? writeInt(v) : writeFloat(v); return; }
    if (typeof v === 'string') { writeStr(v); return; }
    if (Array.isArray(v)) {
      const n = v.length;
      if (n <= 0x0f) out.push(0x90 | n);
      else if (n <= 0xffff) out.push(0xdc, (n >> 8) & 0xff, n & 0xff);
      else { out.push(0xdd); u32(n); }
      for (const item of v) write(item);
      return;
    }
    const keys = Object.keys(v);
    const n = keys.length;
    if (n <= 0x0f) out.push(0x80 | n);
    else if (n <= 0xffff) out.push(0xde, (n >> 8) & 0xff, n & 0xff);
    else { out.push(0xdf); u32(n); }
    for (const k of keys) { writeStr(k); write(v[k]); }
  }
  write(value);
  return new Uint8Array(out);
}

module.exports = { encode };
