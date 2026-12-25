// Browser test: the real mini app in Chromium talking to the real worker code (fake D1/Telegram/Cloudflare). Usage: node test/ui.mjs [srcDir] [--shots dir] [--slow]
import { setup, t, done } from './harness.mjs';
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const args = process.argv.slice(2), srcDir = args.find((a) => !a.startsWith('--')) || 'src';
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null, slow = args.includes('--slow');
export const H = await setup(srcDir);
export async function open(uid, { lang = 'en', slowNet = false, width = 390, height = 800, scheme = 'dark' } = {}) {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: scheme, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const init = H.initData(uid);
  await page.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.Telegram={WebApp:{initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:${uid},first_name:'U${uid}',username:'u${uid}',language_code:'${lang}'}},ready(){},expand(){},close(){},setHeaderColor(){},setBackgroundColor(){},HapticFeedback:{impactOccurred(){},notificationOccurred(){}},openLink(u){window.__opened=u},openTelegramLink(u){window.__opened=u},showConfirm(m,cb){cb&&cb(true)},showAlert(m,cb){cb&&cb()},colorScheme:'${scheme}',themeParams:{},platform:'android',version:'7.0',isVersionAtLeast(){return true},MainButton:{hide(){},show(){},setParams(){},onClick(){}},BackButton:{hide(){},show(){},onClick(){},offClick(){}},onEvent(){},offEvent(){},sendData(){},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},CloudStorage:{getItem(k,cb){cb(null,'')},setItem(k,v,cb){cb&&cb(null,true)}}}};` }));
  await page.route('https://bot.test/**', async (route) => {
    const rq = route.request(); const u = new URL(rq.url()); reqs.push(u.pathname + ' ' + (rq.postData() || '').length);
    const r = await H.W.fetch(new Request(rq.url(), { method: rq.method(), headers: rq.headers(), body: rq.method() === 'POST' ? rq.postData() : undefined }), H.env, H.ctx); await H.flush();
    const h = {}; r.headers.forEach((v, k) => (h[k] = v)); await route.fulfill({ status: r.status, headers: h, body: Buffer.from(await r.arrayBuffer()) });
  });
  let cdp = null; if (slowNet) { cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 200 * 1024 / 8 }); }
  return { browser, ctx, page, errs, reqs, cdp };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const s = await open(2); const { page, errs } = s;
  await page.goto('https://bot.test/app'); await page.waitForTimeout(1500);
  t('mini app opens without errors', errs.length === 0, errs);
  t('has tabs', (await page.locator('nav button, .tabs button, .tb button').count()) > 0);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: shots + '/home.png' }); }
  await s.browser.close(); done();
}
