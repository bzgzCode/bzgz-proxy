// End-to-end flows through the real worker: user, owner, bot webhook, proxy reports, cron.
import { setup, t, done } from './harness.mjs';
const H = await setup(process.argv[2] || 'src');
const TOK = { token: 't'.repeat(30), account: 'a'.repeat(32) };
// --- user
let r = await H.call(2, 'me', {}); t('me', r.s === 200 && r.j.ok, r);
r = await H.call(2, 'create', { members: ['One', 'Two'], ...TOK }); t('create 2', r.j.ok && r.j.made.length === 2, r);
const ids = r.j.made.map((x) => x.id); t('new names bzgz-', ids.every((i) => /^bzgz-[a-z0-9]{6}$/.test(i)), ids);
r = await H.call(2, 'proxies', {}); t('list', r.j.ok && r.j.proxies.length === 2 && r.j.bundle, r.j && Object.keys(r.j));
r = await H.call(2, 'rename', { id: ids[0], name: 'Renamed' }); t('rename', r.j.ok); t('renamed in db', H.sql('SELECT name FROM proxies WHERE id=?', ids[0])[0].name === 'Renamed');
r = await H.call(2, 'pset', { id: ids[0], dv: 2, cap: 500, note: 'hi' }); t('pset', r.j.ok, r);
r = await H.call(2, 'pmeta', { id: ids[0], fav: true, tag: 'work' }); t('pmeta', r.j.ok, r);
r = await H.call(2, 'power', { id: ids[1], on: false, ...TOK }); t('pause', r.j.ok && r.j.off === true, r);
r = await H.call(2, 'power', { id: ids[1], on: true, ...TOK }); t('resume', r.j.ok && r.j.off === false, r);
r = await H.call(2, 'update', { id: ids[0], ...TOK }); t('update', r.j.ok && r.j.enter, r);
const before = H.sql('SELECT enter FROM proxies WHERE id=?', ids[0])[0].enter;
r = await H.call(2, 'rotate', { id: ids[0], ...TOK }); t('rotate', r.j.ok && r.j.enter && r.j.enter !== before, r);
r = await H.call(2, 'share_set', { id: ids[0], alias: 'Friend', password: 'secret123' }); t('share_set', r.j.ok, r);
r = await H.call(2, 'uptime', { id: ids[0] }); t('uptime', r.j.ok, r);
r = await H.call(2, 'events', { k: 'act' }); t('events', r.j.ok && r.j.events.length > 0, r);
r = await H.call(2, 'security', {}); t('security', r.j.ok && r.j.total === 2, r);
const bk = await H.call(2, 'backup', { links: true }); t('backup', bk.j.ok && bk.j.data.proxies.length === 2, bk);
r = await H.call(2, 'restore', { data: bk.j.data }); t('restore', r.j.ok || r.j.error === 'wait', r);
r = await H.call(2, 'domain', { id: ids[0], domain: 'p1.example.com', ...TOK }); t('domain attach', r.j.ok, r);
r = await H.call(2, 'domain', { id: ids[0], domain: 'bad domain', ...TOK }); t('domain rejects junk', !r.j.ok && r.j.error === 'domain', r);
r = await H.call(2, 'tnew', { text: 'help please' }); t('ticket new', r.j.ok, r);
r = await H.call(2, 'tickets', {}); t('tickets', r.j.ok && r.j.tickets.length === 1, r);
// a proxy reports usage
const sec = H.sql('SELECT secret FROM proxies WHERE id=?', ids[0])[0].secret;
let rs = await H.raw('/r', { method: 'POST', body: JSON.stringify({ p: ids[0], k: sec, r: 5, b: 123456, o: 250 }) }); t('report ok', rs.status === 200);
rs = await H.raw('/r', { method: 'POST', body: JSON.stringify({ p: ids[0], k: 'wrong', r: 5, b: 1 }) }); t('report wrong key', rs.status === 403);
r = await H.call(2, 'proxies', {}); const px = r.j.proxies.find((p) => p.id === ids[0]); t('usage visible', px && Object.keys(px).some((k) => /^(tb|wb|tr|today|t)$/.test(k)), Object.keys(px || {}));
// another user cannot touch it
r = await H.call(3, 'delete', { id: ids[0] }); t('other user cannot delete', r.s === 404, r);
r = await H.call(3, 'rename', { id: ids[0], name: 'Hack' }); t('other user cannot rename', H.sql('SELECT name FROM proxies WHERE id=?', ids[0])[0].name === 'Renamed', r);
r = await H.call(3, 'a_stats', {}); t('user cannot use owner routes', r.s === 403, r);
// bulk delete + delete
r = await H.call(2, 'bulk_del', { ids: [ids[1]] }); t('bulk_del', r.j.ok && r.j.done.length === 1 && r.j.failed.length === 0, r);
r = await H.call(2, 'delete', { id: ids[0], ...TOK }); t('delete with token', r.j.ok, r); t('db clean', H.sql('SELECT COUNT(*) n FROM proxies')[0].n === 0 && H.sql('SELECT COUNT(*) n FROM shares')[0].n === 0);
// --- owner
r = await H.call(1, 'a_stats', {}); t('a_stats', r.j.ok, r);
r = await H.call(1, 'a_users', {}); t('a_users', r.j.ok && r.j.users.length >= 2, r);
r = await H.call(1, 'a_ban', { id: 3, ban: true }); t('ban', r.j.ok); r = await H.call(3, 'me', {}); t('banned user blocked', r.s === 403, r); await H.call(1, 'a_ban', { id: 3, ban: false });
r = await H.call(1, 'a_maint', { on: true }); t('maint on', r.j.ok, r); r = await H.call(2, 'create', { members: ['X'], ...TOK }); t('maint blocks create', r.j.error === 'maint', r); await H.call(1, 'a_maint', { on: false });
r = await H.call(1, 'a_status', {}); t('a_status', r.j.ok, r);
r = await H.call(1, 'a_announce', { text: 'hello' }); t('announce', r.j.ok, r);
r = await H.call(1, 'a_backup', {}); t('a_backup', r.j.ok, r);
// --- bot webhook
t('/start', (await H.hook({ update_id: 1, message: { message_id: 1, from: { id: 2, first_name: 'U', language_code: 'en' }, chat: { id: 2, type: 'private' }, text: '/start', date: Math.floor(Date.now() / 1000) } })) === 200);
await H.flush(); t('bot answered', H.log.tg.some((x) => x.m === 'sendMessage' && x.b.chat_id === 2), H.log.tg.slice(-3));
const kb = H.log.tg.filter((x) => x.m === 'sendMessage' && x.b.chat_id === 2).pop(); const cbs = [];
const walk = (m) => (m && m.inline_keyboard || []).forEach((row) => row.forEach((b) => b.callback_data && cbs.push(b.callback_data)));
walk(kb && kb.b.reply_markup);
let n = 0; for (const cb of [...new Set(cbs)].slice(0, 30)) { const s = await H.hook({ update_id: 100 + n++, callback_query: { id: 'c' + n, from: { id: 2, first_name: 'U' }, message: { message_id: 5, chat: { id: 2, type: 'private' } }, data: cb } }); t('callback ' + cb, s === 200, s); }
await H.flush(); t('callbacks did not crash', !H.log.err, H.log.err);


// --- owner tools 7.21: per-user limit, note, default limit, filtered/paged user list, segmented broadcast
{ for (let u = 10; u < 50; u++) await H.call(u, 'me', {});
  let r2 = await H.call(1, 'a_users', {}); t('a_users page 1 has more', r2.j.users.length === 30 && r2.j.more === true, [r2.j.users.length, r2.j.more]);
  r2 = await H.call(1, 'a_users', { page: 1 }); t('a_users page 2', r2.j.ok && r2.j.users.length > 0 && r2.j.more === false, [r2.j.users.length, r2.j.more]);
  await H.call(1, 'a_ban', { id: 11, ban: true }); r2 = await H.call(1, 'a_users', { f: 'banned' }); t('filter banned', r2.j.users.length === 1 && r2.j.users[0].id === 11, r2.j.users);
  await H.call(1, 'a_ban', { id: 11, ban: false });
  r2 = await H.call(1, 'a_users', { f: 'new7' }); t('filter new7', r2.j.users.length === 30, r2.j.users.length);
  r2 = await H.call(1, 'a_users', { q: '10%' }); t('search strips wildcards', r2.j.ok && r2.j.users.length <= 1, r2.j.users.length);
  r2 = await H.call(10, 'a_uset', { id: 10, lim: 1 }); t('user cannot call a_uset', r2.s === 403, r2);
  r2 = await H.call(1, 'a_uset', { id: 10, lim: 2, note: '<b>friend</b> of mine' }); t('a_uset', r2.j.ok && r2.j.max === 2, r2);
  r2 = await H.call(1, 'a_user', { id: 10 }); t('a_user shows limit+note', r2.j.user.lim === 2 && r2.j.user.max === 2 && r2.j.user.note === 'bfriend/b of mine', r2.j.user);
  r2 = await H.call(10, 'create', { members: ['a', 'b', 'c'], ...TOK }); t('limit 2 blocks 3 proxies', r2.j.error === 'limit', r2);
  H.db.exec("DELETE FROM meta WHERE k LIKE 'rl%'"); r2 = await H.call(10, 'create', { members: ['a', 'b'], ...TOK }); t('limit 2 allows 2', r2.j.ok && r2.j.made.length === 2, r2);
  r2 = await H.call(1, 'a_uset', { id: 10, lim: 0 }); t('clearing limit returns to default', r2.j.max === 30, r2);
  r2 = await H.call(1, 'a_set', { maxp: 3 }); t('a_set maxp', r2.j.maxp === 3, r2);
  H.db.exec("DELETE FROM meta WHERE k LIKE 'rl%'"); r2 = await H.call(12, 'create', { members: ['a', 'b', 'c', 'd'], ...TOK }); t('default limit 3 applies', r2.j.error === 'limit', r2);
  r2 = await H.call(1, 'a_set', { maxp: 500 }); t('a_set caps at 100', r2.j.maxp === 100, r2); r2 = await H.call(1, 'a_set', { maxp: 30 }); t('a_set back to default', r2.j.maxp === 30 && !H.sql("SELECT 1 FROM meta WHERE k='maxp'").length, r2);
  r2 = await H.call(12, 'a_set', { maxp: 1 }); t('user cannot call a_set', r2.s === 403, r2);
  // segmented broadcast: only users seen in the last 7 days
  H.db.exec("UPDATE users SET last=" + (Date.now() - 40 * 864e5) + " WHERE id BETWEEN 20 AND 49");
  H.log.tg.length = 0; await H.call(1, 'a_bc', { text: 'news', seg: 'active7' });
  for (let i = 0; i < 6; i++) { H.W.scheduled({}, H.env, H.ctx); await H.flush(); }
  const got = new Set(H.log.tg.filter((x) => x.m === 'sendMessage' && x.b.text === 'news').map((x) => x.b.chat_id));
  t('broadcast active7 skips old users', got.size > 0 && ![...got].some((id) => id >= 20 && id <= 49), [...got].slice(0, 12)); }
// --- mini app delivery: small page, fonts as separate immutable files, revalidation without a body
{ const a = await H.raw('/app'); const html = await a.text(); const et = a.headers.get('etag');
  t('/app has no embedded font', !html.includes('data:font/woff2') && /url\(\/f\/0\.woff2\?v=/.test(html), html.length);
  t('/app cache policy', /max-age=60/.test(a.headers.get('cache-control')) && /stale-while-revalidate/.test(a.headers.get('cache-control')) && !!et);
  t('/app csp allows own fonts', /font-src 'self'/.test(a.headers.get('content-security-policy') || ''));
  const f = await H.raw('/f/0.woff2'); const fb = new Uint8Array(await f.arrayBuffer());
  t('font served', f.status === 200 && String.fromCharCode(...fb.slice(0, 4)) === 'wOF2' && /immutable/.test(f.headers.get('cache-control')), [f.status, fb.length]);
  t('second font served', (await H.raw('/f/1.woff2')).status === 200); t('unknown font 404', (await H.raw('/f/9.woff2')).status === 404);
  const n304 = await H.raw('/app', { headers: { 'if-none-match': et } }); t('/app 304', n304.status === 304 && (await n304.text()) === ''); }
// --- cron
const cr = H.W.scheduled({}, H.env, H.ctx); await H.flush(); t('cron runs', true);
t('no worker errors overall', !H.log.err, H.log.err);
done();
