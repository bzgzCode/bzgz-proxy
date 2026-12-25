// How many D1 statements does one proxy report cost? (free plan: 100k row writes per day)
import { setup, t, done } from './harness.mjs';
const H = await setup(process.argv[2] || 'src');
await H.call(2, 'me', {});
const mk = await H.call(2, 'create', { names: ['A'], members: ['A'], token: 't'.repeat(30), account: 'a'.repeat(32) });
const p = (await H.call(2, 'proxies', {})).j.proxies[0];
const secret = H.sql('SELECT secret FROM proxies WHERE id=?', p.id)[0].secret;
const rep = async (o) => (await H.raw('/r', { method: 'POST', body: JSON.stringify({ p: p.id, k: secret, r: 20, b: 5e6, o }) })).status;
await rep(300); // first one stores the open time
H.stats.r = 0; H.stats.w = 0;
const N = 12; for (let i = 0; i < N; i++) { const s = await rep(300 + (i % 3) * 5); t('report accepted', s === 200, s); }
console.log(`per report: ${(H.stats.r / N).toFixed(1)} D1 reads, ${(H.stats.w / N).toFixed(1)} D1 writes`);
done();
