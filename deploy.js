// Deploy Bzgz Proxy Bot without wrangler. Run: node deploy.html
const fs = require('fs'), crypto = require('crypto');
const E = process.env, T = E.CF_TOKEN, A = E.CF_ACCOUNT, BT = E.BOT_TOKEN;
if (!T || !A || !BT || !/^\d+$/.test(E.OWNER_ID || '')) { console.log('Set CF_TOKEN, CF_ACCOUNT, BOT_TOKEN and OWNER_ID (your numeric Telegram id)'); process.exit(1); }
const WH = E.WH_SECRET || crypto.randomBytes(16).toString('hex');
const NAME = E.WORKER_NAME || 'bzgz-bot2', OWNER = E.OWNER_ID, rnd = () => crypto.randomBytes(4).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cf(method, path, body, form) {
  const r = await fetch('https://api.cloudflare.com/client/v4/accounts/' + A + path, {
    method, headers: { Authorization: 'Bearer ' + T, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.success) { const e = new Error(path + ' → ' + (j.errors?.[0]?.message || r.status)); e.code = j.errors?.[0]?.code; throw e; }
  return j.result;
}

(async () => {
  // 1) bundle: inline the two text imports
  let code = fs.readFileSync('worker.js', 'utf8').replace(/^import (\w+) from '\.\/([\w.-]+)';\s*$/gm, (m, v, f) => `const ${v} = ${JSON.stringify(fs.readFileSync(f, 'utf8'))};`);
  console.log('✔ bundle', code.length, 'bytes');

  // 2) D1 database + schema
  let db = (await cf('GET', '/d1/database?name=bzgz')).find((d) => d.name === 'bzgz');
  if (!db) db = await cf('POST', '/d1/database', { name: 'bzgz' });
  const uuid = db.uuid;
  for (const s of fs.readFileSync('schema.sql', 'utf8').split(';').map((x) => x.trim()).filter(Boolean)) await cf('POST', `/d1/database/${uuid}/query`, { sql: s });
  try { await cf('POST', `/d1/database/${uuid}/query`, { sql: 'ALTER TABLE users ADD COLUMN lang TEXT' }); } catch (e) { /* column already exists */ }
  console.log('✔ database ready');

  // 3) workers.dev subdomain
  let sub;
  try { sub = (await cf('GET', '/workers/subdomain')).subdomain; } catch (e) { if (e.code !== 10007 && !/subdomain/i.test(e.message)) throw e; }
  if (!sub) sub = (await cf('PUT', '/workers/subdomain', { subdomain: 'bz-' + rnd() })).subdomain;

  // 4) upload worker with bindings
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify({ main_module: 'worker.js', compatibility_date: '2025-01-01', bindings: [
    { type: 'd1', name: 'DB', id: uuid }, { type: 'plain_text', name: 'OWNER_ID', text: OWNER },
    { type: 'secret_text', name: 'BOT_TOKEN', text: BT }, { type: 'secret_text', name: 'WH_SECRET', text: WH }] })], { type: 'application/json' }));
  form.append('worker.js', new Blob([code], { type: 'application/javascript+module' }), 'worker.js');
  await cf('PUT', `/workers/scripts/${NAME}`, null, form);
  await cf('POST', `/workers/scripts/${NAME}/subdomain`, { enabled: true, previews_enabled: false });
  await cf('PUT', `/workers/scripts/${NAME}/schedules`, [{ cron: '*/5 * * * *' }]);
  console.log('✔ worker uploaded');

  // 5) telegram webhook
  const url = `https://${NAME}.${sub}.workers.dev`;
  for (let i = 0; i < 6; i++) {
    await sleep(4000);
    try { const r = await fetch(`${url}/setup/${WH}`).then((x) => x.json()); if (r.webhook?.ok) { console.log('✔ webhook set'); break; } console.log('…', JSON.stringify(r).slice(0, 120)); } catch (e) { console.log('… waiting', e.message); }
  }
  console.log('\n🎉 Done\nURL:', url, '\nWH_SECRET:', WH, '\nNow send /start to your bot in Telegram');
})().catch((e) => { console.log('❌', e.message); process.exit(1); });
