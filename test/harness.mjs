// Test harness for the bot worker: real worker.js + real app.html/core.html, an in-memory SQLite standing in for D1, fake Telegram and Cloudflare APIs.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';

export async function setup(srcDir = 'src', envExtra = {}) {
  const core = fs.readFileSync(path.join(srcDir, 'core.html'), 'utf8'), app = fs.readFileSync(path.join(srcDir, 'app.html'), 'utf8');
  const code = fs.readFileSync(path.join(srcDir, 'worker.js'), 'utf8')
    .replace(/^import PROXY_CODE from .*$/m, 'const PROXY_CODE = ' + JSON.stringify(core) + ';')
    .replace(/^import APP_HTML from .*$/m, 'const APP_HTML = ' + JSON.stringify(app) + ';');
  const f = path.join(os.tmpdir(), 'bzgz-worker-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.mjs');
  fs.writeFileSync(f, code);
  const W = (await import(f)).default; fs.unlinkSync(f);
  const db = new DatabaseSync(':memory:'), stats = { r: 0, w: 0 };
  const stmt = (q, a = []) => ({ _q: q, bind: (...x) => stmt(q, x),
    first: async () => { stats.r++; return db.prepare(q).get(...a) ?? null; },
    all: async () => { stats.r++; return { results: db.prepare(q).all(...a) }; },
    run: async () => { stats.w++; const r = db.prepare(q).run(...a); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } });
  const DB = { prepare: (q) => stmt(q),
    batch: async (xs) => { db.exec('BEGIN'); try { const o = []; for (const x of xs) o.push(/^\s*select/i.test(x._q) ? await x.all() : await x.run()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
  const env = { DB, BOT_TOKEN: '1:TEST', WH_SECRET: 'wh', OWNER_ID: '1', ...envExtra };
  const log = { tg: [], cf: [], other: [] }, pending = [];
  const ctx = { waitUntil: (p) => pending.push(Promise.resolve(p).catch((e) => log.err = (log.err || []).concat(String(e)))) };
  const flush = async () => { while (pending.length) await Promise.all(pending.splice(0)); };
  const hooks = { cf: null, tg: null, other: null };
  const R = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    if (url.includes('api.telegram.org')) {
      const m = url.match(/bot[^/]+\/(\w+)/)[1]; let b = {}; try { b = JSON.parse(init.body || '{}'); } catch {}
      log.tg.push({ m, b }); if (hooks.tg) { const r = hooks.tg(m, b); if (r) return r; }
      if (m === 'getMe') return R({ ok: true, result: { id: 999, username: 'TestBot' } });
      if (m === 'getChatMember') return R({ ok: true, result: { status: 'member' } });
      if (m === 'getChat') return R({ ok: true, result: { title: 'Chan', id: -1001 } });
      return R({ ok: true, result: { message_id: 1 } });
    }
    if (url.includes('api.cloudflare.com')) {
      const p = url.split('/v4')[1], method = init.method || 'GET'; log.cf.push({ method, p, body: typeof init.body === 'string' ? init.body : '' });
      if (hooks.cf) { const r = hooks.cf(p, init, method); if (r) return r; }
      const ok = (result) => R({ success: true, result });
      if (p === '/accounts') return ok([{ id: 'a'.repeat(32) }]);
      if (p.endsWith('/workers/subdomain')) return ok({ subdomain: 'sub' });
      if (p === '/user/tokens/verify') return ok({ status: 'active', expires_on: new Date(Date.now() + 30 * 864e5).toISOString() });
      if (p.endsWith('/workers/scripts') && method === 'GET') return ok([]);
      if (p.startsWith('/zones') && method === 'GET') return ok([{ id: 'z'.repeat(32), name: 'example.com', status: 'active', account: { id: 'a'.repeat(32) } }]);
      return ok({});
    }
    log.other.push(url); if (hooks.other) { const r = hooks.other(url, init); if (r) return r; }
    return R({ ok: true, v: '6.8' });
  };
  const initData = (uid, name = 'U' + uid) => {
    const q = new URLSearchParams({ user: JSON.stringify({ id: uid, first_name: name, username: 'u' + uid, language_code: 'en' }), auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'q' });
    const s = [...q.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
    const key = crypto.createHmac('sha256', 'WebAppData').update(env.BOT_TOKEN).digest();
    q.set('hash', crypto.createHmac('sha256', key).update(s).digest('hex')); return q.toString();
  };
  const call = async (uid, route, body = {}) => {
    const rq = new Request('https://bot.test/api/' + route, { method: 'POST', headers: { 'x-init': initData(uid), 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const r = await W.fetch(rq, env, ctx); await flush(); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j };
  };
  const raw = async (p, init = {}) => { const r = await W.fetch(new Request('https://bot.test' + p, init), env, ctx); await flush(); return r; };
  const hook = async (update) => { const r = await raw('/hook/wh', { method: 'POST', body: JSON.stringify(update), headers: { 'content-type': 'application/json' } }); return r.status; };
  return { W, env, db, stats, log, hooks, call, raw, hook, flush, ctx, initData, R, sql: (q, ...a) => db.prepare(q).all(...a) };
}
let n = 0, bad = 0;
export const t = (name, cond, detail) => { n++; if (!cond) { bad++; console.log('FAIL:', name, detail === undefined ? '' : JSON.stringify(detail)?.slice(0, 400)); } };
export const done = () => { console.log(bad ? `${bad} FAILED of ${n}` : `ALL PASSED (${n})`); process.exit(bad ? 1 : 0); };
