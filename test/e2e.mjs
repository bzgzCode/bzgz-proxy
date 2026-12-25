// End-to-end test for the proxy core. Usage: node --no-warnings e2e.mjs <core file> [v3]
// Simulates: Telegram client -> bridge page (real script served by the worker) -> worker -> Telegram upstream.
// Crypto on the client/upstream sides uses node:crypto streaming AES-CTR (independent of the core's WebCrypto code).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const file = process.argv[2], V4 = process.argv[3] !== 'v3';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'core-'));
let tmp = path.join(dir, 'core.mjs');
fs.copyFileSync(file, tmp);
// BZGZ_WRAP=<path to src/worker.js>: run the very same test through the wrapper that is deployed in front of the core (core stays untouched as core.js)
if (process.env.BZGZ_WRAP) {
  fs.copyFileSync(file, path.join(dir, 'core.js'));
  const wrap = fs.readFileSync(process.env.BZGZ_WRAP, 'utf8').match(/const WRAP = `([\s\S]*?)\n`;/)[1].replace(/\\\\/g, '\\');
  tmp = path.join(dir, 'wrapped.mjs');
  fs.writeFileSync(tmp, wrap);
}

/* ---- minimal Workers runtime ---- */
const R0 = globalThis.Response;
globalThis.Response = class extends R0 {
  constructor(b, i) { if (i && i.status === 101) { super(null, { status: 200, headers: i.headers }); this.webSocket = i.webSocket; this.is101 = true; } else super(b, i); }
  get status() { return this.is101 ? 101 : super.status; }
};
class MS extends EventTarget {
  constructor() { super(); this.peer = null; this.closed = false; }
  accept() {}
  send(d) { if (this.closed) throw new Error('closed'); const peer = this.peer, data = d instanceof Uint8Array ? d.slice().buffer : d; setTimeout(() => { if (!peer.closed) peer.dispatchEvent(Object.assign(new Event('message'), { data })); }, 0); }
  close() { if (this.closed) return; this.closed = true; const peer = this.peer; setTimeout(() => { peer.closed = true; peer.dispatchEvent(new Event('close')); this.dispatchEvent(new Event('close')); }, 0); }
}
const pair = () => { const a = new MS(), b = new MS(); a.peer = b; b.peer = a; return [a, b]; };
globalThis.WebSocketPair = function () { const [a, b] = pair(); this[0] = a; this[1] = b; };

/* ---- fake Telegram upstream (independent implementation with node:crypto) ---- */
const sha = (b) => crypto.createHash('sha256').update(b).digest();
const ups = [];
let repResp = null; const repBodies = [];
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://report.test/')) { repBodies.push(init && init.body); return new Response(typeof repResp === 'string' ? repResp : JSON.stringify(repResp)); }
  const m = String(url).match(/^https:\/\/kws(\d)(-1)?\.web\.telegram\.org\/apiws$/);
  if (!m) throw new Error('no network: ' + url);
  const [a, b] = pair();
  const up = { dc: Number(m[1]), media: !!m[2], got: Buffer.alloc(0), tag: null, closed: false, sock: b, started: false, buf: Buffer.alloc(0) };
  b.addEventListener('message', (ev) => {
    up.msgs = (up.msgs || 0) + 1; up.sizes = (up.sizes || []).concat(ev.data.byteLength);
    up.buf = Buffer.concat([up.buf, Buffer.from(ev.data)]);
    if (!up.started) {
      if (up.buf.length < 64) return;
      const init = up.buf.subarray(0, 64); up.buf = up.buf.subarray(64); up.started = true;
      up.dec = crypto.createDecipheriv('aes-256-ctr', init.subarray(8, 40), init.subarray(40, 56));
      const rev = Buffer.from(init.subarray(8, 56)).reverse();
      up.enc = crypto.createCipheriv('aes-256-ctr', rev.subarray(0, 32), rev.subarray(32, 48));
      const d = up.dec.update(init); up.tag = d.subarray(56, 60).toString('hex'); up.dcRaw = d.readInt16LE(60);
    }
    if (up.buf.length) { up.got = Buffer.concat([up.got, up.dec.update(up.buf)]); up.buf = Buffer.alloc(0); }
  });
  b.addEventListener('close', () => { up.closed = true; });
  up.send = (plain) => b.send(up.enc.update(plain));
  up.close = () => b.close();
  ups.push(up);
  return { webSocket: a, status: 101 };
};

const mod = await import(pathToFileURL(tmp).href);
let worker = mod.default, ctx = { waitUntil() {} };
let WSTHROW = false;   // makes the bridge page's WebSocket constructor throw (regression test for a refill loop)
const BASE = 'https://worker.test';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (cond, ms = 4000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout waiting for condition'); await sleep(4); } };

/* ---- fake Telegram app + bridge ---- */
class App {
  constructor() { this.buf = Buffer.alloc(0); this.frames = []; this.ctls = []; this.autoAck = true; this.P = { postMessage: (x) => this.recv(x), onmessage: null }; }
  recv(x) {
    if (typeof x === 'string') { this.ctls.push(JSON.parse(x)); return; }
    const u = x instanceof ArrayBuffer ? new Uint8Array(x) : new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
    this.buf = Buffer.concat([this.buf, Buffer.from(u)]);
    while (this.buf.length >= 8) {
      const n = this.buf.readUInt32BE(4); if (this.buf.length < 8 + n) break;
      const f = { t: this.buf[0], id: this.buf.readUIntBE(1, 3), pl: Buffer.from(this.buf.subarray(8, 8 + n)) };
      this.buf = this.buf.subarray(8 + n); this.frames.push(f);
      if (f.t === 2 && this.autoAck) this.send(4, f.id, u32(f.pl.length));
    }
  }
  send(t, id, pl = Buffer.alloc(0)) { const b = Buffer.alloc(8 + pl.length); b[0] = t; b.writeUIntBE(id, 1, 3); b.writeUInt32BE(pl.length, 4); pl.copy(b, 8); this.P.onmessage(new Uint8Array(b)); }
  data(id) { return Buffer.concat(this.frames.filter((f) => f.t === 2 && f.id === id).map((f) => f.pl)); }
  acked(id) { return this.frames.filter((f) => f.t === 4 && f.id === id).reduce((a, f) => a + f.pl.readUInt32BE(0), 0); }
  closed(id) { return this.frames.some((f) => f.t === 3 && f.id === id); }
}
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };

async function boot(secretHex, extraEnv = {}, ip = '1.1.1.1') {
  const env = { MTSECRET: secretHex, FASTDIAL: '0', FASTBRIDGE: '0', ...extraEnv };
  const S = Buffer.from(secretHex, 'hex');
  const cap = crypto.createHmac('sha256', S).update('tdesktop-web-proxy-bridge-v1\nworker.test').digest('base64url');
  const r = await worker.fetch(new Request(`${BASE}/?bridge=${cap}`), env, ctx);
  if (r.status !== 200) throw new Error('bridge page status ' + r.status);
  const page = await r.text();
  const script = page.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1];
  const app = new App(), timers = [];
  class BW {
    constructor(url, protos) {
      if (WSTHROW) throw new Error('boom');
      this.binaryType = 'arraybuffer';
      worker.fetch(new Request(BASE + '/api/v1/ws', { headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': protos[0], 'cf-connecting-ip': ip } }), env, ctx).then((resp) => {
        if (!resp.webSocket) { this.onerror && this.onerror(); this.onclose && this.onclose(); return; }
        this.s = resp.webSocket;
        this.s.addEventListener('message', (e) => this.onmessage && this.onmessage({ data: e.data }));
        this.s.addEventListener('close', () => this.onclose && this.onclose());
        setTimeout(() => this.onopen && this.onopen(), 0);
      });
    }
    send(d) { this.s.send(d); }
    close() { this.s && this.s.close(); }
  }
  const wfetch = (p, init = {}) => worker.fetch(new Request(BASE + p, { method: init.method, headers: init.headers, body: init.body }), env, ctx);
  const location = { hash: '#android=' + 'A'.repeat(43), host: 'worker.test', hostname: 'worker.test' };
  new Function('window', 'location', 'history', 'fetch', 'WebSocket', 'setInterval', script)({ TelegramWebProxy: app.P }, location, { replaceState() {} }, wfetch, BW, (f, ms) => { const t = setInterval(f, ms); t.unref(); timers.push(t); return t; });
  await waitFor(() => app.ctls.some((c) => c.t === 'tproxy-android-init'));
  app.send(16, 0, Buffer.from([1]));
  await waitFor(() => app.frames.some((f) => f.t === 0x11));
  return { app, env, S16: S.length === 17 ? S.subarray(1) : S, stop: () => timers.forEach(clearInterval) };
}

/* ---- fake Telegram client crypto ---- */
const BAD = new Set([0x44414548, 0x54534f50, 0x20544547, 0x4954504f, 0xdddddddd, 0xeeeeeeee, 0x02010316]);
function clientInit(S16, tagHex, dcRaw) {
  let init;
  for (;;) { init = crypto.randomBytes(64); if (init[0] === 0xef || BAD.has(init.readUInt32LE(0)) || init.readUInt32LE(4) === 0) continue; break; }
  Buffer.from(tagHex, 'hex').copy(init, 56); init.writeInt16LE(dcRaw, 60);
  const enc = crypto.createCipheriv('aes-256-ctr', sha(Buffer.concat([init.subarray(8, 40), S16])), init.subarray(40, 56));
  const rev = Buffer.from(init.subarray(8, 56)).reverse();
  const dec = crypto.createDecipheriv('aes-256-ctr', sha(Buffer.concat([rev.subarray(0, 32), S16])), rev.subarray(32, 48));
  const e = enc.update(init);
  return { wire: Buffer.concat([init.subarray(0, 56), e.subarray(56, 64)]), enc, dec };
}
function packet(tag, payload) {
  if (tag === 'efefefef') { const w = payload.length / 4; return w < 0x7f ? Buffer.concat([Buffer.from([w]), payload]) : Buffer.concat([Buffer.from([0x7f, w & 255, (w >> 8) & 255, (w >> 16) & 255]), payload]); }
  const h = Buffer.alloc(4); h.writeUInt32LE(payload.length); return Buffer.concat([h, payload]);
}
function sendSplit(app, id, buf, maxPiece = 1 << 30) { // DATA frames of random sizes
  let o = 0; while (o < buf.length) { const n = Math.min(buf.length - o, 1 + Math.floor(Math.random() * Math.min(maxPiece, 70000))); app.send(2, id, buf.subarray(o, o + n)); o += n; }
}

/* ---- tests ---- */
const tests = [];
const test = (name, fn, only4 = false) => tests.push({ name, fn, only4 });
const eq = (a, b, msg) => { if (!Buffer.from(a).equals(Buffer.from(b))) throw new Error(msg || 'buffers differ'); };
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const HEX = () => crypto.randomBytes(16).toString('hex');

async function session1({ tag, dc, secret = HEX(), n = 3, sizes = [40, 400, 3000], split = false, piece = 7, id = 1, env = {} }) {
  const c = await boot(secret, env), { app } = c, before = ups.length;
  const ci = clientInit(c.S16, tag, dc);
  app.send(1, id);
  const pkts = sizes.map((s) => packet(tag, crypto.randomBytes(s)));
  const plain = Buffer.concat(pkts);
  const stream = Buffer.concat([ci.wire, ci.enc.update(plain)]);
  if (split) sendSplit(app, id, stream, piece); else { app.send(2, id, stream.subarray(0, 64)); app.send(2, id, stream.subarray(64)); }
  await waitFor(() => ups.slice(before).some((u) => u.got.length >= plain.length));   // with pre-dialed warm sockets other upstreams may exist; the used one is the one that got the data
  const up = ups.slice(before).find((u) => u.got.length >= plain.length);
  eq(up.got, plain, 'upstream plaintext mismatch');
  ok(up.tag === tag, 'tag mismatch');
  ok(up.dcRaw === dc, 'dc mismatch');
  await waitFor(() => app.acked(id) === stream.length);
  const reply = crypto.randomBytes(1234);
  up.send(reply);
  await waitFor(() => app.data(id).length >= reply.length);
  eq(ci.dec.update(app.data(id)), reply, 'downstream plaintext mismatch');
  return { c, up, ci, app };
}

test('abridged, dc2, init and packets in separate frames', async () => { const r = await session1({ tag: 'efefefef', dc: 2 }); ok(r.up.dc === 2 && !r.up.media, 'wrong upstream host'); r.c.stop(); });
test('intermediate, media dc (-3) uses kws3-1', async () => { const r = await session1({ tag: 'eeeeeeee', dc: -3 }); ok(r.up.dc === 3 && r.up.media, 'wrong upstream host'); r.c.stop(); });
test('padded intermediate, byte-by-byte-ish fragmentation', async () => { const r = await session1({ tag: 'dddddddd', dc: 4, split: true, sizes: [33, 517, 2048] }); r.c.stop(); });
test('abridged long-length packet (>508 bytes)', async () => { const r = await session1({ tag: 'efefefef', dc: 1, sizes: [4000, 120000] }); r.c.stop(); });
test('secret with dd prefix', async () => { const r = await session1({ tag: 'dddddddd', dc: 5, secret: 'dd' + HEX() }); r.c.stop(); });
test('1 MB packet', async () => { const r = await session1({ tag: 'eeeeeeee', dc: 2, sizes: [1048576], split: true, piece: 60000 }); r.c.stop(); });

test('downstream 6 MB with flow control', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length; app.autoAck = false;
  const ci = clientInit(c.S16, 'eeeeeeee', 2); app.send(1, 1);
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(packet('eeeeeeee', crypto.randomBytes(16)))])); await waitFor(() => ups.length > before && ups[before].started);
  const up = ups[before], big = crypto.randomBytes(6 * 1048576);
  for (let o = 0; o < big.length; o += 90000) up.send(big.subarray(o, o + 90000));
  await sleep(500);
  const got1 = app.data(1).length;
  ok(got1 > 0 && got1 <= 4194304, 'sent beyond credit: ' + got1);
  ok(app.frames.every((f) => f.pl.length <= 65536), 'frame >64KB');
  app.autoAck = true;
  app.send(4, 1, u32(got1));
  await waitFor(() => app.data(1).length >= big.length, 20000);
  eq(ci.dec.update(app.data(1)), big, 'downstream data mismatch (flow control)');
  c.stop();
});
test('upstream closes -> client gets CLOSE', async () => { const r = await session1({ tag: 'efefefef', dc: 2 }); r.up.close(); await waitFor(() => r.app.closed(1)); r.c.stop(); });
test('client closes -> upstream closed', async () => { const r = await session1({ tag: 'efefefef', dc: 2 }); r.app.send(3, 1); await waitFor(() => r.up.closed); r.c.stop(); });
test('batching: many small packets in one frame reach Telegram as separate messages, same bytes, same order', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length, tag = 'eeeeeeee';
  const ci = clientInit(c.S16, tag, 2); app.send(1, 1);
  const pkts = Array.from({ length: 40 }, (_, i) => packet(tag, crypto.randomBytes(8 + i * 4)));
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(Buffer.concat(pkts))]));
  await waitFor(() => ups.length > before && ups[before].got.length >= pkts.reduce((a, p) => a + p.length, 0));
  const up = ups[before]; eq(up.got, Buffer.concat(pkts), 'bytes or order differ');
  ok(up.sizes.length === 41 && up.sizes[0] === 64 && up.sizes.slice(1).every((n, i) => n === pkts[i].length), 'message boundaries changed (init first, then each packet): ' + up.sizes.slice(0, 5));
  c.stop();
});
test('REVERSE=0: the MTProto init is glued to the first packet (old layout), the rest stay separate', async () => {
  const c = await boot(HEX(), { REVERSE: '0' }), { app } = c, before = ups.length, tag = 'eeeeeeee';
  const ci = clientInit(c.S16, tag, 2); app.send(1, 1);
  const pkts = Array.from({ length: 12 }, (_, i) => packet(tag, crypto.randomBytes(8 + i * 4)));
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(Buffer.concat(pkts))]));
  await waitFor(() => ups.length > before && ups[before].got.length >= pkts.reduce((a, p) => a + p.length, 0));
  const up = ups[before]; eq(up.got, Buffer.concat(pkts));
  ok(up.sizes.length === 12 && up.sizes[0] === 64 + pkts[0].length && up.sizes.slice(1).every((n, i) => n === pkts[i + 1].length), 'layout: ' + up.sizes.slice(0, 4));
  c.stop();
});
test('batching: a burst of upstream messages arrives intact, in order, in frames of at most 64 KB', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  const ci = clientInit(c.S16, 'efefefef', 2); app.send(1, 1);
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(packet('efefefef', crypto.randomBytes(16)))]));
  await waitFor(() => ups.length > before && ups[before].started && ups[before].got.length >= 16);
  const up = ups[before], msgs = Array.from({ length: 300 }, (_, i) => crypto.randomBytes(1 + ((i * 977) % 9000)));
  for (const m of msgs) up.send(m);
  const total = msgs.reduce((a, m) => a + m.length, 0);
  await waitFor(() => app.data(1).length >= total, 8000);
  eq(ci.dec.update(app.data(1)), Buffer.concat(msgs), 'burst corrupted or reordered');
  ok(app.frames.filter((f) => f.t === 2).every((f) => f.pl.length <= 65536), 'frame >64KB');
  c.stop();
});
test('batching: a client that ignores the upload window (20 MB at once) gets its lane closed, memory stays bounded', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  const ci = clientInit(c.S16, 'eeeeeeee', 2); app.send(1, 1);
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(packet('eeeeeeee', crypto.randomBytes(16)))]));
  await waitFor(() => ups.length > before && ups[before].started);
  const body = crypto.randomBytes(1048572);
  for (let i = 0; i < 20; i++) app.send(2, 1, ci.enc.update(packet('eeeeeeee', body)));
  await waitFor(() => app.closed(1), 6000);
  c.stop();
});
test('two concurrent lanes do not mix', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  const A = clientInit(c.S16, 'efefefef', 2), B = clientInit(c.S16, 'eeeeeeee', 4);
  app.send(1, 1); app.send(1, 2);
  const pa = packet('efefefef', crypto.randomBytes(100)), pb = packet('eeeeeeee', crypto.randomBytes(300));
  app.send(2, 1, Buffer.concat([A.wire, A.enc.update(pa)])); app.send(2, 2, Buffer.concat([B.wire, B.enc.update(pb)]));
  await waitFor(() => ups.length >= before + 2 && ups.slice(before).every((u) => u.got.length));
  const [u1, u2] = ups.slice(before).sort((x, y) => x.dc - y.dc);
  eq(u1.got, pa); eq(u2.got, pb); ok(u1.dc === 2 && u2.dc === 4, 'dc routing');
  const ra = crypto.randomBytes(64), rb = crypto.randomBytes(64);
  u1.send(ra); u2.send(rb);
  await waitFor(() => app.data(1).length >= 64 && app.data(2).length >= 64);
  eq(A.dec.update(app.data(1)), ra); eq(B.dec.update(app.data(2)), rb);
  c.stop();
});
test('pre-dial: a lane dials the two most likely DCs as soon as it opens; the matching one is used, the other closed', async () => {
  for (let i = 0; i < 4; i++) { const r = await session1({ tag: 'efefefef', dc: 2 }); r.c.stop(); }   // make dc2 the hottest key
  let c = await boot(HEX(), { FASTDIAL: '1' }), before = ups.length;
  let ci = clientInit(c.S16, 'efefefef', 2), pk = packet('efefefef', crypto.randomBytes(48));
  c.app.send(1, 1);
  await waitFor(() => ups.length === before + 2);                                   // dialed before any data arrived
  ok(ups[before].dc === 2 && !ups[before].media && ups[before + 1].dc === 4, 'pre-dial should target dc2 and dc4');
  c.app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(pk)]));
  await waitFor(() => ups[before].got.length >= pk.length);
  ok(ups.length === before + 2, 'a hit must not dial again'); eq(ups[before].got, pk);
  await waitFor(() => ups[before + 1].closed); ok(ups[before + 1].got.length === 0, 'the unused pre-connection never got data'); c.stop();
  c = await boot(HEX(), { FASTDIAL: '1' }); before = ups.length;                    // miss: media DC 4 is not pre-dialed ("4|1")
  ci = clientInit(c.S16, 'eeeeeeee', -4); pk = packet('eeeeeeee', crypto.randomBytes(48));
  c.app.send(1, 1); await waitFor(() => ups.length === before + 2);
  c.app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(pk)]));
  await waitFor(() => ups.length === before + 3 && ups[before + 2].got.length >= pk.length);
  ok(ups[before + 2].dc === 4 && ups[before + 2].media, 'real upstream'); await waitFor(() => ups[before].closed && ups[before + 1].closed); c.stop();
  c = await boot(HEX(), { FASTDIAL: '1' }); before = ups.length;                    // garbage init: lane closed, both pre-connections closed
  c.app.send(1, 1); await waitFor(() => ups.length === before + 2); c.app.send(2, 1, crypto.randomBytes(64));
  await waitFor(() => c.app.closed(1)); await waitFor(() => ups[before].closed && ups[before + 1].closed); c.stop();
});
test('fast bridge: local HELLO + warm lane pool (8 lanes, each with ready Telegram sockets), ids rewritten both ways', async () => {
  const E = { FASTBRIDGE: '1', FASTDIAL: '1' }, pick = (before, len) => ups.slice(before).find((u) => u.got.length >= len);
  let r = await session1({ tag: 'efefefef', dc: 2, id: 7, env: E });          // warm lane used (or cold fallback), app id 7 must come back intact
  r.up.send(crypto.randomBytes(64)); await waitFor(() => r.app.data(7).length >= 1234 + 64).catch(() => { throw new Error('data ' + r.app.data(7).length); });
  r.app.send(3, 7); await waitFor(() => r.up.closed).catch(() => { throw new Error('closed? ' + r.up.closed); }); r.c.stop();
  r = await session1({ tag: 'eeeeeeee', dc: -3, id: 4242, env: { FASTBRIDGE: '1' } });
  ok(r.up.dc === 3 && r.up.media, 'media dc via warm lane'); r.c.stop();
  let before = ups.length; const c = await boot(HEX(), E); await sleep(400);
  ok(ups.length - before >= 16, 'eight warm lanes should hold at least sixteen ready Telegram sockets, got ' + (ups.length - before));
  for (const id of [11, 12]) {                                                   // two lanes in a row, second after pool refill
    const ci = clientInit(c.S16, 'efefefef', 2), pk = packet('efefefef', crypto.randomBytes(48)), b = ups.length;
    c.app.send(1, id); c.app.send(2, id, Buffer.concat([ci.wire, ci.enc.update(pk)]));
    await waitFor(() => pick(before, pk.length)); const u = pick(before, pk.length); eq(u.got.slice(0, pk.length), pk);
    u.send(Buffer.from('ping')); await waitFor(() => c.app.data(id).length >= 4); await sleep(40); before = b;
  }
  c.stop();
});
test('a WebSocket constructor that throws cannot make the pool refill spin forever', async () => {
  WSTHROW = true;
  const c = await boot(HEX(), { FASTBRIDGE: '1', FASTDIAL: '1' }); const before = ups.length;
  await sleep(1300);                                                             // two refill rounds with a failing constructor: a spinning loop would block this timer forever
  ok(ups.length === before, 'nothing can open while the constructor throws');
  WSTHROW = false; await waitFor(() => ups.length > before + 2, 4000); c.stop();   // and the pool recovers by itself
});
test('bridge page cache: private max-age by default, BRIDGE_CACHE=0 means no-store, long values are clamped, the boot token outlives the cache', async () => {
  const get = async (env) => { const S = Buffer.from(env.MTSECRET, 'hex'), cap = crypto.createHmac('sha256', S).update('tdesktop-web-proxy-bridge-v1\nworker.test').digest('base64url'); const r = await worker.fetch(new Request(`${BASE}/?bridge=${cap}`), env, ctx); return { cc: r.headers.get('cache-control'), page: await r.text() }; };
  let r = await get({ MTSECRET: HEX() }); ok(r.cc === 'private, max-age=1800', r.cc);
  const exp = parseInt(r.page.match(/BOOT="b([0-9a-z]{9})/)[1], 36); ok(exp - Date.now() > 1800e3 && exp - Date.now() < 1930e3, 'boot token must outlive the cached page: ' + (exp - Date.now()));
  r = await get({ MTSECRET: HEX(), BRIDGE_CACHE: '0' }); ok(r.cc === 'no-store', r.cc);
  r = await get({ MTSECRET: HEX(), BRIDGE_CACHE: '999999' }); ok(r.cc === 'private, max-age=7200', r.cc);
  r = await get({ MTSECRET: HEX(), BRIDGE_CACHE: 'abc' }); ok(r.cc === 'private, max-age=1800' || r.cc === 'no-store', r.cc);
});
test('ping probe /_t/<secret>: Telegram dial time, CORS, owner only', async () => {
  const env = { MTSECRET: HEX(), SECRET: 'owner-probe-secret' }, before = ups.length;
  let r = await worker.fetch(new Request(BASE + '/_t/owner-probe-secret'), env, ctx);
  const j = await r.json(); ok(j.ok === true && j.ms >= 0 && typeof j.v === 'string', 'probe answers');
  ok(r.headers.get('access-control-allow-origin') === '*', 'CORS for the panel');
  await waitFor(() => ups.length > before && ups[before].closed); ok(ups[before].dc === 2, 'dialed dc2 and closed it');
  r = await worker.fetch(new Request(BASE + '/_t/wrong'), env, ctx); ok(!(r.headers.get('content-type') || '').includes('json'), 'wrong secret gets the decoy');
  r = await worker.fetch(new Request(BASE + '/_t/owner-probe-secret'), { MTSECRET: env.MTSECRET }, ctx); ok(!(r.headers.get('content-type') || '').includes('json'), 'no SECRET configured: decoy');
});
test('wrong tag in init -> lane closed, no upstream', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  app.send(1, 1); app.send(2, 1, crypto.randomBytes(64));
  await waitFor(() => app.closed(1)); ok(ups.length === before, 'upstream was dialed'); c.stop();
});
test('init made with a different secret -> rejected', async () => {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  const ci = clientInit(crypto.randomBytes(16), 'efefefef', 2);
  app.send(1, 1); app.send(2, 1, ci.wire);
  await waitFor(() => app.closed(1)); ok(ups.length === before, 'upstream was dialed'); c.stop();
});

/* ---- probe-resistance and limits (v4 only) ---- */
test('probes get the decoy; /health only for the owner', async () => {
  const env = { MTSECRET: HEX(), SECRET: 'owner-secret' };
  const get = async (p, h = {}, host = 'worker.test') => worker.fetch(new Request(`https://${host}${p}`, { headers: h }), env, ctx);
  let r = await get('/health'); ok(r.status === 404 && (await r.text()).includes('lang="fa"'), '/health must look like the decoy');
  r = await get('/health', { 'x-k': 'wrong' }); ok(r.status === 404, 'wrong key accepted');
  r = await get('/health', { 'x-k': 'owner-secret' }); ok(r.status === 200 && (await r.json()).ok === true, 'owner health failed');
  r = await get('/'); ok(r.status === 200 && (await r.text()).includes('<article>'), 'decoy home');
  r = await get('/posts/1'); ok(r.status === 200, 'decoy post');
  r = await get('/nope'); ok(r.status === 404, 'decoy 404');
  r = await get('/?bridge=bad'); ok((await r.text()).includes('<article>'), 'bad bridge cap must show decoy');
  r = await get('/api/v1/ws'); ok(r.status === 404, 'ws without upgrade');
  r = await worker.fetch(new Request('https://worker.test/api/v1/session', { method: 'POST', headers: { authorization: 'Bearer x' }, body: new Uint8Array(9) }), env, ctx); ok(r.status === 404, 'bad bearer');
  const names = new Set(); for (let i = 0; i < 12; i++) names.add((await (await get('/', {}, `h${i}.workers.dev`)).text()).match(/<title>(.*?)<\/title>/)[1]);
  const pages = new Set(); for (let i = 0; i < 12; i++) pages.add(await (await get('/', {}, `h${i}.workers.dev`)).text());
  ok(pages.size >= 10, 'decoys are not different per host: ' + pages.size);
  r = await worker.fetch(new Request('https://worker.test/', {}), { SECRET: 'x' }, ctx); ok(r.status === 200, 'no MTSECRET -> decoy home');
}, true);
test('GEO allow-list', async () => {
  const S = HEX(); const cap = crypto.createHmac('sha256', Buffer.from(S, 'hex')).update('tdesktop-web-proxy-bridge-v1\nworker.test').digest('base64url');
  const q = (country, env) => worker.fetch(new Request(`${BASE}/?bridge=${cap}`, { headers: country ? { 'cf-ipcountry': country } : {} }), { MTSECRET: S, ...env }, ctx).then((r) => r.text());
  ok((await q('IR', { GEO: 'IR,DE' })).includes('<script'), 'IR should pass');
  ok(!(await q('US', { GEO: 'IR,DE' })).includes('<script'), 'US should be blocked');
  ok((await q('US', {})).includes('<script'), 'no GEO = everyone');
}, true);
test('per-IP lane cap', async () => {
  const c = await boot(HEX(), { LANES_PER_IP: '2' }, '9.9.9.9'), { app } = c;
  app.send(1, 1); app.send(1, 2); await sleep(60);
  ok(!app.ctls.some((x) => x.t === 'close'), 'first two lanes must be accepted');
  app.send(1, 3); await waitFor(() => app.closed(3), 8000);
  ok(!app.ctls.some((x) => x.t === 'close'), 'a refused lane must not tear down the whole session (v5)'); c.stop();
}, true);
test('lane that cannot open is retried, other lanes survive', async () => {
  const c = await boot(HEX(), { LANES_PER_IP: '1' }, '8.8.8.8'), { app } = c;
  app.send(1, 1); await sleep(80); app.send(1, 2);
  await waitFor(() => app.closed(2), 8000);
  ok(!app.closed(1) && !app.ctls.some((x) => x.t === 'close'), 'lane 1 and the session must stay up'); c.stop();
}, true);

/* ---- live limits answered by the bot to the usage report (core 6.4+) ---- */
let nFresh = 0;
const fresh = async () => { // a new instance of the core (module state like the report timer starts clean); through the wrapper it needs its own copy of core.js too
  const n = ++nFresh;
  if (!process.env.BZGZ_WRAP) return (await import(pathToFileURL(tmp).href + '?n=' + n)).default;
  fs.copyFileSync(path.join(dir, 'core.js'), path.join(dir, `core${n}.js`));
  fs.writeFileSync(path.join(dir, `wrapped${n}.mjs`), fs.readFileSync(tmp, 'utf8').replaceAll('./core.js', `./core${n}.js`));
  return (await import(pathToFileURL(path.join(dir, `wrapped${n}.mjs`)).href)).default;
};
const LIM = { REPORT: 'https://report.test/r', PID: 'tgp-test01', SECRET: 'sec' };
test('limits: stop answer closes the door for new lanes, running lanes survive', async () => {
  const keep = worker; worker = await fresh(); repResp = { x: 1, u: 60, dv: 0 }; repBodies.length = 0;
  try {
    const c = await boot(HEX(), { ...LIM }, '3.3.3.3'), { app } = c;
    app.send(1, 1); await waitFor(() => repBodies.length > 0, 3000); await sleep(150);
    ok(JSON.parse(repBodies[0]).p === 'tgp-test01', 'report must carry the proxy id'); ok(typeof JSON.parse(repBodies[0]).o === 'number', 'report must carry the measured open time');
    app.send(1, 2); await waitFor(() => app.closed(2), 8000);
    ok(!app.closed(1), 'lane that was already running must keep working'); c.stop();
  } finally { worker = keep; }
}, true);
test('limits: max devices counts distinct IPs, same device may open more lanes', async () => {
  const keep = worker; worker = await fresh(); repResp = { x: 0, u: 0, dv: 1 };
  try {
    const S = HEX(), a = await boot(S, { ...LIM }, '4.4.4.4');
    a.app.send(1, 1); await waitFor(() => repBodies.length > 0, 3000); await sleep(150);
    a.app.send(1, 2); await sleep(150); ok(!a.app.closed(2), 'same device, second lane must be allowed');
    const b = await boot(S, { ...LIM }, '5.5.5.5'); b.app.send(1, 1); await waitFor(() => b.app.closed(1), 8000);
    a.c = a; a.stop(); b.stop();
  } finally { worker = keep; }
}, true);
test('limits: garbage answers are clamped or ignored', async () => {
  const keep = worker; worker = await fresh(); repResp = '<html>not json</html>';
  try {
    const c = await boot(HEX(), { ...LIM }, '6.6.6.6'); c.app.send(1, 1); await waitFor(() => repBodies.length > 0, 3000); await sleep(150);
    c.app.send(1, 2); await sleep(150); ok(!c.app.closed(1) && !c.app.closed(2), 'non-JSON answer must not break anything'); c.stop();
  } finally { worker = keep; }
}, true);

let fail = 0;
for (const t of tests) {
  if (t.only4 && !V4) { console.log('SKIP', t.name); continue; }
  try { await Promise.race([t.fn(), sleep(25000).then(() => { throw new Error('test timeout'); })]); console.log('PASS', t.name); }
  catch (e) { fail++; console.log('FAIL', t.name, '->', e.message); }
}
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);
