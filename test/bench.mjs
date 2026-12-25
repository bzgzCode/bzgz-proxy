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
  send(d) { if (this.closed) throw new Error('closed'); const peer = this.peer, data = d instanceof Uint8Array ? d.slice().buffer : d; setImmediate(() => { if (!peer.closed) peer.dispatchEvent(Object.assign(new Event('message'), { data })); }); }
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
    if (up.buf.length) { const d2 = up.dec.update(up.buf); up.n = (up.n || 0) + d2.length; if (up.n < 8192) up.got = Buffer.concat([up.got, d2]); up.buf = Buffer.alloc(0); }
  });
  b.addEventListener('close', () => { up.closed = true; });
  up.send = (plain) => b.send(up.enc.update(plain));
  up.close = () => b.close();
  ups.push(up);
  return { webSocket: a, status: 101 };
};

const mod = await import(pathToFileURL(tmp).href);
let worker = mod.default, ctx = { waitUntil() {} };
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
      this.buf = this.buf.subarray(8 + n); if (f.t === 2) this.dn = (this.dn || 0) + f.pl.length; else this.frames.push(f);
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


// ---------------------------------------------------------------- bench ----
// CPU cost of the core itself (fake sockets answer instantly), so changes to the core are judged by numbers.
// Usage: node --no-warnings test/bench.mjs <core.html>
const HEX = () => crypto.randomBytes(16).toString('hex');
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
const now = () => performance.now();
let cryptoCalls = 0;
for (const k of ['encrypt', 'digest', 'sign', 'importKey']) { const o = crypto.webcrypto.subtle[k].bind(crypto.webcrypto.subtle); globalThis.crypto.subtle[k] = (...a) => { cryptoCalls++; return o(...a); }; }
async function bulk(dir, total, piece) {
  const c = await boot(HEX()), { app } = c, before = ups.length; app.autoAck = true;
  const ci = clientInit(c.S16, 'eeeeeeee', 2); app.send(1, 1);
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(packet('eeeeeeee', crypto.randomBytes(16)))]));
  await waitFor(() => ups.length > before && ups[before].started && ups[before].n >= 20);
  const up = ups[before], blob = crypto.randomBytes(piece);
  cryptoCalls = 0; let t0, dt;
  if (dir === 'down') {
    t0 = now(); let sent = 0;
    while (sent < total) { up.send(blob); sent += piece; if ((sent / piece) % 64 === 0) await sleep(0); }
    await waitFor(() => (app.dn || 0) >= total, 60000); dt = now() - t0;
  } else {
    const start = up.n, pk = packet('eeeeeeee', crypto.randomBytes(piece - 4)); t0 = now(); let sent = 0;
    while (sent < total) { app.send(2, 1, ci.enc.update(pk)); sent += pk.length; if ((sent / pk.length) % 64 === 0) { await sleep(0); while (sent - (up.n - start) > 4 * 1048576) await sleep(1); } }
    await waitFor(() => up.n - start >= total, 60000); dt = now() - t0;
  }
  const calls = cryptoCalls; c.stop(); app.send(3, 1);
  return { mbps: total / 1048576 / (dt / 1000), calls: calls / (total / piece) };
}
for (const [dir, piece] of [['down', 1400], ['down', 16384], ['down', 65536], ['up', 1400], ['up', 16384]]) {
  const r = [], cs = []; for (let i = 0; i < 3; i++) { const x = await bulk(dir, 24 * 1048576, piece); r.push(x.mbps); cs.push(x.calls); }
  console.log(`bulk ${dir} ${String(piece).padStart(5)} B messages: median ${med(r).toFixed(0)} MB/s, ${med(cs).toFixed(1)} WebCrypto calls per message`);
}
async function pingpong(n) {
  const c = await boot(HEX()), { app } = c, before = ups.length;
  const ci = clientInit(c.S16, 'eeeeeeee', 2); app.send(1, 1);
  app.send(2, 1, Buffer.concat([ci.wire, ci.enc.update(packet('eeeeeeee', crypto.randomBytes(16)))]));
  await waitFor(() => ups.length > before && ups[before].started && ups[before].n >= 20);
  const up = ups[before], spin = () => new Promise((r) => setImmediate(r)); const ts = [];
  for (let i = 0; i < n; i++) {
    const t0 = now(), u0 = up.n, d0 = app.dn || 0;
    app.send(2, 1, ci.enc.update(packet('eeeeeeee', crypto.randomBytes(96))));
    while (up.n === u0) await spin();
    up.send(crypto.randomBytes(100));
    while ((app.dn || 0) === d0) await spin();
    ts.push(now() - t0);
  }
  c.stop(); app.send(3, 1); return ts.slice(50);
}
{ const r = []; for (let i = 0; i < 3; i++) r.push(med(await pingpong(600))); console.log(`idle request+reply round trip inside the core: median ${(med(r) * 1000).toFixed(0)} microseconds`); }
process.exit(0);
