// Bzgz Proxy Bot v3 — Cloudflare Worker + D1 (free tier)
// Bindings: DB (D1) | Secrets: BOT_TOKEN, WH_SECRET | Var: OWNER_ID (Telegram numeric id of the owner) | Cron: */5 * * * *
// User Cloudflare tokens are NEVER stored: they live in memory only for the one API call that needs them.
import PROXY_CODE from './core.html';
import APP_HTML from './app.html';

const VERSION = '7.21.1';
const BUNDLE = 'v17'; // bumped whenever the proxy code changes; users update their proxies themselves, nothing is ever pushed automatically
// Wrapper placed in front of the unmodified proxy core: serves the private usage page at /_u/<secret>, everything else goes to the core.
const WRAP = `import core from './core.js';
const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const B = (b) => (b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : (b / 1e3).toFixed(0) + ' KB');
const same = (a, b) => { a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };
const TX = {
  en: { dir: 'ltr', h: 'Proxy usage', today: 'Today', week: 'Last 7 days', total: 'Requests today', st: 'Status', on: 'Online', off: 'Paused', none: 'Usage data is not available right now. Try again in a minute.', priv: 'This page is private — only people with this exact link can see it.' },
  fa: { dir: 'rtl', h: 'مصرف پروکسی', today: 'امروز', week: '۷ روز اخیر', total: 'درخواست‌های امروز', st: 'وضعیت', on: 'فعال', off: 'متوقف', none: 'اطلاعات مصرف الان در دسترس نیست. یک دقیقه بعد دوباره امتحان کن.', priv: 'این صفحه خصوصی است؛ فقط کسی که این لینک دقیق را دارد می‌بیند.' },
};
const page = (L, d) => {
  const x = TX[L], mx = Math.max(1, ...d.days.map((s) => s.b));
  const bars = d.days.map((s) => '<i title="' + E(s.d) + ' · ' + B(s.b) + '" style="height:' + Math.max(6, (s.b / mx) * 100) + '%"></i>').join('');
  return '<!doctype html><html lang="' + L + '" dir="' + x.dir + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + x.h + '</title><style>' +
    ':root{color-scheme:dark light;--bg:#0e1621;--c:#17212b;--t:#f5f7fa;--m:#8b98a5;--a:#2ea6ff}@media(prefers-color-scheme:light){:root{--bg:#eef2f6;--c:#fff;--t:#10202e;--m:#5b6b7a}}' +
    '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--t);font:16px/1.6 system-ui,-apple-system,Segoe UI,Tahoma,sans-serif}' +
    '.w{width:100%;max-width:420px;background:var(--c);border-radius:20px;padding:24px;box-shadow:0 10px 40px rgba(0,0,0,.25)}h1{margin:0 0 4px;font-size:20px}.n{color:var(--m);margin:0 0 18px}' +
    '.g{display:grid;grid-template-columns:1fr 1fr;gap:10px}.k{background:rgba(127,127,127,.12);border-radius:14px;padding:14px}.k small{display:block;color:var(--m)}.k b{font-size:22px}' +
    '.s{display:flex;align-items:flex-end;gap:6px;height:90px;margin:18px 0 6px}.s i{flex:1;background:var(--a);border-radius:6px 6px 2px 2px;opacity:.9}.p{color:var(--m);font-size:13px;margin:16px 0 0}.d{display:inline-block;width:9px;height:9px;border-radius:50%;margin-inline-end:6px;background:' + (d.off ? '#f5a623' : '#31c27c') + '}' +
    '</style></head><body><div class="w"><h1>📊 ' + x.h + '</h1><p class="n">' + E(d.name) + ' · <span class="d"></span>' + (d.off ? x.off : x.on) + '</p><div class="g"><div class="k"><small>' + x.today + '</small><b>' + B(d.tb) + '</b></div><div class="k"><small>' + x.week + '</small><b>' + B(d.wb) + '</b></div></div>' +
    '<div class="s">' + bars + '</div><p class="p">' + x.total + ': ' + Number(d.tr).toLocaleString('en') + '</p><p class="p">🔒 ' + x.priv + '</p></div></body></html>';
};
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (req.method === 'GET' && u.pathname.startsWith('/_u/') && env.SECRET && same(decodeURIComponent(u.pathname.slice(4)), env.SECRET)) {
      const L = u.searchParams.get('l') === 'en' || (u.searchParams.get('l') !== 'fa' && !/fa/i.test(req.headers.get('accept-language') || '')) ? 'en' : 'fa';
      const h = { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" };
      try {
        const r = await fetch(String(env.REPORT).replace(/\\/r$/, '/u'), { method: 'POST', body: JSON.stringify({ p: env.PID, k: env.SECRET }), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) throw 0;
        return new Response(page(L, await r.json()), { headers: h });
      } catch { return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;padding:24px" dir="' + TX[L].dir + '">' + TX[L].none, { status: 503, headers: h }); }
    }
    return core.fetch(req, env, ctx);
  },
};
`;

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const hx = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
const day = () => new Date().toISOString().slice(0, 10);
const ago = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const fmtB = (b) => (b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : (b / 1e3).toFixed(0) + ' KB');
const OWNER = (env) => Number(env.OWNER_ID);

/* ---------- D1 helpers ---------- */
const bind = (env, sql, a) => env.DB.prepare(sql).bind(...a);
const one = (env, sql, ...a) => bind(env, sql, a).first();
const all = async (env, sql, ...a) => (await bind(env, sql, a).all()).results;
const run = (env, sql, ...a) => bind(env, sql, a).run();
const metaGet = async (env, k) => (await one(env, 'SELECT v FROM meta WHERE k=?', k))?.v;
const metaSet = (env, k, v) => run(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, v);
// Many meta keys in as few D1 round trips as possible (D1 allows 100 bound values per statement; keys are looked up by primary key)
async function metaMany(env, keys) {
  const out = {};
  if (!keys.length) return out;
  const chunks = []; for (let i = 0; i < keys.length; i += 90) chunks.push(keys.slice(i, i + 90));
  const res = await env.DB.batch(chunks.map((c) => bind(env, `SELECT k,v FROM meta WHERE k IN (${c.map(() => '?').join(',')})`, c)));
  for (const r of res) for (const x of r.results) out[x.k] = x.v;
  return out;
}
const pmOf = (v) => { try { const o = JSON.parse(v || '{}'); return { fav: !!o.f, tag: o.t || '' }; } catch { return { fav: false, tag: '' }; } };
const PFX = ['off:', 'pl:', 'ver:', 'geo:', 'pm:', 'ps:', 'ol:'];
const metaOfProxies = async (env, ids) => metaMany(env, ids.flatMap((id) => PFX.map((p) => p + id)));
// Event log (outages, security, activity, errors). Best effort: logging must never break the request that caused it.
// Nothing secret goes in: tokens, account ids and bot tokens are scrubbed before saving.
const scrub = (x) => String(x ?? '').replace(/cf[a-z]{1,3}_[A-Za-z0-9_-]{16,}/g, '[token]').replace(/\d{8,10}:[A-Za-z0-9_-]{30,}/g, '[bot]').replace(/\b[a-f0-9]{32}\b/gi, '[id]').slice(0, 300);
const ev = async (env, kind, o = {}) => { try { await run(env, 'INSERT INTO events(ts,uid,pid,kind,info) VALUES(?,?,?,?,?)', Date.now(), Number(o.uid) || 0, o.pid || null, kind, o.info == null ? null : scrub(typeof o.info === 'string' ? o.info : JSON.stringify(o.info))); } catch {} };
// Telegram alerts a user can switch off one by one (stored as the list of switched-off kinds); the master switch stays users.notify
const PREF_KEYS = ['down', 'quota', 'sec'];
const prefsOf = async (env, uid) => { let off = []; try { off = JSON.parse((await metaGet(env, 'np:' + uid)) || '[]'); } catch {} return Object.fromEntries(PREF_KEYS.map((k) => [k, !off.includes(k)])); };
const wants = async (env, uid, k) => (await prefsOf(env, uid))[k] !== false;
const durOf = (r) => { try { return JSON.parse(r.info || '{}'); } catch { return {}; } };
const role = async (env, id) => (id === OWNER(env) ? 'owner' : (await one(env, 'SELECT id FROM admins WHERE id=?', id)) ? 'admin' : 'user');

/* ---------- security helpers ---------- */
// constant-time string compare (no early exit, so timing reveals nothing about a secret)
const eq = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };
// Telegram echoes this value in a header on every webhook call; derived from WH_SECRET so there is nothing extra to configure
const hookTok = async (env) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bzgz-hook:' + env.WH_SECRET)))].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('');
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'cross-origin-opener-policy': 'same-origin' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' https://telegram.org; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.workers.dev; base-uri 'none'; form-action 'none'; frame-ancestors https://web.telegram.org https://*.telegram.org https://telegram.org";
// The mini app HTML used to carry its fonts as base64 (about 60 KB that every open had to download and parse, even for English). They are served as separate cached files instead,
// and only the faces a page really uses are fetched (the Persian font is limited to Persian characters by unicode-range).
let APP_CACHE = null;
const APP_CC = 'private, max-age=60, stale-while-revalidate=604800'; // opens within a minute need no request at all; later ones show the cached copy at once and refresh it in the background
function appAssets() {
  if (APP_CACHE) return APP_CACHE;
  const fonts = [], html = APP_HTML.replace(/url\(data:font\/woff2;base64,([A-Za-z0-9+\/=]+)\)/g, (m, b64) => { fonts.push(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); return `url(/f/${fonts.length - 1}.woff2?v=${VERSION})`; });
  return (APP_CACHE = { html, fonts, etag: '"' + VERSION + '-' + html.length + '"' });
}
function secure(r, app) { try { for (const [k, v] of Object.entries(SEC)) r.headers.set(k, v); if (app) r.headers.set('content-security-policy', CSP); } catch {} return r; }

// Idempotent: creates anything that is missing and never touches existing data, so every deploy is safe — even if the schema step was skipped.
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)',
  "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT 'User', joined INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, lang TEXT, state TEXT, banned INTEGER NOT NULL DEFAULT 0, notify INTEGER NOT NULL DEFAULT 1, jchk INTEGER NOT NULL DEFAULT 0, extra TEXT)",
  'CREATE TABLE IF NOT EXISTS proxies (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, enter TEXT NOT NULL, secret TEXT NOT NULL, created INTEGER NOT NULL, fail INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS idx_proxies_uid ON proxies(uid)',
  'CREATE TABLE IF NOT EXISTS usage (pid TEXT NOT NULL, day TEXT NOT NULL, req INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (pid, day))',
  'CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS channels (id TEXT PRIMARY KEY, title TEXT)',
  "CREATE TABLE IF NOT EXISTS tickets (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, subject TEXT, status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL, upd INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS idx_tickets_uid ON tickets(uid)',
  'CREATE TABLE IF NOT EXISTS msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, tid INTEGER NOT NULL, admin INTEGER NOT NULL DEFAULT 0, text TEXT, ts INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_msgs_tid ON msgs(tid)',
  'CREATE TABLE IF NOT EXISTS shares (alias TEXT PRIMARY KEY, pid TEXT NOT NULL, uid INTEGER NOT NULL, salt TEXT NOT NULL DEFAULT \'\', hash TEXT NOT NULL DEFAULT \'\', created INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, lock INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0)',
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_pid ON shares(pid)',
  'CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, uid INTEGER NOT NULL DEFAULT 0, pid TEXT, kind TEXT NOT NULL, info TEXT)',
  'CREATE INDEX IF NOT EXISTS idx_events_uid ON events(uid, id)',
  'CREATE INDEX IF NOT EXISTS idx_events_pid ON events(pid, id)',
  'CREATE INDEX IF NOT EXISTS idx_events_kind ON events(kind, id)',
  'CREATE INDEX IF NOT EXISTS idx_usage_day ON usage(day)',
];
let schemaOk = false;
async function ensureSchema(env) {
  if (schemaOk) return;
  try { await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q))); schemaOk = true; } catch (e) { console.error('schema check failed', e && e.message); }
}

export default {
  async fetch(req, env, ctx) { return secure(await handle(req, env, ctx), new URL(req.url).pathname === '/app'); },
  async scheduled(ev, env, ctx) { ctx.waitUntil(ensureSchema(env).then(() => cron(env))); },
};
async function handle(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    try {
      if (p === '/app') { // the page itself is small now (fonts are separate files); an unchanged copy is answered with 304 and no body
        const A = appAssets(), h = { 'content-type': 'text/html;charset=utf-8', 'cache-control': APP_CC, etag: A.etag };
        if (req.headers.get('if-none-match') === A.etag) return new Response(null, { status: 304, headers: { etag: A.etag, 'cache-control': APP_CC } });
        return new Response(A.html, { headers: h });
      }
      const fm = p.match(/^\/f\/(\d{1,2})\.woff2$/); // fonts of the mini app: static bytes, cached for a year (the URL carries the version)
      if (fm && req.method === 'GET') { const f = appAssets().fonts[Number(fm[1])]; if (f) return new Response(f, { headers: { 'content-type': 'font/woff2', 'cache-control': 'public, max-age=31536000, immutable' } }); return new Response('no', { status: 404 }); }
      await ensureSchema(env);
      if (eq(p, '/hook/' + env.WH_SECRET) && req.method === 'POST') {
        if ((await metaGet(env, 'whsec')) === '1' && !eq(req.headers.get('x-telegram-bot-api-secret-token'), await hookTok(env))) return new Response('no', { status: 403 });
        const up = await req.json(); ctx.waitUntil(onUpdate(env, u.origin, up).catch((e) => console.error('update failed', e && e.message))); return new Response('ok');
      }
      const um = p.match(/^\/ub\/(\d{5,12})\/([a-f0-9]{24})$/);
      if (um && req.method === 'POST') { // personal bots: Telegram sends the per-bot secret in a header, so a leaked URL alone is useless
        const r = await ubGet(env, um[1]);
        if (!r || !eq(um[2], r.w) || !eq(req.headers.get('x-telegram-bot-api-secret-token'), r.x)) return new Response('no', { status: 403 });
        const up = await req.json().catch(() => null); if (up) ctx.waitUntil(ubUpdate(env, um[1], up).catch((e) => console.error('ub failed', e && e.message)));
        return new Response('ok');
      }
      if (eq(p, '/setup/' + env.WH_SECRET)) return J(await setup(env, u.origin));
      if (p === '/r' && req.method === 'POST') return await report(env, req);
      if (p === '/u' && req.method === 'POST') return await usagePage(env, req);
      if (p.startsWith('/api/') && req.method === 'POST') return await api(req, env, p.slice(5), u.origin);
      if (p === '/') return new Response('Bzgz Proxy', { headers: { 'content-type': 'text/plain' } });
    } catch (e) { return J({ ok: false, error: e.message || 'internal' }, 500); }
    return new Response('Not found', { status: 404 });
}

/* ================= per-proxy limits + personal bots (7.9) ================= */
// Per-proxy settings live in meta 'ps:<pid>' as {dv: max devices, cap: MB per day, exp: expiry ms, note}. 0 / empty = unlimited.
const psOf = (v) => { try { const o = JSON.parse(v || '{}'); return { dv: Math.max(0, Math.min(500, o.dv | 0)), cap: Math.max(0, Math.min(1e6, o.cap | 0)), exp: Math.max(0, Number(o.exp) || 0), note: String(o.note || '').slice(0, 40) }; } catch { return { dv: 0, cap: 0, exp: 0, note: '' }; } };
const psClean = (b, old) => {
  const n = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));
  const o = { ...old };
  if (b.dv !== undefined) o.dv = n(b.dv, 500);
  if (b.cap !== undefined) o.cap = n(b.cap, 1e6);
  if (b.exp !== undefined) { o.exp = n(b.exp, Date.now() + 5 * 365 * 864e5); if (o.exp && o.exp < Date.now()) o.exp = 0; }
  if (b.note !== undefined) o.note = String(b.note).replace(/[<>|]/g, '').trim().slice(0, 40);
  return o;
};
const psSave = (env, pid, o) => (o.dv || o.cap || o.exp || o.note ? metaSet(env, 'ps:' + pid, JSON.stringify(o)) : run(env, 'DELETE FROM meta WHERE k=?', 'ps:' + pid));
// the answer to a proxy's usage report: what the core must enforce right now
async function limitsFor(env, p, today) {
  const s = psOf(await metaGet(env, 'ps:' + p.id));
  let x = 0, u = 0, why = '';
  if (s.exp && Date.now() >= s.exp) { x = 1; u = 3600; why = 'exp'; }
  else if (s.cap && today >= s.cap * 1048576) { x = 1; u = 600; why = 'cap'; }
  return { x, u, dv: s.dv, ip: 0, why };
}

const UBT = {
  en: { bLcg: '📍 Locations', lcgText: '📍 <b>Locations: what they change</b>\n\nA location decides <b>where your proxy runs relative to Telegram</b>. It shortens the leg between the proxy and Telegram\'s servers, which is only about 100–130 ms of a typical ping. It does <b>not</b> change the route between your phone and Cloudflare, which is the biggest part.\n\n<b>How to choose</b>\n• <b>Smart</b> is the best default: Cloudflare puts the proxy where the trip to Telegram is shortest.\n• Telegram\'s main servers are in <b>Amsterdam</b> (most accounts), <b>Miami</b> and <b>Singapore</b>, so the Netherlands, USA and Singapore are natural picks.\n• Test, don\'t guess: after changing it, open the panel → Usage → <b>📡 Phone ping</b>. Each proxy shows the proxy→Telegram time, so you can compare locations with real numbers.\n\nLocation can be changed any time with Update.', bPgd: '🧭 Why is ping high?', bWn: '🆕 What\'s new', pgdText: '🧭 <b>Why is the ping high?</b>\n\nTelegram\'s ping is several round trips in a row (connect, secure the link, upgrade, handshake). Roughly: <b>ping ≈ 5 × the time from your phone to Cloudflare</b>. On a slow route (say 240 ms) that is already about 1200 ms, whatever the proxy does. The proxy itself adds only about 100–130 ms.\n\n<b>What to do</b>\n1. Open the panel → Usage → <b>📡 Phone ping</b>: it measures the real route from this phone.\n2. Try another network (other Wi-Fi or SIM). This changes the result the most.\n\nNo code change can make a slow route fast, so I only promise what can be measured.', wnText: '🆕 <b>What\'s new in 7.21.1</b>\n\n• 🧰 Me tab in sections, with one line under every feature\n• ❓ "What do the buttons do?" help in the Usage tab\n• 👥 Owner: user filters, paging, per-user proxy limit and private note, default limit, broadcast audience\n• ⚡ Core 7.21: ready connections to Telegram, 8 warm lanes, cached bridge page, batching, safer refill; update your proxies\n• 📦 Smaller panel download (fonts are cached separately)', bLnk: '🔗 Links', lnkHdr: '🔗 <b>Your proxy links</b>', lnkNote: 'Tap a link to add the proxy in Telegram. Anyone who has a link can use that proxy.',
  bUsg: '📊 Usage', bPng: '⚡ Ping', bUbm: '🤖 Personal bot', bAdm: '🛠 Admin', bRep: '🔧 Repair down proxies', bBk: '💾 Full backup', bOwnerPanel: '🪟 Owner panel',
  usgHdr: '📊 <b>Your usage</b>', usgSum: (a, b, c) => `Today: <b>${a}</b> · ${b} requests\n7 days: <b>${c}</b>`,
  pngHdr: '⚡ <b>Ping check</b>', pngOpen: 'Time Telegram needs to open a connection (measured by the proxy):', pngSlow: '⚠️ above 600 ms the proxy itself is slow to reach Telegram — try another location.', pngNote: 'The ms above is the bot server → your proxy, not your phone → proxy. For your own number use Ping Doctor in the panel.',
  admText: (u, n, p, d, r, b) => `🛠 <b>Admin</b>\n\n👥 Users: <b>${u}</b> (+${n} today)\n📡 Proxies: <b>${p}</b> (down: ${d})\n📊 Today: ${r} requests · ${b}`,
  repRes: (R) => `🔧 <b>Repair finished</b>\n\nChecked: ${R.checked} · back online: <b>${R.fixed}</b> · still down: <b>${R.still}</b> · owners told: ${R.told}${R.more ? `\n➕ ${R.more} more are marked down — run it again.` : ''}`, repNone: '✅ No proxy is marked down right now.',
  repUser: (n) => `🔴 Your proxy <b>${n}</b> is not answering.\n\nOpen the panel and press <b>Update</b> on it, or create a new proxy in another location. The bot cannot re-deploy it for you without your token.`, repBtn: '🪟 Open panel',
  bkData: (u, p) => `Data backup — ${u} users, ${p} proxies. Keep it private.`, bkCore: 'Proxy core running now', bkApp: 'Mini App running now', bkNote: (v) => `💾 Backup done (v${v}).\nThe full project source (worker + docs + tests) is on GitHub:`, bkZip: '⬇️ Download source (zip)',
  pw: '🔐 <b>Personal bot</b>\n\nSend the password to continue.\n🔒 I delete your message right away.', lock: '⛔ Too many wrong tries. Locked for 15 minutes.', bad: (n) => `❌ Wrong password. ${n} attempt(s) left.`, hi: '✅ Signed in for 12 hours.', menu: (n) => `🪟 <b>Your proxies</b> (${n})\n\nTap one to manage it.`, none: 'You have no proxies yet. Create one in the main bot.', det: (p) => `🔹 <b>${p.name}</b>${p.off ? ' — ⏸ paused' : ''}\n\n📊 Today: <b>${p.today}</b>\n📈 7 days: <b>${p.week}</b>\n👥 Devices: <b>${p.dv || '∞'}</b>\n📦 Daily cap: <b>${p.cap ? p.cap + ' MB' : '∞'}</b>${p.exp ? `\n⏳ Expires: <b>${p.exp}</b>` : ''}\n\nLimits take effect within about 5 minutes.`, add: '➕ Add to Telegram', dv: '👥 Devices', cap: '📦 Daily cap', back: '🔙 Back', out: '🚪 Sign out', bye: '👋 Signed out.', saved: '✔ Saved', limit: (n, w) => `⛔ <b>${n}</b> is ${w === 'exp' ? 'expired' : 'over its daily cap'} and is paused by its limit.`, gone: '⚠️ Not found.', alert: '🚨 Someone entered a wrong password 5 times in your personal bot. It is locked for 15 minutes. Change the password in the panel if it was not you.' },
  fa: { bLcg: '📍 لوکیشن‌ها', lcgText: '📍 <b>لوکیشن چه چیزی را عوض می‌کند؟</b>\n\nلوکیشن تعیین می‌کند <b>پروکسی نسبت به تلگرام کجا اجرا شود</b>. فاصله‌ی پروکسی تا سرورهای تلگرام را کم می‌کند که فقط حدود ۱۰۰ تا ۱۳۰ میلی‌ثانیه از پینگ معمول است. مسیر <b>گوشی تا کلودفلر</b> را، که بخش بزرگ پینگ است، عوض <b>نمی‌کند</b>.\n\n<b>چطور انتخاب کنم؟</b>\n• <b>هوشمند</b> بهترین حالت پیش‌فرض است: کلودفلر پروکسی را جایی می‌گذارد که مسیرش تا تلگرام کوتاه‌تر است.\n• سرورهای اصلی تلگرام در <b>آمستردام</b> (بیشتر اکانت‌ها)، <b>میامی</b> و <b>سنگاپور</b> هستند؛ پس هلند، آمریکا و سنگاپور انتخاب‌های طبیعی‌اند.\n• حدس نزن، اندازه بگیر: بعد از تغییر، پنل ← مصرف ← <b>📡 پینگ از گوشی</b>. زمان پروکسی تا تلگرام برای هر پروکسی نشان داده می‌شود و می‌توانی لوکیشن‌ها را با عدد واقعی مقایسه کنی.\n\nلوکیشن را هر وقت خواستی با «به‌روزرسانی» عوض کن.', bPgd: '🧭 چرا پینگ بالاست؟', bWn: '🆕 تازه‌ها', pgdText: '🧭 <b>چرا پینگ بالاست؟</b>\n\nپینگ تلگرام چند رفت‌وبرگشت پشت‌سرهم است (اتصال، امن‌سازی، ارتقا، دست‌دادن). تقریباً: <b>پینگ ≈ ۵ × زمان گوشی تا کلودفلر</b>. روی مسیر کند (مثلاً ۲۴۰ میلی‌ثانیه) همین الان حدود ۱۲۰۰ می‌شود، هر کاری پروکسی بکند. خود پروکسی فقط حدود ۱۰۰ تا ۱۳۰ میلی‌ثانیه اضافه می‌کند.\n\n<b>چه کنم؟</b>\n۱. پنل ← مصرف ← <b>📡 پینگ از گوشی</b>: مسیر واقعی همین گوشی را اندازه می‌گیرد.\n۲. شبکه‌ی دیگر امتحان کن (وای‌فای یا سیم‌کارت دیگر). بیشترین اثر را دارد.\n\nهیچ تغییری در کد مسیر کند را سریع نمی‌کند؛ برای همین فقط چیزی را قول می‌دهم که قابل اندازه‌گیری است.', wnText: '🆕 <b>تازه‌های ۷.۲۱.۱</b>\n\n• 🧰 تب «من» بخش‌بندی شد و زیر هر قابلیت یک خط توضیح دارد\n• ❓ راهنمای «دکمه‌ها چه می‌کنند؟» در تب مصرف\n• 👥 مالک: فیلتر و صفحه‌بندی کاربران، سقف پروکسی و یادداشت خصوصی هر کاربر، سقف پیش‌فرض، انتخاب مخاطب پیام همگانی\n• ⚡ هسته ۷.۲۱: اتصال آماده به تلگرام، ۸ مسیر گرم، کش صفحه‌ی پل، دسته‌بندی داده و رفع حلقه‌ی بی‌پایان؛ پروکسی‌ها را آپدیت کن\n• 📦 دانلود سبک‌تر پنل (فونت‌ها جدا کش می‌شوند)', bLnk: '🔗 لینک‌ها', lnkHdr: '🔗 <b>لینک پروکسی‌های شما</b>', lnkNote: 'روی لینک بزن تا پروکسی در تلگرام اضافه شود. هر کس لینک را داشته باشد می‌تواند از آن پروکسی استفاده کند.',
  bUsg: '📊 مصرف', bPng: '⚡ پینگ', bUbm: '🤖 ربات شخصی', bAdm: '🛠 مدیریت', bRep: '🔧 تعمیر پروکسی‌های قطع', bBk: '💾 بکاپ کامل', bOwnerPanel: '🪟 پنل مالک',
  usgHdr: '📊 <b>مصرف شما</b>', usgSum: (a, b, c) => `امروز: <b>${a}</b> · ${b} درخواست\nهفت روز: <b>${c}</b>`,
  pngHdr: '⚡ <b>بررسی پینگ</b>', pngOpen: 'زمانی که تلگرام برای باز کردن اتصال لازم دارد (اندازه‌گیری خود پروکسی):', pngSlow: '⚠️ بالای ۶۰۰ میلی‌ثانیه خود پروکسی دیر به تلگرام می‌رسد — لوکیشن دیگری امتحان کن.', pngNote: 'عدد میلی‌ثانیه‌ی بالا از سرور بات تا پروکسی توست، نه گوشی تا پروکسی. برای عدد واقعی خودت از «دکتر پینگ» در پنل استفاده کن.',
  admText: (u, n, p, d, r, b) => `🛠 <b>مدیریت</b>\n\n👥 کاربران: <b>${u}</b> (+${n} امروز)\n📡 پروکسی‌ها: <b>${p}</b> (قطع: ${d})\n📊 امروز: ${r} درخواست · ${b}`,
  repRes: (R) => `🔧 <b>تعمیر تمام شد</b>\n\nبررسی‌شده: ${R.checked} · دوباره آنلاین: <b>${R.fixed}</b> · هنوز قطع: <b>${R.still}</b> · اطلاع به مالک: ${R.told}${R.more ? `\n➕ ${R.more} پروکسی دیگر قطع علامت خورده — دوباره اجرا کن.` : ''}`, repNone: '✅ الان هیچ پروکسی قطع نیست.',
  repUser: (n) => `🔴 پروکسی <b>${n}</b> جواب نمی‌دهد.\n\nپنل را باز کن و روی آن «به‌روزرسانی» را بزن، یا یک پروکسی تازه در لوکیشن دیگر بساز. بات بدون توکن تو نمی‌تواند آن را دوباره دیپلوی کند.`, repBtn: '🪟 باز کردن پنل',
  bkData: (u, p) => `بکاپ داده — ${u} کاربر، ${p} پروکسی. خصوصی نگهش دار.`, bkCore: 'هسته‌ی پروکسی که الان اجرا می‌شود', bkApp: 'مینی‌اپی که الان اجرا می‌شود', bkNote: (v) => `💾 بکاپ انجام شد (v${v}).\nسورس کامل پروژه (ورکر + مستندات + تست‌ها) روی گیت‌هاب است:`, bkZip: '⬇️ دانلود سورس (zip)',
  pw: '🔐 <b>ربات شخصی</b>\n\nبرای ادامه رمز را بفرستید.\n🔒 پیام شما فوراً پاک می‌شود.', lock: '⛔ تلاش اشتباه زیاد بود. ۱۵ دقیقه قفل است.', bad: (n) => `❌ رمز اشتباه است. ${n} تلاش مانده.`, hi: '✅ برای ۱۲ ساعت وارد شدید.', menu: (n) => `🪟 <b>پروکسی‌های شما</b> (${n})\n\nیکی را بزنید تا مدیریت کنید.`, none: 'هنوز پروکسی ندارید. در بات اصلی بسازید.', det: (p) => `🔹 <b>${p.name}</b>${p.off ? ' — ⏸ متوقف' : ''}\n\n📊 امروز: <b>${p.today}</b>\n📈 ۷ روز: <b>${p.week}</b>\n👥 دستگاه: <b>${p.dv || '∞'}</b>\n📦 سقف روزانه: <b>${p.cap ? p.cap + ' MB' : '∞'}</b>${p.exp ? `\n⏳ انقضا: <b>${p.exp}</b>` : ''}\n\nمحدودیت‌ها حدود ۵ دقیقه بعد اعمال می‌شوند.`, add: '➕ افزودن به تلگرام', dv: '👥 دستگاه', cap: '📦 سقف روزانه', back: '🔙 برگشت', out: '🚪 خروج', bye: '👋 خارج شدید.', saved: '✔ ذخیره شد', limit: (n, w) => `⛔ پروکسی <b>${n}</b> ${w === 'exp' ? 'منقضی شده' : 'به سقف روزانه رسیده'} و با محدودیت متوقف شد.`, gone: '⚠️ پیدا نشد.', alert: '🚨 در ربات شخصی شما ۵ بار رمز اشتباه وارد شد و ۱۵ دقیقه قفل شد. اگر خودتان نبودید رمز را در پنل عوض کنید.' },
  ru: { bLcg: '📍 Локации', lcgText: '📍 <b>Локации: что они меняют</b>\n\nЛокация определяет, <b>где работает прокси относительно Telegram</b>. Она сокращает участок между прокси и серверами Telegram — это лишь около 100–130 мс типичного пинга. Маршрут между телефоном и Cloudflare, самая большая часть, <b>не меняется</b>.\n\n<b>Как выбрать</b>\n• <b>Умный</b> — лучший вариант по умолчанию: Cloudflare ставит прокси там, где путь до Telegram короче.\n• Основные серверы Telegram — в <b>Амстердаме</b> (большинство аккаунтов), <b>Майами</b> и <b>Сингапуре</b>, поэтому Нидерланды, США и Сингапур — естественный выбор.\n• Не гадайте, а измеряйте: после смены откройте панель → Использование → <b>📡 Пинг с телефона</b>. Для каждого прокси показано время прокси→Telegram, так что локации можно сравнить по реальным числам.\n\nЛокацию можно менять в любое время через «Обновить».', bPgd: '🧭 Почему высокий пинг?', bWn: '🆕 Что нового', pgdText: '🧭 <b>Почему высокий пинг?</b>\n\nПинг Telegram — это несколько обменов подряд (соединение, защита канала, апгрейд, рукопожатие). Примерно: <b>пинг ≈ 5 × время от телефона до Cloudflare</b>. На медленном маршруте (например 240 мс) это уже около 1200 мс, что бы ни делал прокси. Сам прокси добавляет лишь около 100–130 мс.\n\n<b>Что делать</b>\n1. Панель → Использование → <b>📡 Пинг с телефона</b>: измерит реальный маршрут с этого телефона.\n2. Попробуйте другую сеть (другой Wi-Fi или SIM) — это даёт больше всего.\n\nКод не сделает медленный маршрут быстрым, поэтому я обещаю только то, что можно измерить.', wnText: '🆕 <b>Что нового в 7.21.1</b>\n\n• 🧰 Вкладка «Я» по разделам, у каждой функции есть пояснение\n• ❓ Справка «Что делают кнопки?» во вкладке трафика\n• 👥 Владелец: фильтры и страницы пользователей, личный лимит и заметка, лимит по умолчанию, аудитория рассылки\n• ⚡ Ядро 7.21: готовые соединения с Telegram, 8 тёплых линий, кеш страницы-моста, пакетная обработка; обновите прокси\n• 📦 Панель загружается легче (шрифты кешируются отдельно)', bLnk: '🔗 Ссылки', lnkHdr: '🔗 <b>Ссылки на ваши прокси</b>', lnkNote: 'Нажмите ссылку, чтобы добавить прокси в Telegram. Любой, у кого есть ссылка, может пользоваться этим прокси.',
  bUsg: '📊 Расход', bPng: '⚡ Пинг', bUbm: '🤖 Личный бот', bAdm: '🛠 Админ', bRep: '🔧 Починить упавшие прокси', bBk: '💾 Полный бэкап', bOwnerPanel: '🪟 Панель владельца',
  usgHdr: '📊 <b>Ваш расход</b>', usgSum: (a, b, c) => `Сегодня: <b>${a}</b> · ${b} запросов\n7 дней: <b>${c}</b>`,
  pngHdr: '⚡ <b>Проверка пинга</b>', pngOpen: 'Время, нужное Telegram для открытия соединения (измеряет сам прокси):', pngSlow: '⚠️ выше 600 мс сам прокси медленно достаёт Telegram — попробуйте другую локацию.', pngNote: 'Миллисекунды выше — от сервера бота до вашего прокси, а не от телефона. Свой пинг смотрите в «Докторе пинга» в панели.',
  admText: (u, n, p, d, r, b) => `🛠 <b>Админ</b>\n\n👥 Пользователи: <b>${u}</b> (+${n} сегодня)\n📡 Прокси: <b>${p}</b> (недоступны: ${d})\n📊 Сегодня: ${r} запросов · ${b}`,
  repRes: (R) => `🔧 <b>Починка завершена</b>\n\nПроверено: ${R.checked} · снова онлайн: <b>${R.fixed}</b> · всё ещё недоступны: <b>${R.still}</b> · владельцев уведомлено: ${R.told}${R.more ? `\n➕ Ещё ${R.more} помечены как недоступные — запустите снова.` : ''}`, repNone: '✅ Сейчас нет недоступных прокси.',
  repUser: (n) => `🔴 Ваш прокси <b>${n}</b> не отвечает.\n\nОткройте панель и нажмите «Обновить» или создайте новый прокси в другой локации. Без вашего токена бот не может переразвернуть его.`, repBtn: '🪟 Открыть панель',
  bkData: (u, p) => `Бэкап данных — ${u} пользователей, ${p} прокси. Храните в тайне.`, bkCore: 'Ядро прокси, работающее сейчас', bkApp: 'Mini App, работающее сейчас', bkNote: (v) => `💾 Бэкап готов (v${v}).\nПолный исходный код проекта (воркер + документация + тесты) — на GitHub:`, bkZip: '⬇️ Скачать исходники (zip)',
  pw: '🔐 <b>Личный бот</b>\n\nОтправьте пароль, чтобы продолжить.\n🔒 Сообщение сразу удаляется.', lock: '⛔ Слишком много ошибок. Блокировка на 15 минут.', bad: (n) => `❌ Неверный пароль. Осталось попыток: ${n}.`, hi: '✅ Вход выполнен на 12 часов.', menu: (n) => `🪟 <b>Ваши прокси</b> (${n})\n\nВыберите прокси для управления.`, none: 'Прокси пока нет. Создайте его в основном боте.', det: (p) => `🔹 <b>${p.name}</b>${p.off ? ' — ⏸ пауза' : ''}\n\n📊 Сегодня: <b>${p.today}</b>\n📈 7 дней: <b>${p.week}</b>\n👥 Устройства: <b>${p.dv || '∞'}</b>\n📦 Лимит в день: <b>${p.cap ? p.cap + ' MB' : '∞'}</b>${p.exp ? `\n⏳ Срок: <b>${p.exp}</b>` : ''}\n\nЛимиты применяются примерно через 5 минут.`, add: '➕ Добавить в Telegram', dv: '👥 Устройства', cap: '📦 Лимит в день', back: '🔙 Назад', out: '🚪 Выйти', bye: '👋 Вы вышли.', saved: '✔ Сохранено', limit: (n, w) => `⛔ <b>${n}</b>: ${w === 'exp' ? 'срок истёк' : 'дневной лимит исчерпан'}, прокси приостановлен лимитом.`, gone: '⚠️ Не найдено.', alert: '🚨 В вашем личном боте 5 раз ввели неверный пароль. Блокировка на 15 минут. Если это были не вы, смените пароль в панели.' },
};
const ut = (L, k, ...a) => { const v = (UBT[L] && UBT[L][k]) ?? UBT.en[k]; return typeof v === 'function' ? v(...a) : v; };

const utgRaw = (tok, method, body) => fetch(`https://api.telegram.org/bot${tok}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
const utg = async (tok, method, body) => { // personal bots get the same button colours, with the same fallback
  if (!body || !body.reply_markup || !Array.isArray(body.reply_markup.inline_keyboard)) return utgRaw(tok, method, body);
  const r = await utgRaw(tok, method, { ...body, reply_markup: paint(body.reply_markup) });
  if (r && r.ok === false && /style|button/i.test(String(r.description || '')) && !/not modified/i.test(String(r.description || ''))) return utgRaw(tok, method, { ...body, reply_markup: unpaint(body.reply_markup) });
  return r;
};
const UB_RE = /^(\d{5,12}):[A-Za-z0-9_-]{30,}$/;
const ubKey = async (env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bzgz-ub-key:' + env.WH_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']);
const b64 = (u) => btoa(String.fromCharCode(...u)), unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
// bot tokens are stored AES-GCM encrypted (key derived from WH_SECRET); the password is stored only as a salted PBKDF2 hash
async function ubSeal(env, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await ubKey(env), new TextEncoder().encode(text)))); }
async function ubOpen(env, s) { const [i, c] = String(s).split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(i) }, await ubKey(env), unb64(c))); }
const ubGet = async (env, id) => { try { return JSON.parse((await metaGet(env, 'ub:' + id)) || 'null'); } catch { return null; } };
const ubPut = (env, id, r) => metaSet(env, 'ub:' + id, JSON.stringify(r));
const ubOf = async (env, uid) => { const id = await metaGet(env, 'ubu:' + uid); return id ? { id, r: await ubGet(env, id) } : null; };
async function ubRemove(env, uid) {
  const x = await ubOf(env, uid);
  if (x && x.r) { try { await utg(await ubOpen(env, x.r.t), 'deleteWebhook', {}); } catch {} }
  await env.DB.batch([bind(env, 'DELETE FROM meta WHERE k=?', ['ubu:' + uid]), ...(x ? [bind(env, 'DELETE FROM meta WHERE k=?', ['ub:' + x.id])] : [])]);
}
async function ubAdd(env, origin, uid, token, password) {
  token = String(token || '').trim(); password = String(password || '');
  const m = token.match(UB_RE);
  if (!m || token === env.BOT_TOKEN) return 'token';
  if (password.length < 8 || password.length > 64) return 'pw';
  const id = m[1], ex = await ubGet(env, id);
  if (ex && ex.u !== uid) return 'taken';
  const me = await utg(token, 'getMe', {});
  if (!me.ok || !me.result || !me.result.is_bot || String(me.result.id) !== id) return 'token';
  const cur = await ubOf(env, uid);
  if (cur && cur.id !== id) await ubRemove(env, uid);
  const w = hx(12), x = hx(16), salt = hx(16);
  const hk = await utg(token, 'setWebhook', { url: `${origin}/ub/${id}/${w}`, secret_token: x, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  if (!hk.ok) return 'hook';
  await utg(token, 'setMyCommands', { commands: [{ command: 'start', description: 'Menu' }, { command: 'logout', description: 'Sign out' }] });
  await ubPut(env, id, { u: uid, t: await ubSeal(env, token), s: salt, h: await pbk(password, salt), w, x, f: 0, l: 0, ss: {}, n: String(me.result.username || ''), c: Date.now() });
  await metaSet(env, 'ubu:' + uid, id);
  return null;
}
const ubKb = (rows) => ({ inline_keyboard: rows });
async function ubList(env, tok, chat, L, r) {
  const ps = await myProxies(env, r.u), mm = await metaMany(env, ps.map((p) => 'off:' + p.id));
  const rows = ps.map((p) => [{ text: (mm['off:' + p.id] ? '⏸ ' : '🟢 ') + p.name, callback_data: 'p:' + p.id }]);
  rows.push([{ text: ut(L, 'out'), callback_data: 'x' }]);
  return { text: ps.length ? ut(L, 'menu', ps.length) : ut(L, 'none'), kb: ubKb(rows) };
}
async function ubDetail(env, L, r, pid) {
  const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', pid, r.u);
  if (!p) return null;
  const s = psOf(await metaGet(env, 'ps:' + p.id)), us = await usageOf(env, p.id), off = !!(await metaGet(env, 'off:' + p.id));
  const dvs = [1, 2, 3, 5, 0], caps = [500, 1024, 5120, 20480, 0];
  const mk = (arr, cur, pre, lab) => arr.map((n) => ({ text: (n === cur ? '✅ ' : '') + lab(n), callback_data: `${pre}:${p.id}:${n}` }));
  return {
    text: ut(L, 'det', { name: esc(p.name), off, today: fmtB(us.tb), week: fmtB(us.wb), dv: s.dv, cap: s.cap, exp: s.exp ? fmtDate(s.exp) : '' }),
    kb: ubKb([[{ text: ut(L, 'add'), url: p.enter }], [{ text: ut(L, 'dv'), callback_data: 'n' }], mk(dvs, s.dv, 'd', (n) => (n ? String(n) : '∞')), [{ text: ut(L, 'cap'), callback_data: 'n' }], mk(caps, s.cap, 'c', (n) => (n ? (n >= 1024 ? n / 1024 + 'GB' : n + 'MB') : '∞')), [{ text: ut(L, 'back'), callback_data: 'l' }]]),
  };
}
async function ubUpdate(env, id, up) {
  const r = await ubGet(env, id); if (!r) return;
  let tok; try { tok = await ubOpen(env, r.t); } catch { return; }
  const msg = up.message, q = up.callback_query, ch = (msg && msg.chat) || (q && q.message && q.message.chat);
  if (!ch || ch.type !== 'private') return;
  const chat = ch.id, urow = await one(env, 'SELECT lang, banned FROM users WHERE id=?', r.u);
  if (!urow || urow.banned) return;
  const L = LANGS[urow.lang] ? urow.lang : 'en', now = Date.now(), S = (text, kb) => utg(tok, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb });
  const authed = (r.ss[chat] || 0) > now;
  if (!authed) {
    if (q) { await utg(tok, 'answerCallbackQuery', { callback_query_id: q.id }); return void (await S(ut(L, 'pw'))); }
    const t = String((msg && msg.text) || '');
    if (!t || t.startsWith('/')) return void (await S(r.l > now ? ut(L, 'lock') : ut(L, 'pw')));
    await utg(tok, 'deleteMessage', { chat_id: chat, message_id: msg.message_id });
    if (r.l > now) return void (await S(ut(L, 'lock')));
    if (eq(await pbk(t.trim(), r.s), r.h)) {
      r.f = 0; r.ss[chat] = now + 12 * 3600e3;
      const k = Object.keys(r.ss).sort((a, b) => r.ss[b] - r.ss[a]); for (const c of k.slice(3)) delete r.ss[c];
      await ubPut(env, id, r); await ev(env, 'act:ubot_login', { uid: r.u });
      await S(ut(L, 'hi')); const v = await ubList(env, tok, chat, L, r); return void (await S(v.text, v.kb));
    }
    r.f = (r.f || 0) + 1;
    if (r.f >= 5) { r.f = 0; r.l = now + 15 * 60e3; await ev(env, 'sec:lock', { uid: r.u, info: 'personal bot' }); if (await wants(env, r.u, 'sec')) await say(env, r.u, ut(L, 'alert')); await ubPut(env, id, r); return void (await S(ut(L, 'lock'))); }
    await ubPut(env, id, r); return void (await S(ut(L, 'bad', 5 - r.f)));
  }
  if (q) {
    const [a, pid, val] = String(q.data || '').split(':'), ans = (text) => utg(tok, 'answerCallbackQuery', { callback_query_id: q.id, text });
    const E = (v) => utg(tok, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: v.text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: v.kb });
    if (a === 'x') { delete r.ss[chat]; await ubPut(env, id, r); await ans(); return void (await utg(tok, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: ut(L, 'bye') })); }
    if (a === 'l') { await ans(); return void (await E(await ubList(env, tok, chat, L, r))); }
    if (a === 'p' || a === 'd' || a === 'c') {
      if (a !== 'p') { const px = await one(env, 'SELECT id FROM proxies WHERE id=? AND uid=?', pid, r.u); if (!px) { await ans(ut(L, 'gone')); return; } await psSave(env, pid, psClean(a === 'd' ? { dv: val } : { cap: val }, psOf(await metaGet(env, 'ps:' + pid)))); await ev(env, 'act:pset', { uid: r.u, pid, info: { via: 'bot' } }); }
      const v = await ubDetail(env, L, r, pid); if (!v) { await ans(ut(L, 'gone')); return; }
      await ans(a === 'p' ? '' : ut(L, 'saved')); return void (await E(v));
    }
    return void (await ans());
  }
  const t = String((msg && msg.text) || '');
  if (t.startsWith('/logout')) { delete r.ss[chat]; await ubPut(env, id, r); return void (await S(ut(L, 'bye'))); }
  const v = await ubList(env, tok, chat, L, r); await S(v.text, v.kb);
}

/* ================= usage reports from proxies ================= */
async function report(env, req) {
  const b = await req.json().catch(() => ({}));
  const p = await one(env, 'SELECT p.id,p.secret,p.fail,p.name,p.uid,u.notify,u.lang FROM proxies p JOIN users u ON u.id=p.uid WHERE p.id=?', String(b.p));
  if (!p || !eq(p.secret, b.k)) return new Response('no', { status: 403 });
  const r = Math.min(1e6, Math.max(0, Number(b.r) | 0)), by = Math.min(5e10, Math.max(0, Number(b.b) || 0));
  await env.DB.batch([
    bind(env, 'INSERT INTO usage(pid,day,req,bytes) VALUES(?,?,?,?) ON CONFLICT(pid,day) DO UPDATE SET req=req+excluded.req, bytes=bytes+excluded.bytes', [p.id, day(), r, by]),
    bind(env, 'UPDATE proxies SET seen=?, fail=0 WHERE id=?', [Date.now(), p.id]),
  ]);
  // how long Telegram's side needed to open a socket (core 6.5+). Written only when it changed noticeably or the stored value is older than 20 minutes: that saves one D1 write per report (free plan: 100k writes a day).
  const o = Math.round(Number(b.o));
  if (o > 0 && o <= 60000) {
    let prev = null; try { prev = JSON.parse((await metaGet(env, 'ol:' + p.id)) || 'null'); } catch {}
    if (!prev || !(Date.now() - prev.t < 20 * 60e3) || Math.abs(o - prev.o) >= Math.max(15, prev.o * 0.15)) await metaSet(env, 'ol:' + p.id, JSON.stringify({ o, t: Date.now() }));
  }
  if (p.fail > 0) await markUp(env, p); // a report proves the proxy is alive before the next health check notices
  const td = await one(env, 'SELECT bytes FROM usage WHERE pid=? AND day=?', p.id, day()), lim = await limitsFor(env, p, td ? td.bytes : 0);
  if (lim.x && (await metaGet(env, 'lx:' + p.id)) !== day() + lim.why) { // tell the owner once per day and reason
    await metaSet(env, 'lx:' + p.id, day() + lim.why); await ev(env, 'act:limit', { uid: p.uid, pid: p.id, info: { why: lim.why } });
    if (p.notify) { const L = LANGS[p.lang] ? p.lang : 'en'; await say(env, p.uid, ut(L, 'limit', esc(p.name), lim.why)); }
  }
  return J({ x: lim.x, u: lim.u, dv: lim.dv, ip: lim.ip });
}

// Data for the private usage page that every proxy serves at /_u/<its secret> (authenticated with that same secret)
async function usagePage(env, req) {
  const b = await req.json().catch(() => ({}));
  const p = await one(env, 'SELECT id,name,secret FROM proxies WHERE id=?', String(b.p));
  if (!p || !eq(p.secret, b.k)) return new Response('no', { status: 403 });
  const s = await usageOf(env, p.id), rows = await all(env, 'SELECT day d, bytes b FROM usage WHERE pid=? AND day>=?', p.id, ago(6)), days = [];
  for (let i = 6; i >= 0; i--) { const d = ago(i); days.push({ d, b: rows.find((x) => x.d === d)?.b || 0 }); }
  return J({ name: p.name, off: !!(await metaGet(env, 'off:' + p.id)), tr: s.tr, tb: s.tb, wb: s.wb, days });
}

/* ================= Telegram ================= */
/* Button colours (Bot API 9.4 `style`: "primary" blue, "success" green, "danger" red). Applied centrally by role so every menu is coloured the same way;
   if Telegram ever rejects a style the message is sent again without colours, so colours can never break a reply. */
const STYLE_OF = { new: 'success', rep: 'success', chk: 'success', png: 'primary', dl: 'danger', dy: 'danger', cx: 'danger', x: 'danger' };
const paint = (rm) => {
  if (!rm || !Array.isArray(rm.inline_keyboard)) return rm;
  return { ...rm, inline_keyboard: rm.inline_keyboard.map((row) => row.map((b) => {
    if (!b || b.style) return b;
    const k = String(b.callback_data || '').split(':')[0];
    const st = b.web_app ? 'primary' : String(b.url || '').startsWith('https://t.me/webproxy') ? 'success' : STYLE_OF[k];
    return st ? { ...b, style: st } : b;
  })) };
};
const unpaint = (rm) => (rm && Array.isArray(rm.inline_keyboard) ? { ...rm, inline_keyboard: rm.inline_keyboard.map((row) => row.map((b) => { if (!b || !b.style) return b; const { style, ...r } = b; return r; })) } : rm);
const tgRaw = (env, method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
const tg = async (env, method, body) => {
  if (!body || !body.reply_markup || !Array.isArray(body.reply_markup.inline_keyboard)) return tgRaw(env, method, body);
  const r = await tgRaw(env, method, { ...body, reply_markup: paint(body.reply_markup) });
  if (r && r.ok === false && /style|button/i.test(String(r.description || '')) && !/not modified/i.test(String(r.description || ''))) return tgRaw(env, method, { ...body, reply_markup: unpaint(body.reply_markup) });
  return r;
};
const say = (env, chat, text, kb) => tg(env, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb });
const edit = (env, q, text, kb) => tg(env, 'editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb });
async function setup(env, origin) {
  const C = (l, d) => tg(env, 'setMyCommands', { ...(l ? { language_code: l } : {}), commands: ['start', 'proxies', 'profile', 'support', 'help'].map((c, i) => ({ command: c, description: d[i] })) });
  return {
    webhook: await tg(env, 'setWebhook', { url: `${origin}/hook/${env.WH_SECRET}`, secret_token: await hookTok(env), allowed_updates: ['message', 'callback_query'] }).then(async (r) => { if (r.ok) await metaSet(env, 'whsec', '1'); return r; }),
    menu: await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: '🪟 Panel', web_app: { url: `${origin}/app` } } }),
    cmds: [await C(null, ['Main menu', 'My proxies', 'Profile', 'Support', 'Help']), await C('ru', ['Меню', 'Мои прокси', 'Профиль', 'Поддержка', 'Помощь']), await C('fa', ['منوی اصلی', 'پروکسی‌های من', 'پروفایل', 'پشتیبانی', 'راهنما'])],
  };
}

/* ---------- i18n (bot) ---------- */
// One click: opens Cloudflare's "create token" page with the right permissions already ticked.
const TOKEN_URL = 'https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22workers_scripts%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22account_settings%22%2C%22type%22%3A%22read%22%7D%5D&accountId=*&zoneId=all&name=Bzgz';
const TOKEN_URL_H = TOKEN_URL.replace(/&/g, '&amp;');
const chName = (x) => (String(x.id).startsWith('@') ? x.id : esc(x.title || 'channel'));
const LANGS = { en: 'English', ru: 'Русский', fa: 'فارسی' };
const detect = (from) => { const c = String(from?.language_code || '').slice(0, 2); return c === 'fa' || c === 'ru' ? c : 'en'; };
const fmtDate = (t) => new Date(t).toISOString().slice(0, 10);
const T = {
  en: {
    bFaq: '❓ FAQ', faqT: '❓ <b>Frequently asked questions</b>\n\nTap a question:',
    bKit: '🆘 Emergency kit', bTip: '💡 Stability tips',
    kitHead: (n) => `🆘 <b>Emergency kit</b> — ${n} proxy link(s)\n\nKeep this message. Forward it to Saved Messages so the links stay on your phone even if the network or the bot is down. Try the links in order.`,
    kitFoot: '⚠️ No guarantee. If the connection to the international internet is cut completely, no proxy can work. This only helps while the network is slow or half-open.',
    tipText: '💡 <b>Keep your proxies stable</b>\n\n1. Make 3 proxies in different places (Smart, Netherlands, UK).\n2. Add them all in Telegram now (Settings → Data and Storage → Proxy).\n3. Forward the Emergency kit to Saved Messages.\n4. Keep them updated and not paused.\n5. Use your own domain in Cloudflare instead of workers.dev if you can.\n6. Share by name + password instead of posting links publicly.\n7. If one stops working, tap “New link”.',
    bUse: '🤝 Use a friend’s proxy', bShare: '🤝 Share', bUsage: '📊 Usage page', bBack2: '🔙 Back',
    useAsk: '🤝 <b>Use a friend’s proxy</b>\n\nSend the share name your friend gave you (for example <code>saman</code>). If it has a password I will ask for it.\n\nNo Cloudflare account is needed.\n/cancel to stop.',
    shNone: '⚠️ No shared proxy with that name. Check the spelling and try again.', shPass: '🔐 This proxy is password-protected. Send the password.\n\n🔒 I delete your message right away.',
    shBad: (n) => `❌ Wrong password. ${n} attempt(s) left.`, shLocked: '⛔ Too many wrong tries. This share is locked for 15 minutes.',
    shOk: (n) => `✅ Shared proxy <b>${n}</b> is ready.\nTap the button to add it to Telegram.`, shOff: '⏸ The owner has paused this proxy for now — it will work again when it is resumed.',
    shAlert: (n) => `🚨 Someone entered a wrong password for your share <b>${n}</b> 5 times. It is locked for 15 minutes. Change the password if you did not share it with them.`,
    shNo: '🤝 <b>Sharing</b>\n\nSharing is off for this proxy.\nGive it a name (for example <code>saman</code>) and an optional password. Your friend writes that name in this bot and gets the proxy — no Cloudflare account needed.',
    shInfo: (a, pw, n) => `🤝 <b>Sharing is on</b>\n\nName: <code>${esc(a)}</code>\nPassword: ${pw ? '🔐 yes' : '⚠️ none (anyone who knows the name can use it)'}\nUsed: ${n} time(s)\n\nYour friend opens this bot, taps “Use a friend’s proxy” and writes the name. Removing the share or using “new link” stops it.`,
    shMake: '➕ Turn on sharing', shChange: '✏️ Change name / password', shRemove: '🗑️ Stop sharing',
    shAsk: '✍️ Send the share name and, optionally, a password — separated by a space.\nExample: <code>saman mypass1</code>\nName: 3–24 letters/digits (a-z, 0-9, _ or -). Password: at least 4 characters.\n\n🔒 I delete your message right away.',
    shErr: (c) => ({ alias: '⚠️ The name must be 3–24 characters: a-z, 0-9, _ or -.', pw: '⚠️ The password must be 4–64 characters.', taken: '⚠️ That name is already taken. Choose another one.', notfound: '⚠️ Proxy not found.' }[c] || '⚠️ Error.'),
    shDone: (a, pw) => `✅ Sharing is on: <code>${esc(a)}</code>${pw ? ' · 🔐 password set' : ' · ⚠️ no password'}`, shGone: '🗑️ Sharing stopped.',
    welcome: (n) => `Hi <b>${n}</b> 👋\nCreate personal Telegram proxies on your own Cloudflare account — as many as you need, for you and your family.\n\nPick an option below 👇`,
    bNew: '🚀 Create proxy', bPanel: '🪟 Open panel', bList: '📡 My proxies', bProfile: '👤 Profile', bSupport: '🆘 Support', bHelp: '❓ Help', bLang: '🌐 Language', bBack: '🔙 Menu', bAdd: '➕ Add to Telegram', bRm: '🗑️ Remove from list', bYes: '✅ Yes', bNo: '↩️ No', bCancel: '✖️ Cancel', bStats: '📊 Refresh',
    help: '❓ <b>Help</b>\n\n<b>1. Create</b> — tap “Create proxy”, send a name per person, then your Cloudflare token (Workers Scripts: Edit).\n<b>2. Privacy</b> — the token is used once and <b>never stored</b>; your message is deleted right away.\n<b>3. Connect</b> — open a link in a Telegram app that supports the WEB proxy type and tap Connect.\n<b>4. Monitoring</b> — proxies are checked regularly; you get a message if one goes down.\n\nNeed a hand? Tap “Support”.',
    profile: (u, n) => `👤 <b>Profile</b>\n\nName: ${esc(u.name)}\nID: <code>${u.id}</code>\nJoined: ${fmtDate(u.joined)}\nProxies: ${n}`,
    noProx: '📡 You have no proxies yet.\nTap “Create proxy” 🚀', proxHdr: (n) => `📡 <b>Your proxies</b> (${n})`,
    stOk: '🟢 Online', stDown: '🔴 Down', today: 'Today', week: '7 days', req: 'requests',
    rmAsk: (n) => `🗑️ Remove <b>${esc(n)}</b> from your list?\n\nThe worker stays in your Cloudflare account. To delete it completely use the panel (a one-time token is needed).`, rmDone: '🗑️ Removed.',
    joinTxt: (c) => `❌ <b>Dear user</b>, to use the bot please join the channel(s) below first:\n\n${c.map((x) => '🔗 ' + chName(x)).join('\n')}\n\nThen tap “I joined”.`, joinBtn: '✅ I joined (check again)', joinGo: (c) => '📢 Join ' + (c.title || c.id), notYet: 'You have not joined yet — join first, then try again.',
    supAsk: '🆘 Write your message and send it — our team will reply here.', supOk: (id) => `✅ Message received (#${id}). We will reply soon.`, repHdr: (id) => `💬 <b>Support reply</b> (#${id})`, repBtn: '🆘 Continue chat',
    langPick: '🌐 Choose your language:', nQuota: (n) => `⚠️ Your proxies made about <b>${n}</b> requests today. Cloudflare's free plan allows 100,000 per day per account; after that your proxies stop until tomorrow. Consider pausing proxies you do not use.`, nUp: (n) => `🟢 Proxy <b>${esc(n)}</b> is back online.`, nDown: (n) => `🔴 Proxy <b>${esc(n)}</b> is not responding. Check your Cloudflare worker.`,
    newAsk: '🚀 <b>Create proxies</b>\n\nSend a name for each person, one per line (up to 10).\nFor a single proxy just send one name.\n\n/cancel to stop.',
    credAsk: `🔐 <b>Cloudflare token</b>\n\nTap the link below, press <b>Continue → Create Token</b>, copy the token and send it here. You may add your Account ID on a second line.\n\n🔒 I delete your message immediately and never store the token.\n\n🔗 <a href="${TOKEN_URL_H}">Create the token (permissions are pre-selected)</a>\n\n/cancel to stop.`,
    building: (n) => `⏳ Creating ${n} proxy(ies)…`, made: (n) => `🎉 <b>${n} proxy(ies) ready!</b>\nTap a name to add it to Telegram.\n🔒 Your token was discarded.`,
    badCred: '⚠️ I could not read a token in that message. Send it again or /cancel.', noAcct: '⚠️ I could not find your Account ID automatically. Send the token and the 32-character Account ID on two lines.',
    cfErr: (m) => `⚠️ Cloudflare error: ${esc(m)}\nCheck the token permissions and send it again, or /cancel.`, cancelled: '✖️ Cancelled.', wait: '⏳ Please wait a few seconds.',
    joinedOk: '✅ You have joined — thank you! Everything is unlocked.', joinBroken: '⚠️ The membership check is temporarily unavailable (the owner has been notified). Please try again in a little while.', stOff: '⏸ Paused', limitErr: '⚠️ Limit reached: at most 30 proxies per user.',
  },
  ru: {
    bFaq: '❓ Вопросы', faqT: '❓ <b>Частые вопросы</b>\n\nВыберите вопрос:',
    bKit: '🆘 Аварийный набор', bTip: '💡 Советы',
    kitHead: (n) => `🆘 <b>Аварийный набор</b> — ссылок: ${n}\n\nСохраните это сообщение, перешлите в «Избранное», чтобы ссылки были на телефоне даже без сети и бота. Пробуйте по порядку.`,
    kitFoot: '⚠️ Без гарантий. Если выход в мировой интернет полностью отрезан, ни один прокси не работает. Это помогает только при медленной или частично открытой сети.',
    tipText: '💡 <b>Как держать прокси стабильными</b>\n\n1. Сделайте 3 прокси в разных местах.\n2. Добавьте их все в Telegram заранее.\n3. Перешлите аварийный набор в «Избранное».\n4. Обновляйте и не ставьте на паузу.\n5. Свой домен в Cloudflare вместо workers.dev.\n6. Делитесь по имени и паролю, не публикуйте ссылки.\n7. Если не работает — «Новая ссылка».',
    bUse: '🤝 Прокси друга', bShare: '🤝 Поделиться', bUsage: '📊 Страница трафика', bBack2: '🔙 Назад',
    useAsk: '🤝 <b>Прокси друга</b>\n\nОтправьте имя, которое дал друг (например <code>saman</code>). Если есть пароль, я его спрошу.\n\nАккаунт Cloudflare не нужен.\n/cancel — отмена.',
    shNone: '⚠️ Такого общего прокси нет. Проверьте имя.', shPass: '🔐 Прокси защищён паролем. Отправьте пароль.\n\n🔒 Я сразу удаляю ваше сообщение.',
    shBad: (n) => `❌ Неверный пароль. Осталось попыток: ${n}.`, shLocked: '⛔ Слишком много ошибок. Доступ закрыт на 15 минут.',
    shOk: (n) => `✅ Общий прокси <b>${n}</b> готов.\nНажмите кнопку, чтобы добавить в Telegram.`, shOff: '⏸ Владелец временно приостановил этот прокси.',
    shAlert: (n) => `🚨 Кто-то 5 раз ввёл неверный пароль для <b>${n}</b>. Доступ закрыт на 15 минут.`,
    shNo: '🤝 <b>Общий доступ</b>\n\nДля этого прокси он выключен.\nЗадайте имя (например <code>saman</code>) и необязательный пароль. Друг пишет это имя в боте и получает прокси — аккаунт Cloudflare не нужен.',
    shInfo: (a, pw, n) => `🤝 <b>Общий доступ включён</b>\n\nИмя: <code>${esc(a)}</code>\nПароль: ${pw ? '🔐 есть' : '⚠️ нет (доступ у всех, кто знает имя)'}\nИспользовано: ${n}\n\n«Новая ссылка» или удаление доступа закрывает его.`,
    shMake: '➕ Включить доступ', shChange: '✏️ Изменить имя / пароль', shRemove: '🗑️ Закрыть доступ',
    shAsk: '✍️ Отправьте имя и, при желании, пароль через пробел.\nПример: <code>saman mypass1</code>\nИмя: 3–24 символа (a-z, 0-9, _ или -). Пароль: от 4 символов.\n\n🔒 Я сразу удаляю ваше сообщение.',
    shErr: (c) => ({ alias: '⚠️ Имя: 3–24 символа a-z, 0-9, _ или -.', pw: '⚠️ Пароль: 4–64 символа.', taken: '⚠️ Имя занято.', notfound: '⚠️ Прокси не найден.' }[c] || '⚠️ Ошибка.'),
    shDone: (a, pw) => `✅ Доступ включён: <code>${esc(a)}</code>${pw ? ' · 🔐 пароль задан' : ' · ⚠️ без пароля'}`, shGone: '🗑️ Доступ закрыт.',
    welcome: (n) => `Привет, <b>${n}</b> 👋\nСоздавайте личные прокси для Telegram в своём аккаунте Cloudflare — сколько нужно, для себя и семьи.\n\nВыберите действие ниже 👇`,
    bNew: '🚀 Создать прокси', bPanel: '🪟 Открыть панель', bList: '📡 Мои прокси', bProfile: '👤 Профиль', bSupport: '🆘 Поддержка', bHelp: '❓ Помощь', bLang: '🌐 Язык', bBack: '🔙 Меню', bAdd: '➕ Добавить в Telegram', bRm: '🗑️ Убрать из списка', bYes: '✅ Да', bNo: '↩️ Нет', bCancel: '✖️ Отмена', bStats: '📊 Обновить',
    help: '❓ <b>Помощь</b>\n\n<b>1. Создание</b> — нажмите «Создать прокси», отправьте имя для каждого человека, затем токен Cloudflare (Workers Scripts: Edit).\n<b>2. Приватность</b> — токен используется один раз и <b>нигде не хранится</b>; ваше сообщение сразу удаляется.\n<b>3. Подключение</b> — откройте ссылку в приложении Telegram с поддержкой прокси типа WEB и нажмите Connect.\n<b>4. Мониторинг</b> — прокси проверяются регулярно; если один упадёт, придёт сообщение.\n\nНужна помощь? Нажмите «Поддержка».',
    profile: (u, n) => `👤 <b>Профиль</b>\n\nИмя: ${esc(u.name)}\nID: <code>${u.id}</code>\nС нами с: ${fmtDate(u.joined)}\nПрокси: ${n}`,
    noProx: '📡 Прокси пока нет.\nНажмите «Создать прокси» 🚀', proxHdr: (n) => `📡 <b>Ваши прокси</b> (${n})`,
    stOk: '🟢 Работает', stDown: '🔴 Недоступен', today: 'Сегодня', week: '7 дней', req: 'запросов',
    rmAsk: (n) => `🗑️ Убрать <b>${esc(n)}</b> из списка?\n\nВоркер останется в вашем аккаунте Cloudflare. Для полного удаления используйте панель (нужен одноразовый токен).`, rmDone: '🗑️ Удалено.',
    joinTxt: (c) => `❌ <b>Уважаемый пользователь</b>, чтобы пользоваться ботом, сначала подпишитесь на канал(ы):\n\n${c.map((x) => '🔗 ' + chName(x)).join('\n')}\n\nЗатем нажмите «Я подписался».`, joinBtn: '✅ Я подписался (проверить)', joinGo: (c) => '📢 Подписаться: ' + (c.title || c.id), notYet: 'Вы ещё не подписались — подпишитесь и попробуйте снова.',
    supAsk: '🆘 Напишите сообщение — команда поддержки ответит здесь.', supOk: (id) => `✅ Сообщение получено (#${id}). Скоро ответим.`, repHdr: (id) => `💬 <b>Ответ поддержки</b> (#${id})`, repBtn: '🆘 Продолжить чат',
    langPick: '🌐 Выберите язык:', nQuota: (n) => `⚠️ Ваши прокси сегодня сделали около <b>${n}</b> запросов. Бесплатный тариф Cloudflare — 100 000 в день на аккаунт; после этого прокси остановятся до завтра. Приостановите ненужные прокси.`, nUp: (n) => `🟢 Прокси <b>${esc(n)}</b> снова работает.`, nDown: (n) => `🔴 Прокси <b>${esc(n)}</b> не отвечает. Проверьте воркер в Cloudflare.`,
    newAsk: '🚀 <b>Создание прокси</b>\n\nОтправьте имя для каждого человека, по одному в строке (до 10).\nДля одного прокси отправьте одно имя.\n\n/cancel — отмена.',
    credAsk: `🔐 <b>Токен Cloudflare</b>\n\nНажмите ссылку ниже, затем <b>Continue → Create Token</b>, скопируйте токен и отправьте сюда. Account ID можно добавить второй строкой.\n\n🔒 Я сразу удаляю ваше сообщение и не храню токен.\n\n🔗 <a href="${TOKEN_URL_H}">Создать токен (права уже выбраны)</a>\n\n/cancel — отмена.`,
    building: (n) => `⏳ Создаю прокси: ${n}…`, made: (n) => `🎉 <b>Готово: ${n}!</b>\nНажмите на имя, чтобы добавить в Telegram.\n🔒 Токен удалён.`,
    badCred: '⚠️ Не нашёл токен в сообщении. Отправьте снова или /cancel.', noAcct: '⚠️ Не удалось определить Account ID. Отправьте токен и 32-символьный Account ID двумя строками.',
    cfErr: (m) => `⚠️ Ошибка Cloudflare: ${esc(m)}\nПроверьте права токена и отправьте снова или /cancel.`, cancelled: '✖️ Отменено.', wait: '⏳ Подождите несколько секунд.',
    joinedOk: '✅ Вы подписались — спасибо! Всё разблокировано.', joinBroken: '⚠️ Проверка подписки временно недоступна (владелец уже уведомлён). Попробуйте чуть позже.', stOff: '⏸ Приостановлен', limitErr: '⚠️ Лимит: не более 30 прокси на пользователя.',
  },
  fa: {
    bFaq: '❓ سوالات متداول', faqT: '❓ <b>سوالات متداول</b>\n\nیکی از سوال‌ها رو بزن:',
    bKit: '🆘 کیت اضطراری', bTip: '💡 نکات پایداری',
    kitHead: (n) => `🆘 <b>کیت اضطراری</b> — ${n} لینک پروکسی\n\nاین پیام رو نگه دار و به Saved Messages فوروارد کن تا حتی وقتی شبکه یا ربات قطع شد لینک‌ها روی گوشیت باشن. لینک‌ها رو به ترتیب امتحان کن.`,
    kitFoot: '⚠️ تضمینی نیست. اگه ارتباط با اینترنت جهانی کامل قطع بشه هیچ پروکسی‌ای کار نمی‌کنه. این فقط وقتی کمک می‌کنه که شبکه کند یا نیمه‌بازه.',
    tipText: '💡 <b>پایدار نگه داشتن پروکسی‌ها</b>\n\n۱. سه پروکسی توی جاهای مختلف بساز (هوشمند، هلند، انگلیس).\n۲. همه‌شون رو از الان توی تلگرام اضافه کن (تنظیمات ← داده و ذخیره‌سازی ← پروکسی).\n۳. کیت اضطراری رو به Saved Messages فوروارد کن.\n۴. آپدیت و روشن نگهشون دار.\n۵. اگه میشه دامنه‌ی شخصی خودت رو توی کلودفلر بذار.\n۶. با اسم و رمز اشتراک بذار، لینک رو عمومی پخش نکن.\n۷. اگه یکی کار نکرد «لینک جدید» بزن.\n',
    bUse: '🤝 پروکسی دوستم', bShare: '🤝 اشتراک‌گذاری', bUsage: '📊 صفحه‌ی حجم', bBack2: '🔙 برگشت',
    useAsk: '🤝 <b>استفاده از پروکسی دوستت</b>\n\nاسمی که دوستت بهت داده رو بفرست (مثلاً <code>saman</code>). اگه رمز داشته باشه ازت می‌پرسم.\n\nلازم نیست اکانت کلودفلر داشته باشی.\n/cancel برای لغو.',
    shNone: '⚠️ پروکسی اشتراکی با این اسم پیدا نشد. املاش رو چک کن.', shPass: '🔐 این پروکسی رمز داره. رمز رو بفرست.\n\n🔒 پیامت رو فوراً پاک می‌کنم.',
    shBad: (n) => `❌ رمز اشتباهه. ${n} بار دیگه فرصت داری.`, shLocked: '⛔ تعداد تلاش اشتباه زیاد شد. این اشتراک ۱۵ دقیقه قفله.',
    shOk: (n) => `✅ پروکسی اشتراکی <b>${n}</b> آماده‌ست.\nدکمه‌ی زیر رو بزن تا به تلگرام اضافه بشه.`, shOff: '⏸ صاحب پروکسی فعلاً اون رو متوقف کرده؛ وقتی دوباره روشن بشه کار می‌کنه.',
    shAlert: (n) => `🚨 یه نفر ۵ بار رمز اشتباه برای اشتراک <b>${n}</b> زده. ۱۵ دقیقه قفل شد. اگه اون رو به این شخص ندادی رمز رو عوض کن.`,
    shNo: '🤝 <b>اشتراک‌گذاری</b>\n\nبرای این پروکسی خاموشه.\nیه اسم بهش بده (مثلاً <code>saman</code>) و اگه خواستی رمز بذار. دوستت همون اسم رو توی این ربات می‌نویسه و پروکسی رو می‌گیره — بدون نیاز به اکانت کلودفلر.',
    shInfo: (a, pw, n) => `🤝 <b>اشتراک‌گذاری روشنه</b>\n\nاسم: <code>${esc(a)}</code>\nرمز: ${pw ? '🔐 دارد' : '⚠️ ندارد (هرکس اسم رو بدونه می‌تونه استفاده کنه)'}\nتعداد استفاده: ${n}\n\nدوستت ربات رو باز می‌کنه، «پروکسی دوستم» رو می‌زنه و اسم رو می‌نویسه. با «لینک جدید» یا حذف اشتراک، دسترسی قطع میشه.`,
    shMake: '➕ روشن کردن اشتراک', shChange: '✏️ تغییر اسم / رمز', shRemove: '🗑️ قطع اشتراک',
    shAsk: '✍️ اسم اشتراک و (اختیاری) رمز رو با یک فاصله بفرست.\nمثال: <code>saman mypass1</code>\nاسم: ۳ تا ۲۴ حرف انگلیسی/عدد (a-z, 0-9, _ یا -). رمز: حداقل ۴ کاراکتر.\n\n🔒 پیامت رو فوراً پاک می‌کنم.',
    shErr: (c) => ({ alias: '⚠️ اسم باید ۳ تا ۲۴ کاراکتر از a-z, 0-9, _ یا - باشه.', pw: '⚠️ رمز باید ۴ تا ۶۴ کاراکتر باشه.', taken: '⚠️ این اسم قبلاً گرفته شده، یکی دیگه انتخاب کن.', notfound: '⚠️ پروکسی پیدا نشد.' }[c] || '⚠️ خطا.'),
    shDone: (a, pw) => `✅ اشتراک روشن شد: <code>${esc(a)}</code>${pw ? ' · 🔐 رمز دارد' : ' · ⚠️ بدون رمز'}`, shGone: '🗑️ اشتراک قطع شد.',
    welcome: (n) => `سلام <b>${n}</b> 👋\nروی اکانت کلودفلر خودت هر تعداد پروکسی شخصی تلگرام بساز — برای خودت و خانواده.\n\nاز گزینه‌های زیر شروع کن 👇`,
    bNew: '🚀 ساخت پروکسی', bPanel: '🪟 ورود به پنل', bList: '📡 پروکسی‌های من', bProfile: '👤 پروفایل', bSupport: '🆘 پشتیبانی', bHelp: '❓ راهنما', bLang: '🌐 زبان', bBack: '🔙 منو', bAdd: '➕ افزودن به تلگرام', bRm: '🗑️ حذف از لیست', bYes: '✅ بله', bNo: '↩️ نه', bCancel: '✖️ لغو', bStats: '📊 به‌روزرسانی',
    help: '❓ <b>راهنما</b>\n\n<b>۱) ساخت</b> — «ساخت پروکسی» رو بزن، برای هر نفر یه اسم بفرست و بعد توکن کلودفلر (Workers Scripts: Edit) رو بده.\n<b>۲) حریم خصوصی</b> — توکن فقط یک بار استفاده میشه و <b>هیچ‌جا ذخیره نمیشه</b>؛ پیامت هم سریع پاک میشه.\n<b>۳) اتصال</b> — لینک رو توی تلگرامِ دارای پروکسی نوع WEB باز کن و Connect بزن.\n<b>۴) پایش</b> — سلامت پروکسی‌ها مرتب چک میشه و اگه یکی قطع شد خبرت می‌کنم.\n\nکمک می‌خوای؟ «پشتیبانی» رو بزن.',
    profile: (u, n) => `👤 <b>پروفایل</b>\n\nنام: ${esc(u.name)}\nشناسه: <code>${u.id}</code>\nعضویت: ${fmtDate(u.joined)}\nپروکسی: ${n}`,
    noProx: '📡 هنوز پروکسی نداری.\n«ساخت پروکسی» رو بزن 🚀', proxHdr: (n) => `📡 <b>پروکسی‌های تو</b> (${n})`,
    stOk: '🟢 فعال', stDown: '🔴 قطع', today: 'امروز', week: '۷ روز', req: 'درخواست',
    rmAsk: (n) => `🗑️ <b>${esc(n)}</b> از لیست حذف بشه؟\n\nورکر توی اکانت کلودفلرت می‌مونه. برای حذف کامل از پنل استفاده کن (توکن موقت لازمه).`, rmDone: '🗑️ حذف شد.',
    joinTxt: (c) => `❌ <b>کاربر گرامی</b>، برای استفاده از ربات ابتدا در کانال(های) زیر عضو شوید:\n\n${c.map((x) => '🔗 ' + chName(x)).join('\n')}\n\nسپس روی دکمه «عضو شدم» کلیک کنید.`, joinBtn: '✅ عضو شدم (بررسی مجدد)', joinGo: (c) => '📢 عضویت در ' + (c.title || c.id), notYet: 'هنوز عضو نشدی — اول عضو شو و دوباره امتحان کن.',
    supAsk: '🆘 پیامت رو بنویس و بفرست؛ تیم پشتیبانی همین‌جا جواب میده.', supOk: (id) => `✅ پیامت ثبت شد (#${id}). به‌زودی جواب میدیم.`, repHdr: (id) => `💬 <b>پاسخ پشتیبانی</b> (#${id})`, repBtn: '🆘 ادامه‌ی گفتگو',
    langPick: '🌐 زبان رو انتخاب کن:', nQuota: (n) => `⚠️ پروکسی‌هات امروز حدود <b>${n}</b> درخواست زدن. پلن رایگان کلودفلر روزی ۱۰۰ هزار درخواست برای هر اکانت اجازه می‌ده؛ بعدش پروکسی‌ها تا فردا از کار می‌افتن. پروکسی‌هایی که استفاده نمی‌کنی رو متوقف کن.`, nUp: (n) => `🟢 پروکسی <b>${esc(n)}</b> دوباره فعال شد.`, nDown: (n) => `🔴 پروکسی <b>${esc(n)}</b> پاسخ نمیده. ورکر کلودفلرت رو بررسی کن.`,
    newAsk: '🚀 <b>ساخت پروکسی</b>\n\nبرای هر نفر یه اسم بفرست، هر اسم توی یک خط (حداکثر ۱۰ تا).\nبرای یک پروکسی فقط یه اسم بفرست.\n\n/cancel برای لغو.',
    credAsk: `🔐 <b>توکن کلودفلر</b>\n\nروی لینک زیر بزن، <b>Continue → Create Token</b> رو بزن، توکن رو کپی کن و همین‌جا بفرست. می‌تونی Account ID رو توی خط دوم هم بذاری.\n\n🔒 پیامت رو فوراً پاک می‌کنم و توکن ذخیره نمیشه.\n\n🔗 <a href="${TOKEN_URL_H}">ساخت توکن (دسترسی‌ها از قبل انتخاب شده)</a>\n\n/cancel برای لغو.`,
    building: (n) => `⏳ در حال ساخت ${n} پروکسی…`, made: (n) => `🎉 <b>${n} پروکسی آماده شد!</b>\nروی اسم هر کدوم بزن تا به تلگرام اضافه بشه.\n🔒 توکنت دور ریخته شد.`,
    badCred: '⚠️ توکنی توی این پیام پیدا نکردم. دوباره بفرست یا /cancel.', noAcct: '⚠️ نتونستم Account ID رو خودکار پیدا کنم. توکن و Account ID (۳۲ کاراکتر) رو توی دو خط بفرست.',
    cfErr: (m) => `⚠️ خطا از کلودفلر: ${esc(m)}\nدسترسی‌های توکن رو چک کن و دوباره بفرست، یا /cancel.`, cancelled: '✖️ لغو شد.', wait: '⏳ چند ثانیه صبر کن.',
    joinedOk: '✅ شما جوین شدید — ممنون! همه‌چیز باز شد.', joinBroken: '⚠️ بررسی عضویت موقتاً در دسترس نیست (به مالک خبر داده شد). کمی بعد دوباره امتحان کن.', stOff: '⏸ متوقف', limitErr: '⚠️ سقف پر شد: حداکثر ۳۰ پروکسی برای هر کاربر.',
  },
};
const tr = (L, k, ...a) => { const v = (T[L] && T[L][k]) ?? T.en[k]; return typeof v === 'function' ? v(...a) : v; };

/* ---------- helpers shared by bot and mini app ---------- */
const fixTok = (t) => String(t || '').trim().replace(/^Cfut_/, 'cfut_'); // phone keyboards capitalise the first letter
const cleanNames = (a) => a.map((s) => String(s).replace(/[|<>]/g, '').trim().slice(0, 24)).filter(Boolean).slice(0, 10);
async function guard(env, uid) {
  const k = 'rl' + uid;
  if (Number(await metaGet(env, k)) > Date.now()) return true;
  await metaSet(env, k, String(Date.now() + 4000));
  return false;
}
async function resolveAccount(token, acc) {
  if (/^[a-f0-9]{32}$/i.test(acc || '')) return acc.toLowerCase();
  const list = await cf(token, 'GET', '/accounts').catch(() => []);
  if (Array.isArray(list) && list.length === 1) return list[0].id;
  throw new Error('noacct');
}
const DEF_MAXP = 30; // proxies per user unless the owner changed the default (a_set) or gave that user their own limit (a_uset)
const maxFor = async (env, uid) => Number(await metaGet(env, 'ul:' + uid)) || Number(await metaGet(env, 'maxp')) || DEF_MAXP;
async function createProxies(env, origin, u, names, acc, token, loc) {
  acc = await resolveAccount(token, acc);
  let sub;
  try { sub = (await cf(token, 'GET', `/accounts/${acc}/workers/subdomain`)).subdomain; } catch (e) { if (e.code !== 10007) throw e; }
  if (!sub) sub = (await cf(token, 'PUT', `/accounts/${acc}/workers/subdomain`, { subdomain: 'bz-' + rid(8) })).subdomain;
  const made = [];
  if (((await one(env, 'SELECT COUNT(*) n FROM proxies WHERE uid=?', u.id)).n || 0) + names.length > (await maxFor(env, u.id))) throw new Error('limit');
  try {
    for (const name of names) {
      const id = 'bzgz-' /* new proxies are named bzgz-xxxxxx; older tgp-xxxxxx ones keep working */ + rid(6), psec = hx(16), secret = rid(24), host = `${id}.${sub}.workers.dev`, link = `https://t.me/webproxy?server=${host}&secret=${psec}`;
      const d = await deploy(token, acc, id, { MTSECRET: psec, PID: id, SECRET: secret, REPORT: origin + '/r' }, { loc });
      await run(env, 'INSERT INTO proxies(id,uid,name,url,enter,secret,created) VALUES(?,?,?,?,?,?,?)', id, u.id, name, `https://${host}`, link, secret, Date.now());
      await metaSet(env, 'ver:' + id, BUNDLE);
      if (d.placed) await metaSet(env, 'pl:' + id, loc);
      made.push({ id, name, enter: link, loc: d.placed ? loc : 'auto' });
    }
  } catch (e) { if (made.length) e.made = made; throw e; } // keep the ones that already worked
  return made;
}

/* ---------- forced join (bot + mini app) ---------- */
async function warnOwner(env, text, key) {
  const k = 'jw' + key;
  if (Number(await metaGet(env, k)) > Date.now()) return;
  await metaSet(env, k, String(Date.now() + 3600e3));
  await say(env, OWNER(env), text);
}
async function botIsAdmin(env, chat) {
  const me = (await tg(env, 'getMe', {})).result;
  if (!me) return false;
  const m = await tg(env, 'getChatMember', { chat_id: chat, user_id: me.id });
  return !!(m.ok && ['administrator', 'creator'].includes(m.result.status));
}
// Public channels use t.me/<name>; private ones (numeric id) use an invite link stored in meta `cl<id>`.
const chUrl = async (env, c) => (String(c.id).startsWith('@') ? 'https://t.me/' + c.id.slice(1) : (await metaGet(env, 'cl' + c.id)) || '');
const chans = async (env) => { const rows = await all(env, 'SELECT id,title FROM channels'); for (const c of rows) c.url = await chUrl(env, c); return rows; };
const chOut = (c) => ({ id: c.id, title: c.title, url: c.url || '', broken: !!c.broken });
const lockOn = async (env) => (await metaGet(env, 'fjoff')) !== '1';
async function joinActive(env) { return (await lockOn(env)) && !!(await one(env, 'SELECT id FROM channels LIMIT 1')); }
async function addChannel(env, raw, link) {
  let id = String(raw || '').trim().replace(/^https?:\/\/t\.me\//i, '@').replace(/\/$/, '');
  if (!/^@\w{4,}$/.test(id) && !/^-100\d{5,}$/.test(id)) return 'badch';
  const c = await tg(env, 'getChat', { chat_id: id });
  if (!c.ok || !(await botIsAdmin(env, id))) return 'nochannel';
  if (id.startsWith('-')) {
    link = String(link || '').trim();
    if (!/^https:\/\/t\.me\/(\+|joinchat\/)[\w-]+$/.test(link)) { const x = await tg(env, 'exportChatInviteLink', { chat_id: id }); link = x.ok ? x.result : ''; }
    if (!link) return 'nolink';
    await metaSet(env, 'cl' + id, link);
  }
  await run(env, 'INSERT OR REPLACE INTO channels(id,title) VALUES(?,?)', id, c.result.title || id);
  await run(env, 'UPDATE users SET jchk=0');
  return null;
}
async function missing(env, u, force) {
  if (!force && (await role(env, u.id)) !== 'user') return []; // owner and admins are exempt (use /testjoin to preview)
  if (!force && !(await lockOn(env))) return []; // forced join switched off with /lock off
  const chs = await chans(env);
  if (!chs.length) return [];
  if (!force && u.jchk > Date.now()) return Object.assign([], { verified: true }); // checked within the last minute
  const out = []; let seen = 0; // `seen` counts channels Telegram really answered for; `verified` is true only when all did
  for (const c of chs) {
    const r = await tg(env, 'getChatMember', { chat_id: c.id, user_id: u.id });
    if (!r.ok) {
      await warnOwner(env, `⚠️ Forced join cannot check ${c.id}: ${r.description || 'error'}\nMake the bot an admin of that channel (/joininfo shows details).`, c.id);
      // A set-up problem (bot not admin / removed / channel gone) must NOT silently let everybody in: block until it is fixed.
      // A temporary Telegram problem (rate limit, 5xx, network) fails open for that one request.
      if ([400, 403].includes(r.error_code) && /inaccessible|not found|not enough rights|not a member|kicked|administrator|forbidden/i.test(r.description || '')) out.push({ ...c, broken: true });
      continue;
    }
    seen++;
    const st = r.result.status;
    if (!['member', 'administrator', 'creator'].includes(st) && !(st === 'restricted' && r.result.is_member)) out.push(c);
  }
  out.verified = seen === chs.length;
  if (!out.length && out.verified && !force) await run(env, 'UPDATE users SET jchk=? WHERE id=?', Date.now() + 60000, u.id);
  return out;
}
// Sends the "please join" message (with the channel buttons) to the user's chat with the bot. At most once per 30 s so reopening the panel cannot spam.
async function joinPing(env, origin, u, miss, force) {
  const k = 'jm' + u.id;
  if (!force && Number(await metaGet(env, k)) > Date.now()) return;
  await metaSet(env, k, String(Date.now() + 30e3));
  const L = LANGS[u.lang] ? u.lang : 'en';
  await say(env, u.id, joinMsg(L, miss), joinKb(L, miss));
}
const joinMsg = (L, chs) => tr(L, 'joinTxt', chs) + (chs.some((c) => c.broken) ? '\n\n' + tr(L, 'joinBroken') : '');
const joinKb = (L, chs) => ({ inline_keyboard: [...chs.filter((c) => c.url).map((c) => [{ text: tr(L, 'joinGo', c), url: c.url }]), [{ text: tr(L, 'joinBtn'), callback_data: 'chk' }]] });

async function exportData(env) {
  const [users, proxies, shares, admins, channels, meta, usage] = await Promise.all([
    all(env, 'SELECT id,name,joined,last,lang,banned,notify,extra FROM users ORDER BY id LIMIT 20000'), all(env, 'SELECT id,uid,name,url,enter,secret,created,fail,seen FROM proxies ORDER BY created LIMIT 20000'),
    all(env, 'SELECT alias,pid,uid,salt,hash,created,uses FROM shares LIMIT 20000'), all(env, 'SELECT id FROM admins'), all(env, 'SELECT id,title FROM channels'),
    all(env, "SELECT k,v FROM meta WHERE k LIKE 'off:%' OR k LIKE 'pl:%' OR k LIKE 'ver:%' OR k LIKE 'geo:%' OR k LIKE 'pm:%' OR k LIKE 'ps:%' OR k LIKE 'np:%' OR k='fjoff' LIMIT 40000"), all(env, 'SELECT pid,day,req,bytes FROM usage WHERE day>=? LIMIT 40000', ago(30))]);
  return { app: 'bzgz-proxy-full', v: 1, ts: Date.now(), version: VERSION, users, proxies, shares, admins, channels, meta, usage };
}

/* ================= 7.9.1: repair, full backup from the bot, richer menu ================= */
const olOf = (v) => { try { const o = JSON.parse(v || 'null'); return o && o.o > 0 ? { o: o.o | 0, t: o.t | 0 } : null; } catch { return null; } };
const SRC_ZIP = 'https://github.com/bzgzCode/bzgz-proxy/archive/refs/heads/main.zip';

async function tgDoc(env, chat, name, content, caption) {
  const f = new FormData(); f.append('chat_id', String(chat)); if (caption) { f.append('caption', caption); f.append('parse_mode', 'HTML'); }
  f.append('document', new Blob([content], { type: 'application/octet-stream' }), name);
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, { method: 'POST', body: f }).then((r) => r.json()).catch(() => ({}));
}
// Everything that can be restored: the data export, plus the exact proxy core and Mini App this bot is running right now. The bot's own worker.js is not available at runtime, so the full project comes as a download link.
async function sendBackup(env, chat, L) {
  const d = await exportData(env), stamp = new Date().toISOString().slice(0, 10);
  await tgDoc(env, chat, `bzgz-data-${stamp}.json`, JSON.stringify(d), ut(L, 'bkData', d.users.length, d.proxies.length));
  await tgDoc(env, chat, `core-${VERSION}.html`, PROXY_CODE, ut(L, 'bkCore'));
  await tgDoc(env, chat, `app-${VERSION}.html`, APP_HTML, ut(L, 'bkApp'));
  await say(env, chat, ut(L, 'bkNote', VERSION), { inline_keyboard: [[{ text: ut(L, 'bkZip'), url: SRC_ZIP }]] });
}
// Re-checks every proxy that is marked down (a few per run, to stay inside Cloudflare's per-request limits), clears false alarms, and tells the owners of the ones that are really down what to do.
async function repairAll(env, origin) {
  const ps = await all(env, "SELECT p.id,p.name,p.url,p.secret,p.fail,p.uid,u.notify,u.lang FROM proxies p JOIN users u ON u.id=p.uid WHERE p.fail>0 AND NOT EXISTS (SELECT 1 FROM meta m WHERE m.k='off:'||p.id) ORDER BY p.fail DESC, p.id LIMIT 8");
  const left = (await one(env, "SELECT COUNT(*) n FROM proxies p WHERE p.fail>0 AND NOT EXISTS (SELECT 1 FROM meta m WHERE m.k='off:'||p.id)"))?.n || 0;
  const mm = await metaMany(env, ps.map((p) => 'off:' + p.id).concat(ps.map((p) => 'rn:' + p.id)));
  const R = { checked: 0, fixed: 0, still: 0, told: 0, more: Math.max(0, left - ps.length), list: [] };
  for (const p of ps) {
    if (mm['off:' + p.id]) continue;
    R.checked++;
    let up = false;
    for (let i = 0; i < 2 && !up; i++) up = await fetch(p.url + '/health', { headers: { 'x-k': p.secret }, signal: AbortSignal.timeout(6000) }).then((x) => x.ok).catch(() => false);
    if (up) { await run(env, 'UPDATE proxies SET fail=0 WHERE id=?', p.id); await markUp(env, p); R.fixed++; R.list.push({ id: p.id, name: p.name, ok: true }); continue; }
    R.still++; R.list.push({ id: p.id, name: p.name, ok: false });
    if (R.told < 5 && p.notify && Date.now() - (Number(mm['rn:' + p.id]) || 0) > 6 * 3600e3) { // at most one repair note per proxy every 6 hours
      await metaSet(env, 'rn:' + p.id, String(Date.now()));
      const L = LANGS[p.lang] ? p.lang : 'en';
      await say(env, p.uid, ut(L, 'repUser', esc(p.name)), { inline_keyboard: [[{ text: ut(L, 'repBtn'), web_app: { url: `${origin}/app#use` } }]] }); R.told++;
    }
  }
  await ev(env, 'act:repair', { info: { checked: R.checked, fixed: R.fixed, still: R.still } });
  return R;
}
const repText = (L, R) => R.checked ? ut(L, 'repRes', R) + (R.list.length ? '\n\n' + R.list.map((x) => `${x.ok ? '✅' : '🔴'} ${esc(x.name)}`).join('\n') : '') : ut(L, 'repNone');
async function pingText(env, L, uid) {
  const ps = (await myProxies(env, uid)).slice(0, 6);
  if (!ps.length) return tr(L, 'noProx');
  const rows = await Promise.all(ps.map(async (p) => { const t0 = Date.now(); const ok = await fetch(p.url + '/health', { headers: { 'x-k': p.secret }, signal: AbortSignal.timeout(5000) }).then((x) => x.ok).catch(() => false); return `${ok ? '🟢' : '🔴'} ${esc(p.name)} — ${ok ? Date.now() - t0 + ' ms' : '—'}`; }));
  const ol = await metaMany(env, ps.map((p) => 'ol:' + p.id)), meas = ps.map((p) => ({ p, o: olOf(ol['ol:' + p.id]) })).filter((x) => x.o).map((x) => `⏱ ${esc(x.p.name)}: ${x.o.o} ms${x.o.o > 600 ? ' ⚠️' : ''}`);
  return `${ut(L, 'pngHdr')}\n\n${rows.join('\n')}${meas.length ? `\n\n${ut(L, 'pngOpen')}\n${meas.join('\n')}${meas.some((m) => m.includes('⚠️')) ? `\n${ut(L, 'pngSlow')}` : ''}` : ''}\n\n<i>${ut(L, 'pngNote')}</i>`;
}

async function bestProxy(env, L, uid) {
  const ps = (await myProxies(env, uid)).slice(0, 12);
  if (!ps.length) return { text: tr(L, 'noProx'), kb: back(L) };
  const rows = await Promise.all(ps.map(async (p) => { const t0 = Date.now(); const ok = await fetch(p.url + '/health', { headers: { 'x-k': p.secret }, signal: AbortSignal.timeout(5000) }).then((x) => x.ok).catch(() => false); return { p, ok, ms: ok ? Date.now() - t0 : 1e9 }; }));
  rows.sort((a, b) => a.ms - b.ms);
  const best = rows.find((r) => r.ok);
  const lines = rows.map((r, i) => `${best && r.p.id === best.p.id ? '👑' : r.ok ? '🟢' : '🔴'} ${esc(r.p.name)} — ${r.ok ? r.ms + ' ms' : '—'}`);
  const head = L === 'fa' ? '⚡ <b>سریع‌ترین پروکسی تو</b>' : L === 'ru' ? '⚡ <b>Ваш самый быстрый прокси</b>' : '⚡ <b>Your fastest proxy</b>';
  const note = L === 'fa' ? 'تاج یعنی الان بهترینه؛ روش بزن و وصل شو. برای پینگ واقعی گوشی، تست پینگ پنل رو هم بزن.' : 'The crown is the best right now; tap it and connect.';
  return { text: `${head}\n\n${lines.join('\n')}\n\n<i>${note}</i>`, kb: back(L, [...(best ? [[{ text: '👑 ' + best.p.name, url: best.p.enter }]] : []), [{ text: '🔄', callback_data: 'best' }]]) };
}
async function linksText(env, L, uid) {
  const ps = (await myProxies(env, uid)).slice(0, 12);
  if (!ps.length) return tr(L, 'noProx');
  return `${ut(L, 'lnkHdr')}\n\n${ps.map((p) => `<b>${esc(p.name)}</b>\n<code>${esc(p.enter)}</code>`).join('\n\n')}\n\n<i>${ut(L, 'lnkNote')}</i>`;
}
async function usageText(env, L, uid) {
  const ps = await myProxies(env, uid);
  if (!ps.length) return tr(L, 'noProx');
  let tReq = 0, tB = 0, wB = 0;
  const rows = [];
  for (const p of ps.slice(0, 12)) { const u = await usageOf(env, p.id); tReq += u.tr; tB += u.tb; wB += u.wb; rows.push(`${p.fail >= 2 ? '🔴' : '🟢'} ${esc(p.name)} — ${fmtB(u.tb)} · ${u.tr.toLocaleString('en')} req`); }
  return `${ut(L, 'usgHdr')}\n\n${rows.join('\n')}\n\n${ut(L, 'usgSum', fmtB(tB), tReq.toLocaleString('en'), fmtB(wB))}`;
}
const admText = async (env, L) => { const s = await stats(env); return ut(L, 'admText', s.users, s.newToday, s.proxies, s.down, s.req.toLocaleString('en'), fmtB(s.bytes || 0)); };
const admKb = (L, o, owner) => ({ inline_keyboard: [
  ...(owner ? [[{ text: ut(L, 'bRep'), callback_data: 'rep' }, { text: ut(L, 'bBk'), callback_data: 'bk' }]] : []),
  [{ text: ut(L, 'bOwnerPanel'), web_app: { url: `${o}/app#admin` } }],
  [{ text: tr(L, 'bBack'), callback_data: 'home' }],
] });

/* ---------- screens ---------- */
const FAQ = { fa: [["این ربات چیه؟","یه ربات تلگرام که برات یه پروکسی تلگرام روی حساب کلودفلر خودت می‌سازه. رایگان و متن‌باز."],["توکن کلودفلر امنه؟","توکن فقط برای ساخت پروکسی استفاده میشه و ذخیره نمیشه. بهتره بعد از ساخت پاکش کنی."],["چطور وصل بشم؟","بعد از ساخت، دکمه «افزودن به تلگرام» رو بزن و تایید کن. یا لینک پروکسی رو توی چت بزن."],["پروکسی قطع‌وصل میشه، چیکار کنم؟","اول آپدیت رو بزن (مینی‌اپ ← مصرف). بعد لوکیشن «هوشمند» یا هلند/آلمان رو امتحان کن. اگه حجم درخواست امروز نزدیک ۱۰۰ هزاره، سقف رایگان کلودفلر داره پر میشه؛ یه پروکسی دیگه بساز."],["کدوم لوکیشن بهتره؟","اول «هوشمند»، بعد هلند یا آلمان. با دانلود یه فایل توی تلگرام سرعت رو مقایسه کن؛ تست پینگ فقط فاصله تا کلودفلر رو نشون میده."],["چطور آپدیت کنم؟","مینی‌اپ ← مصرف ← دکمه «آپدیت». هیچ‌چیز خودکار آپدیت نمیشه و لینک و تنظیماتت همون می‌مونه."],["چطور به دوستم بدم؟","روی پروکسی «اشتراک‌گذاری» رو بزن، اسم و رمز بذار. دوستت توی ربات «پروکسی دوستم» رو می‌زنه و اسم رو می‌نویسه."],["اگه اینترنت قطع شد؟","«کیت اضطراری» رو از قبل به Saved Messages فوروارد کن و چند پروکسی توی جاهای مختلف داشته باش. در قطع کامل اینترنت بین‌الملل هیچ پروکسی‌ای کار نمی‌کنه."]], en: [["What is this bot?","A Telegram bot that builds a Telegram proxy on your own Cloudflare account. Free and open source."],["Is my Cloudflare token safe?","The token is only used to create the proxy and is never stored. Delete it afterwards."],["How do I connect?","After creating, tap “Add to Telegram” and confirm, or paste the proxy link in any chat."],["My proxy keeps dropping, what now?","Update it first (Mini App → Usage). Then try the Smart location or Netherlands/Germany. If today's requests are close to 100k, the free Cloudflare limit is running out — make another proxy."],["Which location is best?","Smart first, then Netherlands or Germany. Compare real speed by downloading a file in Telegram; the ping test only shows the distance to Cloudflare."],["How do I update?","Mini App → Usage → Update. Nothing updates automatically and your link and settings stay the same."],["How do I give it to a friend?","Tap “Share” on the proxy, set a name and a password. Your friend taps “Use a friend's proxy” in the bot and writes the name."],["What if the internet is cut?","Forward the Emergency kit to Saved Messages and keep a few proxies in different places. If the connection to the international internet is cut completely, no proxy works."]] };
const faqOf = (L) => FAQ[L] || FAQ.en;
const faqKb = (L) => back(L, faqOf(L).map(([q], i) => [{ text: q, callback_data: 'fq:' + i }]));
const home = (L, o, adm) => ({ inline_keyboard: [
  [{ text: tr(L, 'bNew'), callback_data: 'new' }, { text: tr(L, 'bPanel'), web_app: { url: `${o}/app` } }],
  [{ text: L === 'fa' ? '⚡ سریع‌ترین پروکسی من' : L === 'ru' ? '⚡ Мой самый быстрый прокси' : '⚡ My fastest proxy', callback_data: 'best' }],
  [{ text: tr(L, 'bList'), callback_data: 'list' }, { text: ut(L, 'bLnk'), callback_data: 'lnk' }],
  [{ text: ut(L, 'bPng'), callback_data: 'png' }, { text: ut(L, 'bUsg'), callback_data: 'usg' }],
  [{ text: tr(L, 'bKit'), callback_data: 'kit' }, { text: tr(L, 'bUse'), callback_data: 'use' }],
  [{ text: ut(L, 'bUbm'), web_app: { url: `${o}/app#me` } }, { text: tr(L, 'bProfile'), callback_data: 'profile' }],
  [{ text: ut(L, 'bPgd'), callback_data: 'pgd' }, { text: ut(L, 'bLcg'), callback_data: 'lcg' }],
  [{ text: tr(L, 'bSupport'), callback_data: 'sup' }, { text: tr(L, 'bFaq'), callback_data: 'faq' }],
  [{ text: tr(L, 'bTip'), callback_data: 'tip' }, { text: tr(L, 'bLang'), callback_data: 'lang' }],
  [{ text: tr(L, 'bHelp'), callback_data: 'help' }, { text: ut(L, 'bWn'), callback_data: 'wn' }],
  ...(adm ? [[{ text: ut(L, 'bAdm'), callback_data: 'adm' }]] : []),
] });


const back = (L, extra = []) => ({ inline_keyboard: [...extra, [{ text: tr(L, 'bBack'), callback_data: 'home' }]] });
const cancelKb = (L) => ({ inline_keyboard: [[{ text: tr(L, 'bCancel'), callback_data: 'cx' }]] });
const usageOf = (env, pid) => one(env, 'SELECT COALESCE(SUM(CASE WHEN day=? THEN req END),0) tr, COALESCE(SUM(CASE WHEN day=? THEN bytes END),0) tb, COALESCE(SUM(bytes),0) wb FROM usage WHERE pid=? AND day>=?', day(), day(), pid, ago(6));
async function proxyText(env, L, p) {
  const s = await usageOf(env, p.id), off = !!(await metaGet(env, 'off:' + p.id));
  return `📡 <b>${esc(p.name)}</b>\n\n🔗 <code>${esc(p.enter)}</code>\n${off ? tr(L, 'stOff') : p.fail >= 2 ? tr(L, 'stDown') : tr(L, 'stOk')}\n\n📊 ${tr(L, 'today')}: ${s.tr.toLocaleString('en')} ${tr(L, 'req')} · ${fmtB(s.tb)}\n📅 ${tr(L, 'week')}: ${fmtB(s.wb)}`;
}
const proxyKb = (L, p, fresh) => back(L, [[{ text: tr(L, 'bAdd'), url: p.enter }], [{ text: tr(L, 'bShare'), callback_data: 'sh:' + p.id }, ...(fresh ? [{ text: tr(L, 'bUsage'), url: `${p.url}/_u/${p.secret}?l=${L === 'fa' ? 'fa' : 'en'}` }] : [])], [{ text: tr(L, 'bStats'), callback_data: 'px:' + p.id }, { text: tr(L, 'bRm'), callback_data: 'dl:' + p.id }]]);

/* ---------- user ---------- */
async function getUser(env, from) {
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || 'User';
  let u = await one(env, 'SELECT * FROM users WHERE id=?', from.id);
  if (!u) {
    await run(env, 'INSERT INTO users(id,name,joined,last,lang) VALUES(?,?,?,?,?)', from.id, name, Date.now(), Date.now(), detect(from));
    u = await one(env, 'SELECT * FROM users WHERE id=?', from.id);
  } else if (u.name !== name || !u.lang || Date.now() - u.last > 36e5) {
    u.lang = u.lang || detect(from);
    await run(env, 'UPDATE users SET name=?, last=?, lang=? WHERE id=?', name, Date.now(), u.lang, from.id); u.name = name;
  }
  return u;
}
const offSet = async (env) => new Set((await all(env, "SELECT k FROM meta WHERE k LIKE 'off:%'")).map((r) => r.k.slice(4)));
const myProxies = (env, uid) => all(env, 'SELECT id,name,url,enter,secret,created,fail,seen FROM proxies WHERE uid=? ORDER BY created', uid);

// Emergency kit: every link of the user in ONE message, so it sits in the chat (and in Saved Messages if forwarded) when the network gets bad.
async function kitText(env, L, uid) {
  const ps = await myProxies(env, uid), mm = await metaMany(env, ps.map((p) => 'off:' + p.id)), off = { has: (id) => !!mm['off:' + id] };
  if (!ps.length) return null;
  return tr(L, 'kitHead', ps.length) + '\n\n' + ps.map((p, i) => `<b>${i + 1}.</b> ${esc(p.name)}${off.has(p.id) ? ' ⏸' : ''}\n<code>${esc(p.enter)}</code>`).join('\n\n') + '\n\n' + tr(L, 'kitFoot');
}
const kitKb = (L) => back(L, [[{ text: tr(L, 'bTip'), callback_data: 'tip' }]]);

/* ---------- proxy sharing: a friend types the share name (and password) in the bot and gets the owner's proxy — no Cloudflare account needed ---------- */
const ALIAS = /^[a-z0-9][a-z0-9_-]{2,23}$/;
const RESERVED = new Set(['start', 'help', 'new', 'cancel', 'profile', 'proxies', 'support', 'admin', 'use', 'menu', 'panel', 'stop', 'lock', 'bot']);
const hexOf = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
// PBKDF2-SHA256, 100 000 rounds (the maximum Workers allow) with a random salt per share — the password itself is never stored
const pbk = async (pw, salt) => hexOf(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']), 256));
async function setShare(env, uid, pid, aliasRaw, pw) {
  const alias = String(aliasRaw || '').trim().toLowerCase();
  if (!ALIAS.test(alias) || RESERVED.has(alias)) return 'alias';
  pw = String(pw || '');
  if (pw && (pw.length < 4 || pw.length > 64)) return 'pw';
  if (!(await one(env, 'SELECT id FROM proxies WHERE id=? AND uid=?', pid, uid))) return 'notfound';
  const ex = await one(env, 'SELECT pid FROM shares WHERE alias=?', alias);
  if (ex && ex.pid !== pid) return 'taken';
  const salt = pw ? hx(16) : '';
  await env.DB.batch([bind(env, 'DELETE FROM shares WHERE pid=?', [pid]), bind(env, 'INSERT INTO shares(alias,pid,uid,salt,hash,created) VALUES(?,?,?,?,?,?)', [alias, pid, uid, salt, pw ? await pbk(pw, salt) : '', Date.now()])]);
  return null;
}
const shareOf = (env, pid) => one(env, 'SELECT alias, hash<>\'\' pw, uses, lock FROM shares WHERE pid=?', pid);
// returns true when the message was handled (silent: unknown names fall through to the normal menu)
async function useShare(env, L, u, chat, alias, pw, silent) {
  alias = String(alias || '').trim().toLowerCase();
  const s = ALIAS.test(alias) ? await one(env, 'SELECT s.*, p.enter, p.name pname, p.uid owner FROM shares s JOIN proxies p ON p.id=s.pid WHERE s.alias=?', alias) : null;
  if (!s) { if (!silent) await say(env, chat, tr(L, 'shNone'), back(L)); return !silent; }
  if (s.lock > Date.now()) { await say(env, chat, tr(L, 'shLocked'), back(L)); return true; }
  if (s.hash) {
    if (pw === undefined) { await run(env, 'UPDATE users SET state=? WHERE id=?', 'sp:' + alias, u.id); await say(env, chat, tr(L, 'shPass'), cancelKb(L)); return true; }
    if (!eq(await pbk(String(pw), s.salt), s.hash)) {
      const f = s.fails + 1;
      if (f >= 5) { await run(env, 'UPDATE shares SET fails=0, lock=? WHERE alias=?', Date.now() + 15 * 60e3, alias); await ev(env, 'sec:lock', { uid: s.owner, info: alias }); if (await wants(env, s.owner, 'sec')) await say(env, s.owner, tr('en', 'shAlert', alias)); await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id); await say(env, chat, tr(L, 'shLocked'), back(L)); }
      else { await run(env, 'UPDATE shares SET fails=? WHERE alias=?', f, alias); await say(env, chat, tr(L, 'shBad', 5 - f), cancelKb(L)); }
      return true;
    }
  }
  await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id);
  await run(env, 'UPDATE shares SET fails=0, uses=uses+1 WHERE alias=?', alias);
  const off = await metaGet(env, 'off:' + s.pid);
  await say(env, chat, tr(L, 'shOk', esc(alias)) + (off ? '\n\n' + tr(L, 'shOff') : ''), back(L, [[{ text: tr(L, 'bAdd'), url: s.enter }]]));
  return true;
}
const shareText = async (env, L, p) => { const s = await shareOf(env, p.id); return s ? tr(L, 'shInfo', s.alias, !!s.pw, s.uses) : tr(L, 'shNo'); };
const shareKb = (L, p, has) => back(L, [[{ text: tr(L, has ? 'shChange' : 'shMake'), callback_data: 'ss:' + p.id }, ...(has ? [{ text: tr(L, 'shRemove'), callback_data: 'sx:' + p.id }] : [])], [{ text: tr(L, 'bBack2'), callback_data: 'px:' + p.id }]]);

/* ---------- support ---------- */
async function adminIds(env) { return [OWNER(env), ...(await all(env, 'SELECT id FROM admins')).map((a) => a.id)]; }

async function userMsg(env, origin, u, text, tid) {
  const now = Date.now();
  let t = tid ? await one(env, 'SELECT * FROM tickets WHERE id=? AND uid=?', tid, u.id) : await one(env, "SELECT * FROM tickets WHERE uid=? AND status='open' ORDER BY id DESC", u.id);
  if (!t) { const r = await run(env, 'INSERT INTO tickets(uid,subject,created,upd) VALUES(?,?,?,?)', u.id, text.slice(0, 40), now, now); t = { id: r.meta.last_row_id }; }
  await env.DB.batch([bind(env, 'INSERT INTO msgs(tid,admin,text,ts) VALUES(?,0,?,?)', [t.id, text.slice(0, 2000), now]), bind(env, "UPDATE tickets SET upd=?, status='open' WHERE id=?", [now, t.id])]);
  for (const a of await adminIds(env)) await say(env, a, `🆘 <b>Ticket #${t.id}</b> — ${esc(u.name)} (<code>${u.id}</code>)\n\n${esc(text.slice(0, 800))}`, { inline_keyboard: [[{ text: '💬 Reply', callback_data: 'tr:' + t.id }, { text: '✅ Close', callback_data: 'tc:' + t.id }]] });
  return { id: t.id };
}
async function adminReply(env, origin, tid, text) {
  const t = await one(env, 'SELECT t.*, u.lang FROM tickets t JOIN users u ON u.id=t.uid WHERE t.id=?', tid);
  if (!t) return false;
  const L = LANGS[t.lang] ? t.lang : 'en';
  await env.DB.batch([bind(env, 'INSERT INTO msgs(tid,admin,text,ts) VALUES(?,1,?,?)', [tid, text.slice(0, 2000), Date.now()]), bind(env, 'UPDATE tickets SET upd=? WHERE id=?', [Date.now(), tid])]);
  await say(env, t.uid, `${tr(L, 'repHdr', tid)}\n\n${esc(text)}`, { inline_keyboard: [[{ text: tr(L, 'repBtn'), web_app: { url: `${origin}/app#support` } }]] });
  return true;
}

/* ---------- create proxies inside the bot (token is used once, never stored) ---------- */
async function startNew(env, L, u) { await run(env, "UPDATE users SET state='names' WHERE id=?", u.id); return { text: tr(L, 'newAsk'), kb: cancelKb(L) }; }
async function doBotCreate(env, origin, L, u, chat, m, text) {
  const parts = text.split(/\s+/).filter(Boolean);
  const acc = parts.find((x) => /^[a-f0-9]{32}$/i.test(x));
  const token = fixTok(parts.filter((x) => x !== acc).sort((a, b) => b.length - a.length)[0] || '');
  await tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id }); // remove the token from the chat right away
  if (token.length < 20) return await say(env, chat, tr(L, 'badCred'), cancelKb(L));
  if (await guard(env, u.id)) return await say(env, chat, tr(L, 'wait'));
  const mt = await metaGet(env, 'maint'); if (mt && (await role(env, u.id)) === 'user') return await say(env, chat, '🛠️ ' + (mt === '1' ? 'Maintenance — please try again later.' : esc(mt)));
  const names = u.state.slice(5).split('|');
  await say(env, chat, tr(L, 'building', names.length));
  try {
    const made = await createProxies(env, origin, u, names, acc, token);
    await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id);
    await say(env, chat, tr(L, 'made', made.length), back(L, made.map((p) => [{ text: '➕ ' + p.name, url: p.enter }])));
  } catch (e) {
    if (e.made?.length) { await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id); await say(env, chat, tr(L, 'made', e.made.length), back(L, e.made.map((p) => [{ text: '➕ ' + p.name, url: p.enter }]))); }
    await say(env, chat, e.message === 'noacct' ? tr(L, 'noAcct') : e.message === 'limit' ? tr(L, 'limitErr') : tr(L, 'cfErr', e.message), e.made?.length ? undefined : cancelKb(L));
  }
}

/* ---------- update router ---------- */
async function onUpdate(env, origin, up) {
  const from = (up.callback_query || up.message || {}).from;
  if (!from || from.is_bot) return;
  const u = await getUser(env, from);
  if (u.banned) return;
  const L = LANGS[u.lang] ? u.lang : 'en';
  if (up.callback_query) return onCallback(env, origin, up.callback_query, u, L);

  const m = up.message, chat = m.chat.id, t = (m.text || '').trim();
  if (!t || m.chat.type !== 'private') return; // never process tokens or commands from groups
  const [cmd, ...rest] = t.split(/\s+/), arg = rest.join(' '), r = await role(env, u.id);

  if (cmd === '/joininfo' && r !== 'user') {
    const chs = await chans(env);
    if (!chs.length) return await say(env, chat, '🔎 No channels configured yet. Use /addchannel @name');
    const me = (await tg(env, 'getMe', {})).result || {};
    let txt = `🔎 <b>Forced join</b>: ${(await lockOn(env)) ? '🔒 ON' : '🔓 OFF'}\nYour role: ${r} (owner/admins are exempt — use /testjoin or another account)\n`;
    for (const c of chs) {
      const b = await tg(env, 'getChatMember', { chat_id: c.id, user_id: me.id }), m = await tg(env, 'getChatMember', { chat_id: c.id, user_id: u.id });
      txt += `\n<b>${esc(c.id)}</b>\n• bot: ${b.ok ? b.result.status : '❌ ' + esc(b.description || '')}\n• you: ${m.ok ? m.result.status : '❌ ' + esc(m.description || '')}`;
    }
    return await say(env, chat, txt);
  }
  if (cmd === '/testjoin' && r !== 'user') { const mm = await missing(env, u, true); return await (mm.length ? say(env, chat, joinMsg(L, mm), joinKb(L, mm)) : say(env, chat, '✅ You are a member of every required channel.')); }
  const miss = await missing(env, u);
  if (miss.length) { if (/^(cred|sp|shs):/.test(u.state || '')) await tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id }); return await say(env, chat, joinMsg(L, miss), joinKb(L, miss)); }

  if (cmd === '/cancel') { await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id); return await say(env, chat, tr(L, 'cancelled'), home(L, origin, (await role(env, u.id)) !== 'user')); }
  if (cmd === '/new') { const v = await startNew(env, L, u); return await say(env, chat, v.text, v.kb); }
  if (u.state === 'names' && !t.startsWith('/')) {
    const names = cleanNames(t.split(/\n|,|،/));
    if (!names.length) return await say(env, chat, tr(L, 'newAsk'), cancelKb(L));
    await run(env, 'UPDATE users SET state=? WHERE id=?', 'cred:' + names.join('|'), u.id);
    return await say(env, chat, tr(L, 'credAsk'), cancelKb(L));
  }
  if (u.state?.startsWith('cred:') && !t.startsWith('/')) return await doBotCreate(env, origin, L, u, chat, m, t);
  if (u.state?.startsWith('sp:') && !t.startsWith('/')) { await tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id }); return await useShare(env, L, u, chat, u.state.slice(3), t); }
  if (u.state === 'alias' && !t.startsWith('/')) { const [a, ...pw] = t.split(/\s+/); if (pw.length) await tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id }); await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id); return await useShare(env, L, u, chat, a, pw.length ? pw.join(' ') : undefined); }
  if (u.state?.startsWith('shs:') && !t.startsWith('/')) {
    await tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id });
    const pid = u.state.slice(4), [a, ...pw] = t.split(/\s+/), e = await setShare(env, u.id, pid, a, pw.join(' '));
    if (e) return await say(env, chat, tr(L, 'shErr', e), cancelKb(L));
    await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id);
    return await say(env, chat, tr(L, 'shDone', a.toLowerCase(), !!pw.join(' ')), back(L, [[{ text: tr(L, 'bBack2'), callback_data: 'px:' + pid }]]));
  }
  if (cmd === '/use') return await (arg ? useShare(env, L, u, chat, arg.split(/\s+/)[0], arg.split(/\s+/).length > 1 ? arg.split(/\s+/).slice(1).join(' ') : undefined) : (run(env, "UPDATE users SET state='alias' WHERE id=?", u.id).then(() => say(env, chat, tr(L, 'useAsk'), cancelKb(L)))));
  if (cmd === '/start' && /^use_[a-z0-9_-]{3,24}$/i.test(arg)) return await useShare(env, L, u, chat, arg.slice(4), undefined);

  if (cmd === '/profile') return await say(env, chat, tr(L, 'profile', u, (await myProxies(env, u.id)).length), home(L, origin));
  if (cmd === '/help') return await say(env, chat, tr(L, 'help'), back(L));
  if (cmd === '/proxies') { const v = await listView(env, L, u); return await say(env, chat, v.text, v.kb); }
  if (cmd === '/support') { await run(env, "UPDATE users SET state='ticket' WHERE id=?", u.id); return await say(env, chat, tr(L, 'supAsk')); }

  if (u.state?.startsWith('reply:') && r !== 'user' && !t.startsWith('/')) {
    await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id);
    return await say(env, chat, (await adminReply(env, origin, Number(u.state.slice(6)), t)) ? '✅ Sent.' : '⚠️ Ticket not found.');
  }
  if (u.state === 'ticket' && !t.startsWith('/')) { await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id); const r = await userMsg(env, origin, u, t); return r.ai ? await say(env, chat, L === 'fa' ? 'اگه جوابت رو نگرفتی، دوباره بنویس تا تیم انسانی بررسی کنه.' : 'If that did not help, write again and the human team will check.', back(L)) : await say(env, chat, tr(L, 'supOk', r.id), back(L)); }

  if (r !== 'user') {
    const id = /^\d+$/.test(arg.split(' ')[0]) ? Number(arg.split(' ')[0]) : null;
    if (cmd === '/admin') { const s = await stats(env); return await say(env, chat, `🛠️ <b>Admin</b>\n\n👥 Users: <b>${s.users}</b> (+${s.newToday} today)\n📡 Proxies: ${s.proxies} (down: ${s.down})\n📊 Today: ${s.req.toLocaleString('en')} requests · ${fmtB(s.bytes)}\n🆘 Open tickets: ${s.tickets}\n\n/user id · /ban id · /unban id · /adduser id\n/broadcast text\n(owner) /addadmin id · /rmadmin id · /maint on|off · /announce text|off\n/down · /users [search] · /top · /note id text\n/addchannel @x (or -100id + invite link) · /rmchannel @x\n/lock on|off (forced join) · /testjoin · /joininfo`, { inline_keyboard: [[{ text: '🛠️ Admin panel', web_app: { url: `${origin}/app#admin` } }]] }); }
    if (cmd === '/user' && id) return await say(env, chat, await userCard(env, id));
    if (cmd === '/ban' && id) { await run(env, 'UPDATE users SET banned=1 WHERE id=?', id); return await say(env, chat, '⛔ Banned'); }
    if (cmd === '/unban' && id) { await run(env, 'UPDATE users SET banned=0 WHERE id=?', id); return await say(env, chat, '✅ Unbanned'); }
    if (cmd === '/adduser' && id) { await addUser(env, id); return await say(env, chat, '✅ Done'); }
    if (r === 'owner') {
      if (cmd === '/repair') return await say(env, chat, repText(L, await repairAll(env, origin)));
      if (cmd === '/backup') { await ev(env, 'act:backup', { uid: u.id }); return await sendBackup(env, chat, L); }
      if (cmd === '/maint') { const [m, ...rest] = arg.split(' '); if (m === 'on') { await metaSet(env, 'maint', rest.join(' ').replace(/[<>]/g, '').slice(0, 200) || '1'); await ev(env, 'act:maint', { uid: u.id, info: 'on' }); return await say(env, chat, '🛠 Maintenance ON — new creates/updates by users are paused.'); } if (m === 'off') { await run(env, "DELETE FROM meta WHERE k='maint'"); await ev(env, 'act:maint', { uid: u.id, info: 'off' }); return await say(env, chat, '✅ Maintenance OFF.'); } return await say(env, chat, 'Usage: /maint on [message] · /maint off'); }
      if (cmd === '/announce') { if (!arg || arg === 'off') { await run(env, "DELETE FROM meta WHERE k='ann'"); await ev(env, 'act:announce', { uid: u.id, info: 'clear' }); return await say(env, chat, '📢 Announcement cleared.'); } const t = arg.replace(/[<>]/g, '').slice(0, 400); await metaSet(env, 'ann', JSON.stringify({ t, ts: Date.now() })); await ev(env, 'act:announce', { uid: u.id }); return await say(env, chat, '📢 Announcement set in the panel:\n' + esc(t)); }
      if (cmd === '/down') { const rows = await all(env, 'SELECT p.name,p.uid,u.name un,p.fail FROM proxies p JOIN users u ON u.id=p.uid WHERE p.fail>=2 ORDER BY p.seen LIMIT 20'); return await say(env, chat, rows.length ? '🔴 <b>Down proxies</b>\n\n' + rows.map((x) => `• ${esc(x.name)} — ${esc(x.un)} <code>${x.uid}</code> (fail ${x.fail})`).join('\n') + '\n\n/repair to re-check them all.' : '✅ No proxy is marked down.'); }
      if (cmd === '/users') { const q = arg.trim(); const rows = q ? await all(env, 'SELECT u.id,u.name,u.banned,(SELECT COUNT(*) FROM proxies WHERE uid=u.id) n FROM users u WHERE u.id=? OR u.name LIKE ? LIMIT 20', Number(q) || 0, '%' + q + '%') : await all(env, 'SELECT u.id,u.name,u.banned,(SELECT COUNT(*) FROM proxies WHERE uid=u.id) n FROM users u ORDER BY u.joined DESC LIMIT 20'); return await say(env, chat, rows.length ? '👥 <b>Users</b>\n\n' + rows.map((x) => `${x.banned ? '⛔' : '👤'} ${esc(x.name)} <code>${x.id}</code> · ${x.n} proxies`).join('\n') + '\n\n/user id for details.' : 'No users found.'); }
      if (cmd === '/top') { const rows = await all(env, 'SELECT u.id,u.name,SUM(s.bytes) b,SUM(s.req) r FROM usage s JOIN proxies p ON p.id=s.pid JOIN users u ON u.id=p.uid WHERE s.day>=? GROUP BY u.id ORDER BY b DESC LIMIT 10', ago(6)); return await say(env, chat, rows.length ? '🏆 <b>Top usage (7 days)</b>\n\n' + rows.map((x, i) => `${i + 1}. ${esc(x.name)} <code>${x.id}</code> · ${fmtB(x.b)} · ${Number(x.r).toLocaleString('en')} req`).join('\n') : 'No usage yet.'); }
      if (cmd === '/note' && id) { const note = arg.split(' ').slice(1).join(' ').slice(0, 500); await run(env, 'UPDATE users SET extra=? WHERE id=?', note || null, id); return await say(env, chat, note ? '📝 Note saved for ' + id + '.' : '📝 Note cleared for ' + id + '.'); }
      if (cmd === '/broadcast' && arg) { await metaSet(env, 'bc', JSON.stringify({ text: arg, cur: 0, sent: 0 })); return await say(env, chat, '📣 Queued (20 users every 5 min).'); }
      if (cmd === '/addadmin' && id) { await run(env, 'INSERT OR IGNORE INTO admins(id) VALUES(?)', id); return await say(env, chat, '✅ Admin added'); }
      if (cmd === '/rmadmin' && id) { await run(env, 'DELETE FROM admins WHERE id=?', id); return await say(env, chat, '✅ Admin removed'); }
      if (cmd === '/addchannel' && arg) {
        const [cid, link] = arg.split(/\s+/), e = await addChannel(env, cid, link);
        return await say(env, chat, e ? { badch: '⚠️ Use @channelname, or a numeric id like -1001234567890 followed by the invite link.', nochannel: '⚠️ Channel not found, or the bot is not an admin there. Make the bot an admin first, then run the command again.', nolink: '⚠️ Private channel: send the invite link after the id (https://t.me/+xxxx), or give the bot the “invite users” right.' }[e] : '✅ Forced join enabled');
      }
      if (cmd === '/rmchannel' && arg) { await run(env, 'DELETE FROM channels WHERE id=? COLLATE NOCASE', arg); await run(env, 'DELETE FROM meta WHERE k=?', 'cl' + arg); return await say(env, chat, '✅ Removed'); }
      if (cmd === '/lock') {
        if (arg === 'on' || arg === 'off') { await metaSet(env, 'fjoff', arg === 'off' ? '1' : '0'); await run(env, 'UPDATE users SET jchk=0'); }
        let rep = '';
        if (await lockOn(env)) { // self-test: can the bot really check every channel?
          const me = (await tg(env, 'getMe', {})).result || {}, chs = await chans(env);
          if (!chs.length) rep = '\n\n⚠️ No channels yet — add one with /addchannel.';
          for (const c of chs) { const x = await tg(env, 'getChatMember', { chat_id: c.id, user_id: me.id }); rep += `\n${x.ok && ['administrator', 'creator'].includes(x.result.status) ? '✅' : '❌'} ${esc(c.id)}${x.ok && ['administrator', 'creator'].includes(x.result.status) ? '' : ' — make the bot an admin here'}`; }
        }
        return await say(env, chat, ((await lockOn(env)) ? '🔒 Forced join is <b>ON</b>. Non-members are blocked until they join.\n/lock off to disable.' : '🔓 Forced join is <b>OFF</b> (channels are kept).\n/lock on to enable.') + rep);
      }
    }
  }
  if (!u.state && !t.startsWith('/') && ALIAS.test(t.toLowerCase()) && (await useShare(env, L, u, chat, t, undefined, true))) return;
  const hi = cmd === '/start' && r === 'user' && miss.verified ? tr(L, 'joinedOk') + '\n\n' : ''; // reached only when every channel check passed
  await say(env, chat, hi + tr(L, 'welcome', esc(from.first_name)), home(L, origin, r !== 'user'));
}

async function listView(env, L, u) {
  const ps = await myProxies(env, u.id);
  if (!ps.length) return { text: tr(L, 'noProx'), kb: back(L, [[{ text: tr(L, 'bNew'), callback_data: 'new' }]]) };
  const mm = await metaMany(env, ps.map((p) => 'off:' + p.id)), off = { has: (id) => !!mm['off:' + id] };
  return { text: tr(L, 'proxHdr', ps.length), kb: back(L, ps.map((p) => [{ text: `${off.has(p.id) ? '⏸' : p.fail >= 2 ? '🔴' : '🟢'} ${p.name}`, callback_data: 'px:' + p.id }])) };
}

async function onCallback(env, origin, q, u, L) {
  const [act, id] = q.data.split(':'), r = await role(env, u.id);
  let text = tr(L, 'welcome', esc(q.from.first_name)), kb = home(L, origin, r !== 'user'), toast;
  if (act === 'chk') await run(env, 'UPDATE users SET jchk=0 WHERE id=?', u.id);
  const miss = await missing(env, act === 'chk' ? { ...u, jchk: 0 } : u);
  if (miss.length) { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: act === 'chk' ? tr(L, 'notYet') : undefined, show_alert: act === 'chk' }); return await edit(env, q, joinMsg(L, miss), joinKb(L, miss)); }

  if (act === 'chk' && miss.verified) { toast = tr(L, 'joinedOk'); text = toast + '\n\n' + text; }
  const p = id ? await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', id, u.id) : null;
  if (act === 'cx') await run(env, 'UPDATE users SET state=NULL WHERE id=?', u.id);
  else if (act === 'new') { const v = await startNew(env, L, u); text = v.text; kb = v.kb; }
  else if (act === 'kit') { const k = await kitText(env, L, u.id); text = k || tr(L, 'noProx'); kb = k ? kitKb(L) : back(L); }
  else if (act === 'faq') { text = tr(L, 'faqT'); kb = faqKb(L); }
  else if (/^fq:\d+$/.test(q.data)) { const f = faqOf(L)[Number(q.data.slice(3))]; text = f ? `<b>${esc(f[0])}</b>\n\n${esc(f[1])}` : tr(L, 'faqT'); kb = back(L, [[{ text: tr(L, 'bFaq'), callback_data: 'faq' }]]); }
  else if (act === 'pgd') { text = ut(L, 'pgdText'); kb = back(L, [[{ text: ut(L, 'bPng'), callback_data: 'png' }, { text: tr(L, 'bPanel'), web_app: { url: `${origin}/app` } }]]); }
  else if (act === 'lcg') { text = ut(L, 'lcgText'); kb = back(L, [[{ text: tr(L, 'bNew'), callback_data: 'new' }, { text: tr(L, 'bPanel'), web_app: { url: `${origin}/app` } }]]); }
  else if (act === 'wn') { text = ut(L, 'wnText'); kb = back(L); }
  else if (act === 'lnk') { text = await linksText(env, L, u.id); kb = back(L); }
  else if (act === 'usg') { text = await usageText(env, L, u.id); kb = back(L); }
  else if (act === 'best') { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: '⏳' }); const v = await bestProxy(env, L, u.id); text = v.text; kb = v.kb; }
  else if (act === 'png') { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: '⏳' }); text = await pingText(env, L, u.id); kb = back(L, [[{ text: '🔄', callback_data: 'png' }]]); }
  else if (act === 'adm' && r !== 'user') { text = await admText(env, L); kb = admKb(L, origin, r === 'owner'); }
  else if (act === 'rep' && r === 'owner') { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: '⏳' }); text = repText(L, await repairAll(env, origin)); kb = back(L, [[{ text: ut(L, 'bRep'), callback_data: 'rep' }], [{ text: ut(L, 'bAdm'), callback_data: 'adm' }]]); }
  else if (act === 'bk' && r === 'owner') { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: '⏳' }); await sendBackup(env, q.message.chat.id, L); await ev(env, 'act:backup', { uid: u.id }); return; }
  else if (act === 'tip') { text = tr(L, 'tipText'); kb = back(L); }
  else if (act === 'use') { await run(env, "UPDATE users SET state='alias' WHERE id=?", u.id); text = tr(L, 'useAsk'); kb = cancelKb(L); }
  else if (act === 'profile') { text = tr(L, 'profile', u, (await myProxies(env, u.id)).length); kb = back(L); }
  else if (act === 'help') { text = tr(L, 'help'); kb = back(L); }
  else if (act === 'list') { const v = await listView(env, L, u); text = v.text; kb = v.kb; }
  else if (act === 'lang') { text = tr(L, 'langPick'); kb = { inline_keyboard: [Object.entries(LANGS).map(([k, n]) => ({ text: n, callback_data: 'sl:' + k })), [{ text: tr(L, 'bBack'), callback_data: 'home' }]] }; }
  else if (act === 'sl' && LANGS[id]) { await run(env, 'UPDATE users SET lang=? WHERE id=?', id, u.id); L = id; text = tr(L, 'welcome', esc(q.from.first_name)); kb = home(L, origin, r !== 'user'); }
  else if (act === 'sup') { await run(env, "UPDATE users SET state='ticket' WHERE id=?", u.id); text = tr(L, 'supAsk'); kb = back(L); }
  else if (act === 'tr' && r !== 'user') { await run(env, 'UPDATE users SET state=? WHERE id=?', 'reply:' + id, u.id); await tg(env, 'answerCallbackQuery', { callback_query_id: q.id }); return await say(env, q.message.chat.id, `✍️ Send your reply to ticket #${id}:`); }
  else if (act === 'tc' && r !== 'user') { await run(env, "UPDATE tickets SET status='closed' WHERE id=?", id); toast = 'Closed'; text = esc(q.message.text || '') + '\n\n✅ Closed'; kb = undefined; }
  else if (p && act === 'px') { text = await proxyText(env, L, p); kb = proxyKb(L, p, (await metaGet(env, 'ver:' + p.id)) === BUNDLE); }
  else if (p && act === 'sh') { text = await shareText(env, L, p); kb = shareKb(L, p, !!(await shareOf(env, p.id))); }
  else if (p && act === 'ss') { await run(env, 'UPDATE users SET state=? WHERE id=?', 'shs:' + p.id, u.id); text = tr(L, 'shAsk'); kb = cancelKb(L); }
  else if (p && act === 'sx') { await run(env, 'DELETE FROM shares WHERE pid=?', p.id); toast = tr(L, 'shGone'); text = await shareText(env, L, p); kb = shareKb(L, p, false); }
  else if (p && act === 'dl') { text = tr(L, 'rmAsk', p.name); kb = { inline_keyboard: [[{ text: tr(L, 'bYes'), callback_data: 'dy:' + p.id }, { text: tr(L, 'bNo'), callback_data: 'px:' + p.id }]] }; }
  else if (p && act === 'dy') { await env.DB.batch([bind(env, 'DELETE FROM proxies WHERE id=?', [p.id]), bind(env, 'DELETE FROM usage WHERE pid=?', [p.id]), bind(env, 'DELETE FROM shares WHERE pid=?', [p.id]), bind(env, 'DELETE FROM meta WHERE k IN (?,?,?,?,?,?,?,?,?)', ['off:' + p.id, 'pl:' + p.id, 'ver:' + p.id, 'geo:' + p.id, 'ps:' + p.id, 'lx:' + p.id, 'ol:' + p.id, 'rn:' + p.id, 'dm:' + p.id])]); const v = await listView(env, L, u); text = tr(L, 'rmDone') + '\n\n' + v.text; kb = v.kb; }
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: toast });
  await edit(env, q, text, kb);
}

/* ================= admin data ================= */
async function stats(env) {
  const d = day(), t0 = new Date(d).getTime();
  const [a, b, c, e, f] = await Promise.all([
    one(env, 'SELECT COUNT(*) n, SUM(joined>=?) t, SUM(banned) bn FROM users', t0),
    one(env, 'SELECT COUNT(*) n, SUM(fail>=2) d FROM proxies'),
    one(env, 'SELECT COALESCE(SUM(req),0) r, COALESCE(SUM(bytes),0) b FROM usage WHERE day=?', d),
    one(env, "SELECT COUNT(*) n FROM tickets WHERE status='open'"),
    one(env, 'SELECT COUNT(*) n FROM users WHERE last>=?', Date.now() - 864e5),
  ]);
  return { users: a.n, newToday: a.t || 0, banned: a.bn || 0, active24: f.n, proxies: b.n, down: b.d || 0, req: c.r, bytes: c.b, tickets: e.n };
}
async function userCard(env, id) {
  const u = await one(env, 'SELECT * FROM users WHERE id=?', id);
  if (!u) return '⚠️ User not found';
  const ps = await myProxies(env, id);
  const us = await one(env, 'SELECT COALESCE(SUM(bytes),0) b, COALESCE(SUM(req),0) r FROM usage WHERE pid IN (SELECT id FROM proxies WHERE uid=?) AND day>=?', id, ago(29));
  return `👤 <b>${esc(u.name)}</b> <code>${u.id}</code>\nJoined: ${fmtDate(u.joined)}${u.banned ? ' · ⛔' : ''}\nProxies: ${ps.length}\n30d usage: ${fmtB(us.b)} · ${us.r.toLocaleString('en')} requests\n` + ps.map((p) => `• ${esc(p.name)} ${p.fail >= 2 ? '🔴' : '🟢'}`).join('\n');
}
async function addUser(env, id) {
  await run(env, "INSERT OR IGNORE INTO users(id,name,joined) VALUES(?,'User',?)", id, Date.now());
}

/* ================= Cloudflare (token used transiently, never persisted) ================= */
async function cf(token, method, path, body, form) {
  const r = await fetch('https://api.cloudflare.com/client/v4' + path, { method, headers: { Authorization: 'Bearer ' + token, ...(body && !form ? { 'content-type': 'application/json' } : {}) }, body: form || (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({}));
  if (!j.success) { const e = new Error(j.errors?.[0]?.message || 'cf'); e.code = j.errors?.[0]?.code; throw e; }
  return j.result;
}
// Fixed locations (Cloudflare "placement hints"): the worker runs in the chosen region instead of next to each visitor.
// smart = Cloudflare Smart Placement: the worker runs where the round-trip to Telegram is shortest (best default for mobile networks)
// Region hints are {provider}:{region}. The hint says where the worker code runs relative to its backend (Telegram), Cloudflare may still adjust it.
const LOCS = {
  smart: { mode: 'smart' },
  nl: { region: 'gcp:europe-west4' }, eu: { region: 'aws:eu-central-1' }, gb: { region: 'aws:eu-west-2' }, fr: { region: 'aws:eu-west-3' }, se: { region: 'aws:eu-north-1' },
  ae: { region: 'aws:me-central-1' }, bh: { region: 'aws:me-south-1' }, in: { region: 'aws:ap-south-1' },
  asia: { region: 'aws:ap-southeast-1' }, jp: { region: 'aws:ap-northeast-1' }, us: { region: 'aws:us-east-1' },
  // 7.11: more places. A region the account/provider does not accept is skipped by the deploy fallback below (the proxy is then simply deployed without a hint).
  nl2: { region: 'azure:westeurope' }, de2: { region: 'gcp:europe-west3' }, it: { region: 'aws:eu-south-1' }, ch: { region: 'aws:eu-central-2' }, es: { region: 'aws:eu-south-2' },
  pl: { region: 'gcp:europe-central2' }, fi: { region: 'gcp:europe-north1' }, qa: { region: 'gcp:me-central1' }, sa: { region: 'gcp:me-central2' },
  hk: { region: 'aws:ap-east-1' }, kr: { region: 'aws:ap-northeast-2' }, usw: { region: 'aws:us-west-2' },
  // 7.18: 20 more (43 fixed + Smart). Same fallback: a hint the account does not accept is skipped, never a failed deploy.
  be: { region: 'gcp:europe-west1' }, ie: { region: 'aws:eu-west-1' }, no: { region: 'azure:norwayeast' }, gb2: { region: 'gcp:europe-west2' },
  de3: { region: 'gcp:europe-west10' }, ch2: { region: 'gcp:europe-west6' },
  il: { region: 'gcp:me-west1' }, qa2: { region: 'azure:qatarcentral' }, ae2: { region: 'azure:uaenorth' },
  id: { region: 'aws:ap-southeast-3' }, th: { region: 'aws:ap-southeast-7' }, my: { region: 'aws:ap-southeast-5' },
  tw: { region: 'aws:ap-east-2' }, in2: { region: 'gcp:asia-south1' },
  ca: { region: 'aws:ca-central-1' }, br: { region: 'aws:sa-east-1' }, mx: { region: 'aws:mx-central-1' }, use2: { region: 'aws:us-east-2' },
  au: { region: 'aws:ap-southeast-2' }, nz: { region: 'aws:ap-southeast-6' },
};
// Country restriction chosen in the panel (GEO env of the proxy). Only sent when the owner used the toggle, so values set by hand in the Cloudflare dashboard are left alone otherwise.
const geoVars = async (env, pid) => { const v = await metaGet(env, 'geo:' + pid); return v == null ? {} : { GEO: v }; };
async function deploy(token, acc, id, vars, o = {}) {
  // keep:true  → settings the owner added in the Cloudflare dashboard (GEO, MAX_LANES, …) survive an update; only our own variables are overwritten
  // loc        → optional fixed region. If Cloudflare refuses an option we retry without it, so a deploy never fails because of a nice-to-have.
  const place = LOCS[o.loc] ? { placement: LOCS[o.loc] } : {}, keep = o.keep ? { keep_bindings: ['plain_text', 'secret_text'] } : {};
  const tries = [{ ...keep, ...place }, ...(place.placement ? [{ ...keep }] : []), ...(o.keep ? [{}] : [])].filter((x, i, a) => a.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === i);
  let placed = false;
  for (const [i, extra] of tries.entries()) {
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify({ main_module: 'worker.js', compatibility_date: '2025-01-01', bindings: Object.entries(vars).map(([name, text]) => ({ type: 'plain_text', name, text })), ...extra })], { type: 'application/json' }));
    form.append('worker.js', new Blob([WRAP], { type: 'application/javascript+module' }), 'worker.js');
    form.append('core.js', new Blob([PROXY_CODE], { type: 'application/javascript+module' }), 'core.js');
    try { await cf(token, 'PUT', `/accounts/${acc}/workers/scripts/${id}`, null, form); placed = !!extra.placement; break; } catch (e) { if (i === tries.length - 1 || e.code === 10000) throw e; }
  }
  await cf(token, 'POST', `/accounts/${acc}/workers/scripts/${id}/subdomain`, { enabled: true, previews_enabled: false });
  return { placed };
}
const locMap = async (env) => Object.fromEntries((await all(env, "SELECT k,v FROM meta WHERE k LIKE 'pl:%'")).map((r) => [r.k.slice(3), r.v]));
// after a redeploy: a paused proxy stays paused, a location choice is remembered
async function afterDeploy(env, token, acc, p, loc, placed) {
  await metaSet(env, 'ver:' + p.id, BUNDLE);
  if (await metaGet(env, 'off:' + p.id)) await cf(token, 'POST', `/accounts/${acc}/workers/scripts/${p.id}/subdomain`, { enabled: false, previews_enabled: false });
  if (loc === 'auto' || !LOCS[loc]) await run(env, 'DELETE FROM meta WHERE k=?', 'pl:' + p.id); else if (placed) await metaSet(env, 'pl:' + p.id, loc);
}
const cred = (b) => {
  const acc = String(b.account || '').trim(), token = String(b.token || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(acc) || token.length < 20) throw new Error('creds');
  return { acc, token };
};

/* ================= Mini-app API ================= */
async function authInit(env, init) {
  const p = new URLSearchParams(init || ''), h = p.get('hash');
  if (!h) return null;
  p.delete('hash');
  const s = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const hm = async (k, d) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', typeof k === 'string' ? new TextEncoder().encode(k) : k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), new TextEncoder().encode(d)));
  const d = [...(await hm(await hm('WebAppData', env.BOT_TOKEN), s))].map((x) => x.toString(16).padStart(2, '0')).join('');
  if (!eq(d, h) || Date.now() / 1000 - Number(p.get('auth_date')) > 86400) return null;
  return JSON.parse(p.get('user'));
}

const ID_ROUTES = new Set(['kit', 'rename', 'delete', 'update', 'rotate', 'domain', 'power', 'pset', 'pmeta', 'uptime', 'share_set', 'share_del']);
async function api(req, env, route, origin) {
  const from = await authInit(env, req.headers.get('x-init'));
  if (!from) return J({ ok: false, error: 'auth' }, 401);
  const u = await getUser(env, from);
  if (u.banned) return J({ ok: false, error: 'banned' }, 403);
  const r = await role(env, u.id), isA = r !== 'user';
  const b = await req.json().catch(() => ({}));
  if (ID_ROUTES.has(route)) b.id = b.id == null ? '' : String(b.id).slice(0, 64); // proxy ids are strings: a missing or odd id is simply "not found" instead of a database error
  const ok = (o = {}) => J({ ok: true, ...o });
  const bad = (e, s = 400) => J({ ok: false, error: e }, s);
  // The forced-join prompt lives in the bot chat, not in the panel: the panel only says "check your chat with the bot".
  const joinErr = async (miss) => { await joinPing(env, origin, u, miss); return J({ ok: false, error: 'join', broken: miss.some((c) => c.broken) }, 403); };
  // Forced join is enforced on every API route except identity/settings/recheck, so the panel cannot bypass it.
  if (!isA && !['me', 'settings', 'chk'].includes(route)) { const miss = await missing(env, u); if (miss.length) return await joinErr(miss); }
  if (!isA && ['create', 'update'].includes(route) && (await metaGet(env, 'maint'))) return bad('maint', 503); // maintenance mode: no new deployments by users
  const A = (o) => { if (!isA) throw Object.assign(new Error('forbidden'), { st: 403 }); return o; };
  const O = () => { if (r !== 'owner') throw Object.assign(new Error('forbidden'), { st: 403 }); };
  try {
    switch (route) {
      case 'me': { const miss = await missing(env, u); if (miss.length) await joinPing(env, origin, u, miss); const nm = Object.fromEntries((await all(env, "SELECT k,v FROM meta WHERE k IN ('ann','maint')")).map((x) => [x.k, x.v])); let ann = ''; try { ann = JSON.parse(nm.ann || 'null')?.t || ''; } catch {} return ok({ ann, maint: nm.maint ? (nm.maint === '1' ? '' : nm.maint) : null, user: { id: u.id, name: u.name, joined: u.joined, notify: !!u.notify, lang: LANGS[u.lang] ? u.lang : 'en', role: r }, join: miss.length > 0, broken: miss.some((c) => c.broken) }); }
      case 'chk': { await run(env, 'UPDATE users SET jchk=0 WHERE id=?', u.id); const miss = await missing(env, { ...u, jchk: 0 }); if (miss.length) await joinPing(env, origin, u, miss); return ok({ join: miss.length > 0, broken: miss.some((c) => c.broken), joined: !miss.length && !!miss.verified }); }
      case 'proxies': {
        const ps = await myProxies(env, u.id), mm = await metaOfProxies(env, ps.map((p) => p.id)), shm = Object.fromEntries((await all(env, 'SELECT pid, alias, hash<>\'\' pw, uses FROM shares WHERE uid=?', u.id)).map((r) => [r.pid, { alias: r.alias, pw: !!r.pw, uses: r.uses }]));
        const us = await all(env, 'SELECT pid, day, req, bytes FROM usage WHERE day>=? AND pid IN (SELECT id FROM proxies WHERE uid=?)', ago(6), u.id);
        return ok({ bundle: BUNDLE, proxies: ps.map((p) => { const x = us.filter((s) => s.pid === p.id); const t = x.find((s) => s.day === day()); return { ...p, off: !!mm['off:' + p.id], ver: mm['ver:' + p.id] || 'v4', geo: mm['geo:' + p.id] ?? null, share: shm[p.id] || null, loc: mm['pl:' + p.id] || 'auto', ...pmOf(mm['pm:' + p.id]), set: psOf(mm['ps:' + p.id]), ol: olOf(mm['ol:' + p.id]), today: { req: t?.req || 0, bytes: t?.bytes || 0 }, week: x.reduce((a, s) => a + s.bytes, 0), spark: Array.from({ length: 7 }, (_, i) => x.find((s) => s.day === ago(6 - i))?.bytes || 0) }; }) });
      }
      case 'settings': if (b.notify !== undefined) await run(env, 'UPDATE users SET notify=? WHERE id=?', b.notify ? 1 : 0, u.id); if (LANGS[b.lang]) await run(env, 'UPDATE users SET lang=? WHERE id=?', b.lang, u.id); return ok();
      case 'create': {
        const names = cleanNames(Array.isArray(b.members) ? b.members : []);
        if (!names.length) return bad('names');
        if (await guard(env, u.id)) return bad('wait', 429);
        const made = await createProxies(env, origin, u, names, String(b.account || '').trim(), fixTok(b.token), String(b.loc || 'auto'));
        await ev(env, 'act:create', { uid: u.id, info: { n: made.length } });
        return ok({ made }); // token goes out of scope here — nothing persisted
      }
      case 'share_set': { const pw = String(b.password || ''), e = await setShare(env, u.id, String(b.id), b.alias, pw); if (!e) await ev(env, 'act:share', { uid: u.id, pid: String(b.id), info: { pw: !!pw } }); return e ? bad(e) : ok({ alias: String(b.alias).trim().toLowerCase(), pw: !!pw }); }
      case 'kit': { const k = await kitText(env, LANGS[u.lang] ? u.lang : 'en', u.id); if (!k) return bad('notfound'); await say(env, u.id, k, kitKb(LANGS[u.lang] ? u.lang : 'en')); return ok(); }
      case 'share_del': await run(env, 'DELETE FROM shares WHERE pid=? AND uid=?', String(b.id), u.id); await ev(env, 'act:unshare', { uid: u.id, pid: String(b.id) }); return ok();
      case 'rename': { const nm = cleanNames([b.name])[0]; if (!nm) return bad('names'); await run(env, 'UPDATE proxies SET name=? WHERE id=? AND uid=?', nm, b.id, u.id); await ev(env, 'act:rename', { uid: u.id, pid: b.id }); return ok(); }
      case 'delete': {
        const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        if (b.token) { const token = fixTok(b.token); if (token.length < 20) return bad('creds'); const acc = await resolveAccount(token, String(b.account || '').trim()); await cf(token, 'DELETE', `/accounts/${acc}/workers/scripts/${p.id}?force=true`).catch((e) => { if (e.code !== 10007) throw e; }); } // 10007 = already gone
        await env.DB.batch([bind(env, 'DELETE FROM proxies WHERE id=?', [p.id]), bind(env, 'DELETE FROM usage WHERE pid=?', [p.id]), bind(env, 'DELETE FROM shares WHERE pid=?', [p.id]), bind(env, 'DELETE FROM meta WHERE k IN (?,?,?,?,?,?,?,?,?,?,?)', ['off:' + p.id, 'pl:' + p.id, 'ver:' + p.id, 'geo:' + p.id, 'pm:' + p.id, 'ff:' + p.id, 'ps:' + p.id, 'lx:' + p.id, 'ol:' + p.id, 'rn:' + p.id, 'dm:' + p.id]), bind(env, 'DELETE FROM events WHERE pid=?', [p.id])]);
        await ev(env, 'act:delete', { uid: u.id, info: { name: p.name } });
        return ok();
      }
      case 'update': { // redeploy newest core; needs a one-time token
        const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const token = fixTok(b.token); if (token.length < 20) return bad('creds'); const acc = await resolveAccount(token, String(b.account || '').trim());
        let psec = new URL(p.enter).searchParams.get('secret');
        let link = p.enter;
        if (!/^[0-9a-f]{32}$/.test(psec || '')) { psec = hx(16); link = `https://t.me/webproxy?server=${new URL(p.url).host}&secret=${psec}`; await run(env, 'UPDATE proxies SET enter=? WHERE id=?', link, p.id); }
        const loc = b.loc === undefined ? (await metaGet(env, 'pl:' + p.id)) || 'auto' : String(b.loc);
        if (b.geo === 'IR' || b.geo === '') await metaSet(env, 'geo:' + p.id, b.geo);
        const d = await deploy(token, acc, p.id, { MTSECRET: psec, PID: p.id, SECRET: p.secret, REPORT: origin + '/r', ...(await geoVars(env, p.id)) }, { keep: true, loc });
        await afterDeploy(env, token, acc, p, loc, d.placed); // same link, same custom settings, still paused if it was paused
        await ev(env, 'act:update', { uid: u.id, pid: p.id, info: { loc } });
        return ok({ enter: link, placed: d.placed });
      }
      case 'rotate': { // brand-new secret → the old link stops working everywhere
        const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const token = fixTok(b.token); if (token.length < 20) return bad('creds'); const acc = await resolveAccount(token, String(b.account || '').trim());
        const psec = hx(16), link = `https://t.me/webproxy?server=${new URL(p.url).host}&secret=${psec}`;
        const loc = (await metaGet(env, 'pl:' + p.id)) || 'auto';
        const d = await deploy(token, acc, p.id, { MTSECRET: psec, PID: p.id, SECRET: p.secret, REPORT: origin + '/r', ...(await geoVars(env, p.id)) }, { keep: true, loc });
        await run(env, 'UPDATE proxies SET enter=?, fail=0 WHERE id=?', link, p.id);
        await afterDeploy(env, token, acc, p, loc, d.placed);
        await ev(env, 'sec:rotate', { uid: u.id, pid: p.id });
        return ok({ enter: link });
      }
      case 'domain': { // attach the user's own domain automatically: token + hostname in, custom domain + new link out
        const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const host = String(b.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
        if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host) || host.endsWith('.workers.dev')) return bad('domain');
        const token = fixTok(b.token); if (token.length < 20) return bad('creds');
        const acc = await resolveAccount(token, String(b.account || '').trim());
        let zone = null, parts = host.split('.');
        for (let i = 0; i < parts.length - 1 && !zone; i++) {
          const name = parts.slice(i).join('.');
          const zs = await cf(token, 'GET', `/zones?name=${encodeURIComponent(name)}&account.id=${acc}`).catch(() => []);
          if (Array.isArray(zs) && zs.length) zone = zs[0];
        }
        if (!zone) return bad('nozone');
        await cf(token, 'PUT', `/accounts/${acc}/workers/domains`, { hostname: host, service: p.id, zone_id: zone.id, environment: 'production' });
        const psec = new URL(p.enter).searchParams.get('secret');
        if (!/^[0-9a-f]{32}$/.test(psec || '')) return bad('secret');
        const link = `https://t.me/webproxy?server=${host}&secret=${psec}`;
        await run(env, 'UPDATE proxies SET url=?, enter=?, fail=0 WHERE id=?', 'https://' + host, link, p.id);
        await metaSet(env, 'dm:' + p.id, host);
        await ev(env, 'act:domain', { uid: u.id, pid: p.id, info: { host } });
        return ok({ enter: link, domain: host });
      }
      case 'power': { // pause / resume = switch the worker's workers.dev address off / on (reversible, nothing is deleted)
        const p = await one(env, 'SELECT * FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const token = fixTok(b.token); if (token.length < 20) return bad('creds'); const acc = await resolveAccount(token, String(b.account || '').trim());
        const on = !!b.on;
        await cf(token, 'POST', `/accounts/${acc}/workers/scripts/${p.id}/subdomain`, { enabled: on, previews_enabled: false });
        if (on) { await run(env, 'DELETE FROM meta WHERE k=?', 'off:' + p.id); await run(env, 'UPDATE proxies SET fail=0 WHERE id=?', p.id); } else await metaSet(env, 'off:' + p.id, '1');
        await ev(env, 'act:power', { uid: u.id, pid: p.id, info: { on } });
        return ok({ off: !on });
      }
      /* ----- organisation, history, tools ----- */
      case 'pset': { // custom limits for one proxy: devices, daily MB cap, expiry date, note
        const p = await one(env, 'SELECT id FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const o = psClean(b, psOf(await metaGet(env, 'ps:' + p.id))); await psSave(env, p.id, o); await run(env, 'DELETE FROM meta WHERE k=?', 'lx:' + p.id);
        await ev(env, 'act:pset', { uid: u.id, pid: p.id, info: { dv: o.dv, cap: o.cap, exp: !!o.exp } });
        return ok({ set: o });
      }
      case 'ubot_info': { const x = await ubOf(env, u.id); return ok({ on: !!(x && x.r), name: x && x.r ? x.r.n : '', since: x && x.r ? x.r.c : 0, sessions: x && x.r ? Object.values(x.r.ss).filter((t) => t > Date.now()).length : 0 }); }
      case 'ubot_add': { if (await guard(env, u.id)) return bad('slow', 429); const e = await ubAdd(env, origin, u.id, b.token, b.password); if (e) return bad('ub_' + e); await ev(env, 'act:ubot', { uid: u.id, info: 'add' }); return ok(); }
      case 'ubot_del': { await ubRemove(env, u.id); await ev(env, 'act:ubot', { uid: u.id, info: 'del' }); return ok(); }
      case 'ubot_kick': { const x = await ubOf(env, u.id); if (!x || !x.r) return bad('notfound', 404); x.r.ss = {}; if (b.password !== undefined) { const pw = String(b.password); if (pw.length < 8 || pw.length > 64) return bad('ub_pw'); x.r.s = hx(16); x.r.h = await pbk(pw, x.r.s); x.r.f = 0; x.r.l = 0; } await ubPut(env, x.id, x.r); return ok(); }
      case 'pmeta': { // favourite flag and a short category label for one of your proxies
        const p = await one(env, 'SELECT id FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        let cur = {}; try { cur = JSON.parse((await metaGet(env, 'pm:' + p.id)) || '{}'); } catch {}
        if (b.fav !== undefined) { if (b.fav) cur.f = 1; else delete cur.f; }
        if (b.tag !== undefined) { const tg = String(b.tag).replace(/[<>|]/g, '').trim().slice(0, 16); if (tg) cur.t = tg; else delete cur.t; }
        if (cur.f || cur.t) await metaSet(env, 'pm:' + p.id, JSON.stringify(cur)); else await run(env, 'DELETE FROM meta WHERE k=?', 'pm:' + p.id);
        return ok(pmOf(JSON.stringify(cur)));
      }
      case 'prefs': {
        if (b.set && typeof b.set === 'object') { const offs = PREF_KEYS.filter((k) => b.set[k] === false); if (offs.length) await metaSet(env, 'np:' + u.id, JSON.stringify(offs)); else await run(env, 'DELETE FROM meta WHERE k=?', 'np:' + u.id); }
        return ok({ prefs: await prefsOf(env, u.id), notify: !!u.notify });
      }
      case 'events': {
        const k = ['sec', 'act'].includes(b.k) ? b.k : null, net = b.k === 'net', before = Number(b.before) || 0, lim = 40;
        const w = before ? ' AND id<?' : '', a = before ? [before] : [];
        const rows = net ? await all(env, "SELECT id,ts,pid,kind,info FROM events WHERE uid=? AND kind IN ('down','up','quota','err')" + w + ' ORDER BY id DESC LIMIT ' + lim, u.id, ...a)
          : k ? await all(env, 'SELECT id,ts,pid,kind,info FROM events WHERE uid=? AND kind LIKE ?' + w + ' ORDER BY id DESC LIMIT ' + lim, u.id, k + ':%', ...a)
          : await all(env, "SELECT id,ts,pid,kind,info FROM events WHERE uid=? AND kind<>'err'" + w + ' ORDER BY id DESC LIMIT ' + lim, u.id, ...a);
        return ok({ events: rows, more: rows.length === lim });
      }
      case 'bulk_del': { // remove several proxies at once (at most 10 per call: every one costs D1 queries and, with a token, a Cloudflare call)
        const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))].slice(0, 10);
        if (!ids.length) return bad('notfound', 404);
        const ps = await all(env, `SELECT id,name FROM proxies WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`, u.id, ...ids);
        if (!ps.length) return bad('notfound', 404);
        let acc = null, token = '';
        if (b.token) { token = fixTok(b.token); if (token.length < 20) return bad('creds'); acc = await resolveAccount(token, String(b.account || '').trim()); }
        const done = [], failed = [];
        for (const p of ps) {
          try {
            if (token) await cf(token, 'DELETE', `/accounts/${acc}/workers/scripts/${p.id}?force=true`).catch((e) => { if (e.code !== 10007) throw e; });
            await env.DB.batch([bind(env, 'DELETE FROM proxies WHERE id=?', [p.id]), bind(env, 'DELETE FROM usage WHERE pid=?', [p.id]), bind(env, 'DELETE FROM shares WHERE pid=?', [p.id]), bind(env, 'DELETE FROM meta WHERE k IN (?,?,?,?,?,?,?,?,?,?,?)', ['off:' + p.id, 'pl:' + p.id, 'ver:' + p.id, 'geo:' + p.id, 'pm:' + p.id, 'ff:' + p.id, 'ps:' + p.id, 'lx:' + p.id, 'ol:' + p.id, 'rn:' + p.id, 'dm:' + p.id]), bind(env, 'DELETE FROM events WHERE pid=?', [p.id])]);
            done.push(p.id);
          } catch (e) { failed.push(p.id); }
        }
        await ev(env, 'act:delete', { uid: u.id, info: { n: done.length, bulk: true } });
        return ok({ done, failed });
      }
      case 'uptime': { // real numbers from the outage log: nothing is estimated beyond the check interval
        const p = await one(env, 'SELECT id,created,fail,seen FROM proxies WHERE id=? AND uid=?', b.id, u.id);
        if (!p) return bad('notfound', 404);
        const now = Date.now(), rows = await all(env, "SELECT ts,kind,info FROM events WHERE pid=? AND kind IN ('down','up') AND ts>=? ORDER BY id", p.id, now - 46 * 864e5);
        const out = outagesOf(rows, p.fail >= 2), total = (await one(env, 'SELECT COUNT(*) n FROM proxies')).n || 1;
        const pct = (w) => { const from = Math.max(now - w * 864e5, p.created), span = now - from; if (span < 36e5) return null; let d = 0; for (const o of out) { const a = Math.max(o.s, from), z = Math.min(o.e ?? now, now); if (z > a) d += z - a; } return Math.max(0, Math.round((1 - d / span) * 1000) / 10); };
        const t0 = Math.floor(now / 864e5) * 864e5, days = Array.from({ length: 14 }, (_, i) => { const a = t0 - (13 - i) * 864e5, z = a + 864e5; let d = 0; for (const o of out) { const x = Math.max(o.s, a), y = Math.min(o.e ?? now, z); if (y > x) d += y - x; } return { d: a, min: Math.round(d / 6e4), live: a + 864e5 > p.created }; });
        return ok({ up7: pct(7), up30: pct(30), outages: out.slice(-10).reverse(), days, cycle: Math.ceil(total / 8) * 5, down: p.fail >= 2, seen: p.seen, since: p.created });
      }
      case 'token_check': { // reads what the token can do, changes nothing, stores nothing
        if (await guard(env, u.id)) return bad('wait', 429);
        const token = fixTok(b.token); if (token.length < 20) return bad('creds');
        const checks = [], T = async (k, f) => { try { const info = await f(); checks.push({ k, ok: true, info: info ?? null }); return true; } catch (e) { checks.push({ k, ok: false, code: e.code || 0 }); return e; } };
        let acc = null;
        const r1 = await T('accounts', async () => { const l = await cf(token, 'GET', '/accounts'); if (!Array.isArray(l) || !l.length) throw new Error('none'); acc = /^[a-f0-9]{32}$/i.test(String(b.account || '')) ? String(b.account).toLowerCase() : l.length === 1 ? l[0].id : null; return l.length; });
        if (r1 !== true) { await ev(env, 'sec:tokbad', { uid: u.id, info: 'token_check' }); return ok({ checks, account: false }); }
        await T('active', async () => { let v; try { v = await cf(token, 'GET', '/user/tokens/verify'); } catch (e) { if (!acc) throw e; v = await cf(token, 'GET', `/accounts/${acc}/tokens/verify`); } if (v.status !== 'active') throw new Error('inactive'); return v.expires_on ? Math.max(0, Math.round((new Date(v.expires_on) - Date.now()) / 864e5)) : null; });
        if (!acc) return ok({ checks, account: false, pick: true });
        await T('read', () => cf(token, 'GET', `/accounts/${acc}/workers/scripts`).then(() => null));
        await T('write', async () => { try { await cf(token, 'DELETE', `/accounts/${acc}/workers/scripts/bzgz-permission-probe?force=true`); } catch (e) { if (e.code !== 10007) throw e; } }); // deleting a script that does not exist: "not found" proves write access, nothing is changed
        await T('subdomain', async () => { try { return !!(await cf(token, 'GET', `/accounts/${acc}/workers/subdomain`)).subdomain; } catch (e) { if (e.code === 10007) return false; throw e; } });
        return ok({ checks, account: true });
      }
      case 'security': {
        const ps = await myProxies(env, u.id), mm = await metaOfProxies(env, ps.map((p) => p.id));
        const sh = await all(env, "SELECT hash<>'' pw FROM shares WHERE uid=?", u.id);
        const d7 = Date.now() - 7 * 864e5;
        const ev7 = await all(env, "SELECT kind, COUNT(*) n FROM events WHERE uid=? AND kind LIKE 'sec:%' AND ts>=? GROUP BY kind", u.id, d7);
        return ok({ total: ps.length, outdated: ps.filter((p) => (mm['ver:' + p.id] || 'v4') !== BUNDLE).length, shares: sh.length, sharesNoPw: sh.filter((x) => !x.pw).length, geoOn: ps.filter((p) => mm['geo:' + p.id]).length, forcedJoin: await lockOn(env), ev7: Object.fromEntries(ev7.map((r) => [r.kind, r.n])), recent: await all(env, "SELECT ts,pid,kind,info FROM events WHERE uid=? AND kind LIKE 'sec:%' ORDER BY id DESC LIMIT 10", u.id), prefs: await prefsOf(env, u.id) });
      }
      case 'backup': {
        const ps = await myProxies(env, u.id), mm = await metaOfProxies(env, ps.map((p) => p.id));
        await ev(env, 'act:backup', { uid: u.id, info: { links: !!b.links, n: ps.length } });
        return ok({ data: { app: 'bzgz-proxy', v: 1, ts: Date.now(), links: !!b.links, prefs: await prefsOf(env, u.id), proxies: ps.map((p) => ({ id: p.id, name: p.name, created: p.created, loc: mm['pl:' + p.id] || 'auto', geo: mm['geo:' + p.id] ?? null, ...pmOf(mm['pm:' + p.id]), ...(b.links ? { url: p.url, enter: p.enter, secret: p.secret } : {}) })) } });
      }
      case 'restore': { // names, favourites, categories, notification switches; with a "links" file also re-attaches proxies whose record was lost (they still exist on Cloudflare)
        if (await guard(env, u.id)) return bad('wait', 429);
        const d = b.data;
        if (!d || d.app !== 'bzgz-proxy' || !Array.isArray(d.proxies) || d.proxies.length > 100) return bad('badfile');
        const ids = d.proxies.map((x) => String(x && x.id)).filter((x) => /^(?:tgp|bzgz)-[a-z0-9]{6}$/.test(x));
        const have = ids.length ? await all(env, `SELECT id,uid FROM proxies WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
        const owner = Object.fromEntries(have.map((r) => [r.id, r.uid]));
        let count = (await one(env, 'SELECT COUNT(*) n FROM proxies WHERE uid=?', u.id)).n || 0, add = 0, upd = 0, skip = d.proxies.length - ids.length;
        const st = [];
        for (const x of d.proxies) {
          const id = String(x && x.id);
          if (!/^(?:tgp|bzgz)-[a-z0-9]{6}$/.test(id)) continue;
          const nm = cleanNames([x.name])[0], pm = {}, tg = String(x.tag || '').replace(/[<>|]/g, '').trim().slice(0, 16);
          if (x.fav) pm.f = 1; if (tg) pm.t = tg;
          let fresh = false;
          if (owner[id] === u.id) { if (nm) st.push(bind(env, 'UPDATE proxies SET name=? WHERE id=? AND uid=?', [nm, id, u.id])); upd++; }
          else if (owner[id] !== undefined) { skip++; continue; } // someone else's proxy
          else {
            const url = String(x.url || ''), enter = String(x.enter || ''), secret = String(x.secret || ''), m = url.match(/^https:\/\/((?:tgp|bzgz)-[a-z0-9]{6}\.[a-z0-9-]+\.workers\.dev)$/), e2 = enter.match(/^https:\/\/t\.me\/webproxy\?server=([^&]+)&secret=([0-9a-f]{32})$/);
            if (!m || m[1].split('.')[0] !== id || !e2 || e2[1] !== m[1] || !/^[A-Za-z0-9]{24}$/.test(secret) || count >= 30) { skip++; continue; }
            st.push(bind(env, 'INSERT INTO proxies(id,uid,name,url,enter,secret,created) VALUES(?,?,?,?,?,?,?)', [id, u.id, nm || id, url, enter, secret, Number(x.created) || Date.now()]), bind(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO NOTHING', ['ver:' + id, 'v4']));
            if (LOCS[x.loc]) st.push(bind(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', ['pl:' + id, x.loc]));
            if (x.geo === 'IR') st.push(bind(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', ['geo:' + id, 'IR']));
            count++; add++; fresh = true;
          }
          if (pm.f || pm.t) st.push(bind(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', ['pm:' + id, JSON.stringify(pm)]));
          else if (!fresh) st.push(bind(env, 'DELETE FROM meta WHERE k=?', ['pm:' + id]));
        }
        if (d.prefs && typeof d.prefs === 'object') { const offs = PREF_KEYS.filter((k) => d.prefs[k] === false); st.push(offs.length ? bind(env, 'INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', ['np:' + u.id, JSON.stringify(offs)]) : bind(env, 'DELETE FROM meta WHERE k=?', ['np:' + u.id])); }
        for (let i = 0; i < st.length; i += 40) await env.DB.batch(st.slice(i, i + 40));
        await ev(env, 'act:restore', { uid: u.id, info: { add, upd, skip } });
        return ok({ added: add, updated: upd, skipped: skip });
      }
      /* ----- support ----- */
      case 'tickets': return ok({ tickets: await all(env, 'SELECT id,subject,status,upd FROM tickets WHERE uid=? ORDER BY upd DESC LIMIT 30', u.id) });
      case 'ticket': {
        const t = await one(env, isA && b.admin ? 'SELECT * FROM tickets WHERE id=?' : 'SELECT * FROM tickets WHERE id=? AND uid=?', ...(isA && b.admin ? [Number(b.id) || 0] : [Number(b.id) || 0, u.id]));
        if (!t) return bad('notfound', 404);
        return ok({ ticket: t, msgs: await all(env, 'SELECT admin,text,ts FROM msgs WHERE tid=? ORDER BY id', t.id) });
      }
      case 'tnew': { const t = String(b.text || '').trim(); if (!t) return bad('empty'); const r = await userMsg(env, origin, u, t, b.id); return ok({ id: r.id, ai: r.ai }); }
      /* ----- admin ----- */
      case 'a_stats': A(); return ok({ stats: await stats(env), top: await all(env, 'SELECT u.id, u.name, SUM(s.bytes) b, SUM(s.req) r FROM usage s JOIN proxies p ON p.id=s.pid JOIN users u ON u.id=p.uid WHERE s.day>=? GROUP BY u.id ORDER BY b DESC LIMIT 10', ago(6)), spark: await all(env, 'SELECT day, SUM(bytes) b, SUM(req) r FROM usage WHERE day>=? GROUP BY day ORDER BY day', ago(13)) });
      case 'a_users': { A(); const q = String(b.q || '').trim(), f = String(b.f || ''), pg = Math.max(0, Number(b.page) || 0);
        const wh = { banned: 'banned=1', active7: 'last>=?', new7: 'joined>=?', proxies: 'id IN (SELECT DISTINCT uid FROM proxies)', noproxy: 'id NOT IN (SELECT DISTINCT uid FROM proxies)' }[f] || '', wa = f === 'active7' || f === 'new7' ? [Date.now() - 7 * 864e5] : [];
        const rows = q ? await all(env, 'SELECT id,name,banned,extra,joined,last FROM users WHERE id=? OR name LIKE ? LIMIT 30', Number(q) || 0, '%' + q.replace(/[%_]/g, '') + '%')
          : await all(env, `SELECT id,name,banned,extra,joined,last FROM users ${wh ? 'WHERE ' + wh : ''} ORDER BY joined DESC LIMIT 31 OFFSET ?`, ...wa, pg * 30);
        return ok({ users: rows.slice(0, 30), more: !q && rows.length > 30 }); }
      case 'a_user': { A(); const x = await one(env, 'SELECT * FROM users WHERE id=?', Number(b.id)); if (!x) return bad('notfound', 404); const ps = await all(env, "SELECT p.id,p.name,p.fail,p.created, COALESCE((SELECT SUM(bytes) FROM usage WHERE pid=p.id AND day>=?),0) b30, COALESCE((SELECT SUM(req) FROM usage WHERE pid=p.id AND day>=?),0) r30 FROM proxies p WHERE uid=?", ago(29), ago(29), x.id); return ok({ user: { id: x.id, name: x.name, banned: x.banned, extra: x.extra, joined: x.joined, last: x.last, lim: Number(await metaGet(env, 'ul:' + x.id)) || 0, note: (await metaGet(env, 'un:' + x.id)) || '', max: await maxFor(env, x.id) }, proxies: ps }); }
      case 'a_uset': { O(); const id = Number(b.id); if (!id || !(await one(env, 'SELECT id FROM users WHERE id=?', id))) return bad('notfound', 404); // per-user proxy limit (0 = use the default) and a private note about the user
        if (b.lim !== undefined) { const l = Math.max(0, Math.min(100, Math.floor(Number(b.lim) || 0))); if (l) await metaSet(env, 'ul:' + id, String(l)); else await run(env, 'DELETE FROM meta WHERE k=?', 'ul:' + id); }
        if (b.note !== undefined) { const n = String(b.note).replace(/[<>]/g, '').trim().slice(0, 120); if (n) await metaSet(env, 'un:' + id, n); else await run(env, 'DELETE FROM meta WHERE k=?', 'un:' + id); }
        await ev(env, 'act:uset', { uid: id, info: { by: u.id, lim: b.lim !== undefined ? Number(b.lim) || 0 : undefined } }); return ok({ max: await maxFor(env, id) }); }
      case 'a_set': { O(); // global defaults the owner can change from the panel
        if (b.maxp !== undefined) { const m = Math.max(1, Math.min(100, Math.floor(Number(b.maxp) || DEF_MAXP))); if (m === DEF_MAXP) await run(env, "DELETE FROM meta WHERE k='maxp'"); else await metaSet(env, 'maxp', String(m)); await ev(env, 'act:set', { uid: u.id, info: { maxp: m } }); }
        return ok({ maxp: Number(await metaGet(env, 'maxp')) || DEF_MAXP, def: DEF_MAXP }); }
      case 'a_ban': A(); await run(env, 'UPDATE users SET banned=? WHERE id=?', b.ban ? 1 : 0, Number(b.id)); await ev(env, b.ban ? 'sec:ban' : 'sec:unban', { uid: Number(b.id), info: { by: u.id } }); return ok();
      case 'a_adduser': A(); if (!Number(b.id)) return bad('badid'); await addUser(env, Number(b.id)); return ok();
      case 'a_tickets': A(); return ok({ tickets: await all(env, 'SELECT t.id,t.subject,t.status,t.upd,t.uid,u.name FROM tickets t JOIN users u ON u.id=t.uid WHERE (?=\'all\' OR t.status=?) ORDER BY t.upd DESC LIMIT 40', b.f || 'open', b.f || 'open') });
      case 'a_reply': A(); if (!String(b.text || '').trim()) return bad('empty'); if (!(await adminReply(env, origin, Number(b.id), String(b.text)))) return bad('notfound', 404); return ok();
      case 'a_close': A(); await run(env, "UPDATE tickets SET status=? WHERE id=?", b.open ? 'open' : 'closed', Number(b.id)); return ok();
      case 'a_admins': O(); return ok({ admins: await all(env, 'SELECT a.id, COALESCE(u.name,\'\') name FROM admins a LEFT JOIN users u ON u.id=a.id') });
      case 'a_addadmin': O(); if (!Number(b.id)) return bad('badid'); await run(env, 'INSERT OR IGNORE INTO admins(id) VALUES(?)', Number(b.id)); return ok();
      case 'a_rmadmin': O(); await run(env, 'DELETE FROM admins WHERE id=?', Number(b.id)); return ok();
      case 'a_channels': A(); return ok({ channels: (await chans(env)).map(chOut), lock: await lockOn(env) });
      case 'a_addch': { O(); const e = await addChannel(env, b.id, b.link); return e ? bad(e) : ok(); }
      case 'a_rmch': O(); await run(env, 'DELETE FROM channels WHERE id=? COLLATE NOCASE', String(b.id)); await run(env, 'DELETE FROM meta WHERE k=?', 'cl' + String(b.id)); return ok();
      case 'a_fj': O(); await metaSet(env, 'fjoff', b.on ? '0' : '1'); await run(env, 'UPDATE users SET jchk=0'); return ok({ lock: !!b.on });
      case 'a_activity': { A(); const d14 = Date.now() - 14 * 864e5;
        return ok({ users: await all(env, 'SELECT CAST(joined/86400000 AS INTEGER) d, COUNT(*) n FROM users WHERE joined>=? GROUP BY d ORDER BY d', d14), proxies: await all(env, 'SELECT CAST(created/86400000 AS INTEGER) d, COUNT(*) n FROM proxies WHERE created>=? GROUP BY d ORDER BY d', d14), kinds: await all(env, "SELECT kind, COUNT(*) n FROM events WHERE ts>=? AND kind<>'err' GROUP BY kind ORDER BY n DESC", Date.now() - 7 * 864e5), errors: (await one(env, "SELECT COUNT(*) n FROM events WHERE kind='err' AND ts>=?", Date.now() - 864e5)).n, outages: (await one(env, "SELECT COUNT(*) n FROM events WHERE kind='down' AND ts>=?", Date.now() - 7 * 864e5)).n }); }
      case 'a_errors': A(); return ok({ errors: await all(env, "SELECT id,ts,uid,info FROM events WHERE kind='err' ORDER BY id DESC LIMIT 50") });
      case 'a_errors_clear': O(); await run(env, "DELETE FROM events WHERE kind='err'"); return ok();
      case 'a_secev': A(); return ok({ events: await all(env, "SELECT ts,uid,pid,kind,info FROM events WHERE kind LIKE 'sec:%' ORDER BY id DESC LIMIT 60") });
      case 'a_down': A(); return ok({ down: await all(env, 'SELECT p.id,p.name,p.uid,u.name un,p.fail,p.seen FROM proxies p JOIN users u ON u.id=p.uid WHERE p.fail>=2 ORDER BY p.seen LIMIT 50') });
      case 'a_announce': { O(); const t = String(b.text || '').replace(/[<>]/g, '').trim().slice(0, 400); if (t) await metaSet(env, 'ann', JSON.stringify({ t, ts: Date.now() })); else await run(env, "DELETE FROM meta WHERE k='ann'"); await ev(env, 'act:announce', { uid: u.id }); return ok({ text: t }); }
      case 'a_maint': { O(); const t = String(b.text || '').replace(/[<>]/g, '').trim().slice(0, 200); if (b.on) await metaSet(env, 'maint', t || '1'); else await run(env, "DELETE FROM meta WHERE k='maint'"); await ev(env, 'act:maint', { uid: u.id, info: b.on ? 'on' : 'off' }); return ok({ on: !!b.on }); }
      case 'a_status': { A(); // health of the bot itself: data sizes, last monitor run, today's traffic, webhook state
        const d = day(), n = async (t) => (await one(env, `SELECT COUNT(*) n FROM ${t}`)).n || 0;
        const [users, proxies, events, shares, metaN, tod, lc, ann, maint, wh] = await Promise.all([n('users'), n('proxies'), n('events'), n('shares'), n('meta'), one(env, 'SELECT COALESCE(SUM(req),0) r, COALESCE(SUM(bytes),0) b FROM usage WHERE day=?', d), metaGet(env, 'lc'), metaGet(env, 'ann'), metaGet(env, 'maint'), tg(env, 'getWebhookInfo', {})]);
        const w = wh && wh.result || {}; let host = ''; try { host = new URL(w.url).host; } catch {}
        return ok({ version: VERSION, bundle: BUNDLE, rows: { users, proxies, events, shares, meta: metaN }, today: { req: tod.r, bytes: tod.b }, cron: Number(lc) || 0, announce: !!ann, maint: maint ? (maint === '1' ? '' : maint) : null, hook: { host, pending: w.pending_update_count || 0, err: w.last_error_message || '', errAt: (w.last_error_date || 0) * 1000, ok: !!w.url } }); }
      case 'a_fixhook': { O(); const r2 = await setup(env, origin); return ok({ hook: !!(r2.webhook && r2.webhook.ok), menu: !!(r2.menu && r2.menu.ok) }); }
      case 'a_repair': { O(); return ok({ result: await repairAll(env, origin) }); }
      case 'a_backup': { O(); await sendBackup(env, u.id, LANGS[u.lang] ? u.lang : 'en'); await ev(env, 'act:backup', { uid: u.id }); return ok(); }
      case 'a_export': { O(); // everything the bot knows, so a new database can be filled again (usage: last 30 days only)
        const data = await exportData(env); const { users, proxies } = data;
        await ev(env, 'act:export', { uid: u.id, info: { users: users.length, proxies: proxies.length } });
        return ok({ data }); }
      case 'a_import': { O(); // one chunk (max 40 rows) of an export file; existing rows are never overwritten
        const rows = Array.isArray(b.rows) ? b.rows.slice(0, 40) : [], I = (x) => Math.max(0, Math.floor(Number(x) || 0)), st = [];
        const PU = /^https:\/\/(?:tgp|bzgz)-[a-z0-9]{6}\.[a-z0-9-]+\.workers\.dev$/, PE = /^https:\/\/t\.me\/webproxy\?server=[^&]+&secret=[0-9a-f]{32}$/;
        for (const x of rows) {
          if (!x || typeof x !== 'object') continue;
          if (b.t === 'users' && Number(x.id) > 0) st.push(bind(env, 'INSERT OR IGNORE INTO users(id,name,joined,last,lang,banned,notify,jchk,extra) VALUES(?,?,?,?,?,?,?,0,?)', [Number(x.id), String(x.name || 'User').slice(0, 60), I(x.joined), I(x.last), LANGS[x.lang] ? x.lang : null, x.banned ? 1 : 0, x.notify === 0 ? 0 : 1, x.extra ? String(x.extra).slice(0, 500) : null]));
          else if (b.t === 'proxies' && /^(?:tgp|bzgz)-[a-z0-9]{6}$/.test(String(x.id)) && PU.test(String(x.url)) && PE.test(String(x.enter)) && /^[A-Za-z0-9]{24}$/.test(String(x.secret)) && Number(x.uid) > 0) st.push(bind(env, 'INSERT OR IGNORE INTO proxies(id,uid,name,url,enter,secret,created,fail,seen) VALUES(?,?,?,?,?,?,?,0,?)', [String(x.id), Number(x.uid), String(x.name || x.id).replace(/[|<>]/g, '').slice(0, 40), String(x.url), String(x.enter), String(x.secret), I(x.created), I(x.seen)]));
          else if (b.t === 'shares' && /^[a-z0-9-]{3,32}$/.test(String(x.alias)) && /^(?:tgp|bzgz)-[a-z0-9]{6}$/.test(String(x.pid))) st.push(bind(env, 'INSERT OR IGNORE INTO shares(alias,pid,uid,salt,hash,created,uses) VALUES(?,?,?,?,?,?,?)', [String(x.alias), String(x.pid), Number(x.uid) || 0, String(x.salt || '').slice(0, 64), String(x.hash || '').slice(0, 128), I(x.created), I(x.uses)]));
          else if (b.t === 'admins' && Number(x.id) > 0) st.push(bind(env, 'INSERT OR IGNORE INTO admins(id) VALUES(?)', [Number(x.id)]));
          else if (b.t === 'channels' && /^(@[A-Za-z0-9_]{4,}|-?\d{5,})$/.test(String(x.id))) st.push(bind(env, 'INSERT OR IGNORE INTO channels(id,title) VALUES(?,?)', [String(x.id), String(x.title || '').slice(0, 80)]));
          else if (b.t === 'meta' && /^((off|pl|ver|geo|pm|ps):(?:tgp|bzgz)-[a-z0-9]{6}|np:\d+|fjoff)$/.test(String(x.k))) st.push(bind(env, 'INSERT OR IGNORE INTO meta(k,v) VALUES(?,?)', [String(x.k), String(x.v ?? '').slice(0, 300)]));
          else if (b.t === 'usage' && /^(?:tgp|bzgz)-[a-z0-9]{6}$/.test(String(x.pid)) && /^\d{4}-\d{2}-\d{2}$/.test(String(x.day))) st.push(bind(env, 'INSERT OR IGNORE INTO usage(pid,day,req,bytes) VALUES(?,?,?,?)', [String(x.pid), String(x.day), I(x.req), I(x.bytes)]));
        }
        if (!['users', 'proxies', 'shares', 'admins', 'channels', 'meta', 'usage'].includes(b.t)) return bad('badfile');
        if (st.length) await env.DB.batch(st);
        return ok({ n: st.length, skipped: rows.length - st.length }); }
      case 'a_bc': O(); if (!String(b.text || '').trim()) return bad('empty'); await metaSet(env, 'bc', JSON.stringify({ text: String(b.text), cur: 0, sent: 0, seg: ['active7', 'active30'].includes(b.seg) ? b.seg : 'all' })); return ok(); // seg: everybody, or only people who used the bot in the last 7 / 30 days
    }
    return bad('route', 404);
  } catch (e) {
    const m = String(e.message || 'internal');
    if ([1000, 6003, 6111, 9109, 10000].includes(e.code)) await ev(env, 'sec:tokbad', { uid: u.id, info: route });
    else if (!e.st && !/^[a-z_]{2,16}$/.test(m)) await ev(env, 'err', { uid: u.id, info: `${route}: ${m}${e.code ? ' (' + e.code + ')' : ''}` });
    return J({ ok: false, error: e.message, ...(e.made ? { made: e.made } : {}) }, e.st || 400);
  }
}

/* ================= Cron: broadcast + health monitor ================= */
// Turns the ascending down/up events of one proxy into outage intervals {s,e}; e=null means still down
function outagesOf(rows, ongoing) {
  const out = []; let open = null;
  for (const r of rows) {
    const i = durOf(r);
    if (r.kind === 'down') { if (open === null) open = Number(i.since) || r.ts; }
    else { out.push({ s: open ?? r.ts - (Number(i.dur) || 0), e: r.ts }); open = null; }
  }
  if (open !== null && ongoing) out.push({ s: open, e: null });
  return out;
}
// Outage bookkeeping. A first failed check is only remembered; a second one in a row is a confirmed outage ("down"); recovery after that is "up".
async function markDown(env, p, nf) {
  if (nf === 1) { await metaSet(env, 'ff:' + p.id, String(Date.now())); return; }
  const since = Number(await metaGet(env, 'ff:' + p.id)) || Date.now();
  await ev(env, 'down', { uid: p.uid, pid: p.id, info: { since } });
  if (p.notify && (await wants(env, p.uid, 'down'))) { const L = LANGS[p.lang] ? p.lang : 'en'; await say(env, p.uid, tr(L, 'nDown', p.name)); }
}
async function markUp(env, p) {
  const ff = Number(await metaGet(env, 'ff:' + p.id)) || 0;
  if (p.fail >= 2) {
    await ev(env, 'up', { uid: p.uid, pid: p.id, info: { dur: ff ? Date.now() - ff : 0 } });
    if (p.notify && (await wants(env, p.uid, 'down'))) { const L = LANGS[p.lang] ? p.lang : 'en'; await say(env, p.uid, tr(L, 'nUp', p.name)); }
  }
  if (ff) await run(env, 'DELETE FROM meta WHERE k=?', 'ff:' + p.id);
}
// One warning per day when the user's proxies together approach Cloudflare's free 100,000 requests/day per account
const QUOTA_WARN = 80000;
async function quotaCheck(env, uid, p) {
  const r = (await one(env, 'SELECT COALESCE(SUM(req),0) r FROM usage WHERE day=? AND pid IN (SELECT id FROM proxies WHERE uid=?)', day(), uid))?.r || 0;
  if (r < QUOTA_WARN || (await metaGet(env, 'qa:' + uid)) === day()) return;
  await metaSet(env, 'qa:' + uid, day());
  await ev(env, 'quota', { uid, info: { req: r } });
  if (p.notify && (await wants(env, uid, 'quota'))) await say(env, uid, tr(LANGS[p.lang] ? p.lang : 'en', 'nQuota', r.toLocaleString('en')));
}
async function pruneEvents(env) {
  if ((await metaGet(env, 'evp')) === day()) return;
  await metaSet(env, 'evp', day());
  await run(env, 'DELETE FROM events WHERE ts<?', Date.now() - 45 * 864e5);
}
async function cron(env) {
  await metaSet(env, 'lc', String(Date.now())); // heartbeat shown in the owner's System tab
  const bc = JSON.parse((await metaGet(env, 'bc')) || 'null');
  if (bc) {
    const since = bc.seg === 'active7' ? Date.now() - 7 * 864e5 : bc.seg === 'active30' ? Date.now() - 30 * 864e5 : 0;
    const us = await all(env, 'SELECT id FROM users WHERE id>? AND banned=0 AND last>=? ORDER BY id LIMIT 20', bc.cur, since);
    for (const x of us) { await say(env, x.id, bc.text); bc.cur = x.id; bc.sent++; }
    if (us.length < 20) await run(env, "DELETE FROM meta WHERE k='bc'"); else await metaSet(env, 'bc', JSON.stringify(bc));
    return;
  }
  const cur = (await metaGet(env, 'mon')) || '';
  const ps = await all(env, 'SELECT p.id,p.name,p.url,p.secret,p.fail,p.uid,u.notify,u.lang FROM proxies p JOIN users u ON u.id=p.uid WHERE p.id>? ORDER BY p.id LIMIT 8', cur);
  const mm = await metaMany(env, ps.map((p) => 'off:' + p.id));
  for (const p of ps) {
    if (mm['off:' + p.id]) continue; // paused by the owner on purpose
    const up = await fetch(p.url + '/health', { headers: { 'x-k': p.secret }, signal: AbortSignal.timeout(6000) }).then((x) => x.ok).catch(() => false);
    const nf = up ? 0 : p.fail + 1;
    if (nf !== p.fail) await run(env, 'UPDATE proxies SET fail=? WHERE id=?', nf, p.id);
    if (up) { if (p.fail > 0) await markUp(env, p); } else if (nf <= 2) await markDown(env, p, nf);
  }
  for (const uid of new Set(ps.map((p) => p.uid))) await quotaCheck(env, uid, ps.find((p) => p.uid === uid));
  if (cur === '' || ps.length < 8) await pruneEvents(env);
  if (ps.length < 8) await run(env, "DELETE FROM meta WHERE k='mon'"); else await metaSet(env, 'mon', ps[ps.length - 1].id);
}
