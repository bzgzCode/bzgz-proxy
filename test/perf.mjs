// Mini app load cost: bytes, requests and boot time with a 6x slower CPU (weak phone). Usage: node test/perf.mjs [srcDir]
import { open, H } from './ui.mjs'; import zlib from 'node:zlib'; import fs from 'node:fs';
const src = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'src';
const html = Buffer.from(await (await H.raw('/app')).arrayBuffer());
console.log(`/app as served: ${html.length} bytes raw, ${zlib.gzipSync(html, { level: 9 }).length} gzip, ${zlib.brotliCompressSync(html).length} brotli`);
const fsz = []; for (let i = 0; i < 2; i++) fsz.push((await (await H.raw('/f/' + i + '.woff2')).arrayBuffer()).byteLength); console.log('font files (only fetched when Persian text is shown):', fsz.join(' + '), 'bytes');
await H.call(2, 'me', {});
const rows = []; for (let i = 0; i < 6; i++) rows.push(['ra' + i]);
const mk = await H.call(2, 'create', { names: ['One', 'Two', 'Three', 'Four'], members: ['One', 'Two', 'Three', 'Four'], token: 't'.repeat(30), account: 'a'.repeat(32) }); console.log('create:', mk.s, mk.j && (mk.j.error || (mk.j.made || []).length));
const runs = [];
for (let i = 0; i < 5; i++) {
  const s = await open(2); const cdp = await s.ctx.newCDPSession(s.page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const t0 = Date.now(); await s.page.goto('https://bot.test/app', { waitUntil: 'commit' });
  await s.page.waitForFunction(() => document.body && document.body.innerText.length > 40, null, { timeout: 30000 }); const first = Date.now() - t0;
  await s.page.waitForFunction(() => document.querySelectorAll('.card, .pcard, .px').length > 2 || /Proxies|proxies/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {}); const ready = Date.now() - t0;
  const fcp = await s.page.evaluate(() => (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0);
  runs.push({ first, ready, fcp: Math.round(fcp), reqs: s.reqs.length, list: s.reqs.join(' | ') }); await s.browser.close();
}
const med = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[2];
console.log(`6x slower CPU, median of 5: first text ${med('first')} ms, FCP ${med('fcp')} ms, proxies shown ${med('ready')} ms, requests ${runs[0].reqs}`); console.log('requests:', runs[0].list);
process.exit(0);
