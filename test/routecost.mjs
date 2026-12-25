// D1 statements per API route (free plan: 5M reads / 100k writes per day), with 6 proxies for the user and 30 users in total
import { setup, t, done } from './harness.mjs';
const H = await setup(process.argv[2] || 'src');
const TOK = { token: 't'.repeat(30), account: 'a'.repeat(32) };
for (let u = 2; u < 32; u++) await H.call(u, 'me', {});
const mk = await H.call(2, 'create', { members: ['A', 'B', 'C', 'D', 'E', 'F'], ...TOK }); const ids = mk.j.made.map((x) => x.id);
for (const id of ids) { const sec = H.sql('SELECT secret FROM proxies WHERE id=?', id)[0].secret; await H.raw('/r', { method: 'POST', body: JSON.stringify({ p: id, k: sec, r: 5, b: 1e6, o: 200 }) }); }
const rows = [];
for (const [uid, route, body] of [[2, 'me'], [2, 'proxies'], [2, 'security'], [2, 'events', { k: 'act' }], [2, 'uptime', { id: ids[0] }], [2, 'backup', {}], [2, 'tickets'], [1, 'a_stats'], [1, 'a_users'], [1, 'a_status'], [1, 'a_admins'], [1, 'a_activity'], [1, 'a_down']]) {
  H.stats.r = 0; H.stats.w = 0; const x = await H.call(uid, route, body || {}); rows.push(`${route.padEnd(10)} ${String(H.stats.r).padStart(3)} reads ${String(H.stats.w).padStart(3)} writes  ${x.j && x.j.ok ? '' : 'ERR ' + (x.j && x.j.error)}`);
}
console.log(rows.join('\n')); done();
