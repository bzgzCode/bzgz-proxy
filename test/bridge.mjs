// Runs the bridge page script (the JS that Telegram loads from the proxy) with a fake browser:
// a handshake that hangs must not stall the connection - a second socket is raced after ~1.8 s.
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(process.argv[2] || 'src/core.html', 'utf8');
const m = src.match(/const BRIDGE = (`[\s\S]*?`);\nasync function bridge/);
if (!m) { console.error('BRIDGE not found'); process.exit(1); }
const base = (0, eval)(m[1]).replace('__BOOT__', '"boot"').replace('__SESS__', '""').replace('__POOL__', '0');
let code = base;
let fails = 0; const t = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function run(plan) { // plan[i] = 'hang' | 'ok' | 'err' for the i-th WebSocket that the page creates
  const out = { ws: [], toApp: [], sent: [] }, g = {};
  class WS { constructor(url, proto) { this.i = out.ws.length; this.url = url; this.proto = proto; this.closed = false; out.ws.push(this); const mode = plan[this.i] || 'ok'; setTimeout(() => { if (this.closed) return; if (mode === 'ok') this.onopen && this.onopen(); else if (mode === 'err') { this.onerror && this.onerror(); this.onclose && this.onclose(); } }, 5); }
    send(x) { out.sent.push([this.i, Buffer.from(x)]); if (Buffer.from(x)[0] === 1) setTimeout(() => this.onmessage && this.onmessage({ data: Uint8Array.of(2, 0, 0, 5, 0, 0, 0, 1, 9).buffer }), 5); } close() { this.closed = true; } }
  Object.assign(g, { location: { host: 'p.example', hash: '' }, history: { replaceState() {} }, WebSocket: WS, setTimeout, clearTimeout, setInterval: () => 0, Uint8Array, ArrayBuffer, JSON, Date, Math,
    fetch: async () => ({ status: 200, headers: { get: () => 'tok' }, arrayBuffer: async () => Uint8Array.of(17, 0, 0, 0, 0, 0, 0, 0).buffer }) });
  g.window = g; g.TelegramWebProxy = { postMessage: (x) => out.toApp.push(typeof x === 'string' ? x : Buffer.from(x)), onmessage: null };
  vm.runInNewContext(code, g);
  const frame = (t, id, payload) => { const b = Buffer.alloc(8 + payload.length); b[0] = t; b[1] = id >> 16; b[2] = (id >> 8) & 255; b[3] = id & 255; b.writeUInt32BE(payload.length, 4); payload.copy(b, 8); g.TelegramWebProxy.onmessage({ data: new Uint8Array(b).buffer }); };
  return { out, frame };
}
for (const IR of [1, 0]) {   // 1 = Iran mode (default: hedges at 400 / 1000 ms), 0 = IRAN=0 (600 / 1500 ms)
  code = base.replace('__IRAN__', String(IR)); const L = IR ? '[iran] ' : '[plain] ', HG = IR ? 400 : 600;
// 1) healthy network: exactly one socket, no hedge
{ const { out, frame } = run(['ok']); frame(16, 0, Buffer.alloc(4)); await sleep(30); frame(1, 5, Buffer.from('hello')); await sleep(2300);
  t(L + 'healthy: one socket only', out.ws.length === 1, out.ws.length);
  t(L + 'healthy: frame sent and answer delivered', out.sent.some(([i, b]) => b[0] === 1) && out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 2), out.toApp); }
// 2) first handshake hangs: second socket is raced and wins, data flows, the hung one is dropped when it finally opens
{ const t0 = Date.now(); const { out, frame } = run(['hang', 'ok', 'ok']); frame(16, 0, Buffer.alloc(4)); await sleep(30); frame(1, 5, Buffer.from('hello'));
  for (let i = 0; i < 60 && !out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 2); i++) await sleep(100);
  const dt = Date.now() - t0;
  t(L + 'hang: answer arrives right after the first hedge (' + dt + ' ms), well before a browser timeout', out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 2) && dt > HG - 50 && dt < HG + 1500, dt);
  t(L + 'hang: second socket carried the frame', out.sent.some(([i, b]) => i === 1 && b[0] === 1), out.sent.map(([i]) => i));
  await sleep(2600); t(L + 'hang: no more than 3 sockets in total', out.ws.length <= 3, out.ws.length);
  t(L + 'hang: extra sockets closed once the race is decided', out.ws.slice(2).every((w) => w.closed), out.ws.map((w) => w.closed)); }
// 3) quick errors: plain retry still works
{ const { out, frame } = run(['err', 'err', 'ok']); frame(16, 0, Buffer.alloc(4)); await sleep(30); frame(1, 5, Buffer.from('x'));
  for (let i = 0; i < 50 && !out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 2); i++) await sleep(100);
  t(L + 'errors: retried until a socket opens', out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 2), out.ws.length); }
// 4) everything fails: lane is reported closed (type 3) instead of hanging forever
{ const { out, frame } = run(Array(20).fill('err')); frame(16, 0, Buffer.alloc(4)); await sleep(30); frame(1, 5, Buffer.from('x'));
  for (let i = 0; i < 80 && !out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 3); i++) await sleep(100);
  t(L + 'all fail: lane closed towards the app', out.toApp.some((b) => Buffer.isBuffer(b) && b[0] === 3), out.ws.length); }
}
console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
