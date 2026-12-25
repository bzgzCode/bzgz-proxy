import { setup, t, done } from './harness.mjs';
const H = await setup(process.argv[2] || 'src');
const ROUTES = 'me chk proxies settings create share_set kit share_del rename delete update rotate domain power pset ubot_info ubot_add ubot_del ubot_kick pmeta prefs events bulk_del uptime token_check security backup restore tickets ticket tnew a_stats a_users a_user a_ban a_adduser a_tickets a_reply a_close a_admins a_addadmin a_rmadmin a_channels a_addch a_rmch a_fj a_activity a_errors a_errors_clear a_secev a_down a_announce a_maint a_status a_fixhook a_repair a_backup a_export a_import a_bc'.split(' ');
const rows = [];
for (const uid of [1, 2]) for (const r of ROUTES) { const x = await H.call(uid, r, {}); rows.push([uid, r, x.s, x.j && (x.j.error || 'ok')]); }
for (const [uid, r, s, e] of rows) { if (s >= 500 || e === 'internal' || e === undefined || e === null) console.log('SUSPICIOUS', uid, r, s, e); }
console.log(rows.filter((x) => x[0] === 1).map((x) => x[1] + ':' + x[2] + ':' + x[3]).join('  '));
t('no worker errors', !H.log.err, H.log.err);
done();
