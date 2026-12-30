'use strict';
// يشغّل البرنامج الحقيقي ويتأكد من الحفظ والاسترجاع بعد القفل، وتلف الملف، والنسخ
const { _electron: el } = require('playwright-core'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), http = require('http');
const root = path.join(__dirname, '..'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'azcam-app-')), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'azcam-prof-'));
const exe = process.env.AZCAM_EXE; let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('ok', m); };
const start = async (env = {}) => { const a = await el.launch({ ...(exe ? { executablePath: exe } : {}), args: [...(exe ? [] : [root]), '--no-sandbox', '--user-data-dir=' + prof], env: { ...process.env, AZCAM_DATA: data, AZCAM_TEST: '1', ...env } }); const w = await a.firstWindow(); await w.waitForSelector('#view h1'); return [a, w]; };
(async () => {
  let [a, w] = await start(); const errs = []; w.on('pageerror', e => errs.push(String(e)));
  ok(await w.evaluate(() => !!window.desktop && typeof require === 'undefined'), 'bridge on, node off'); ok(await w.evaluate(() => DB.customers.length === 0 && DB.settings.shop === ''), 'starts empty');
  await w.click('.steps button >> nth=0'); await w.fill('[name=shop]', 'محل تجربة'); await w.click('[data-ok]'); await w.waitForTimeout(100); ok(await w.innerText('#shopname') === 'محل تجربة', 'shop name');
  await w.evaluate(() => { location.hash = '#/customers'; }); await w.click('#view [data-act=newCustomer]'); await w.fill('[name=name]', 'عميل محفوظ'); await w.fill('[name=phone]', '0100'); await w.click('[data-ok]'); await w.waitForTimeout(50); await a.close();
  ok(JSON.parse(fs.readFileSync(path.join(data, 'azcam-data.json'), 'utf8')).customers.length === 1, 'written to disk on close');
  [a, w] = await start(); ok(await w.evaluate(() => DB.customers[0].name) === 'عميل محفوظ', 'data survives restart'); ok((await w.evaluate(() => desktop.backups())).length === 1, 'daily backup taken');
  await w.evaluate(() => { location.hash = '#/settings'; }); await w.waitForTimeout(200); ok((await w.innerText('#dinfo')).includes('محفوظ 1 نسخة'), 'settings show backup'); ok((await w.innerText('#view')).includes(require('../package.json').version), 'version shown');
  if (process.env.SHOT) await w.screenshot({ path: process.env.SHOT });
  await w.click('[data-act=wipe]'); await w.fill('[name=x]', 'مسح'); await w.click('[data-ok]'); await w.waitForTimeout(150); ok(await w.evaluate(() => DB.customers.length) === 0, 'wiped');
  await w.evaluate(() => { location.hash = '#/settings'; }); await w.click('[data-act=pickBackup]'); await w.click('.bks [data-b] >> nth=0'); await w.locator('.modal-bg').last().locator('[data-ok]').click(); await w.waitForTimeout(150); ok(await w.evaluate(() => DB.customers.length) === 1, 'restored from auto backup');
  // قفل البرنامج ونموذج مفتوح
  await w.evaluate(() => { location.hash = '#/customers'; }); await w.click('#view [data-act=newCustomer]'); await w.fill('[name=name]', 'نص'); await Promise.race([a.close(), new Promise((_, j) => setTimeout(() => j(new Error('close hangs with open form')), 8000))]); ok(true, 'closes with an open form');
  fs.writeFileSync(path.join(data, 'azcam-data.json'), '{"v":1,"cust'); [a, w] = await start(); await w.waitForSelector('.modal'); ok(await w.evaluate(() => DB.customers.length) === 1, 'recovers from a damaged file'); await a.close();
  // كل صفحة وكل زر جوه البرنامج نفسه (Chromium بتاع Electron أقدم من Chrome)
  [a, w] = await start(); w.on('pageerror', e => errs.push(String(e))); w.on('console', m => m.type() === 'error' && errs.push(m.text())); const fix = fs.readFileSync(path.join(__dirname, 'fixture.json'), 'utf8');
  const res = await w.evaluate(async fix => {
    const reset = () => { document.querySelectorAll('.modal-bg,.toast').forEach(x => x.remove()); DB = normalize(JSON.parse(fix)); }, bad = [], seen = new Set(), wait = ms => new Promise(r => setTimeout(r, ms)); let modals = 0; reset();
    const routes = [...Object.keys(PAGES), 'attendance?v=month', ...['jobs', 'invoices', 'customers', 'employees', 'products', 'suppliers', 'purchases', 'quotes', 'contracts', 'tickets', 'devices'].flatMap(k => DB[k].slice(0, 2).map(x => k + '/' + x.id))];
    const show = r => { history.replaceState(null, '', '#/' + r); render(); };
    for (const r of routes) { reset(); show(r); const t = document.querySelector('#view').innerText; if (/حدث خطأ|undefined|NaN|غير موجود/.test(t)) bad.push(r);
      for (let i = 0; i < 400; i++) { reset(); show(r); const b = [...document.querySelectorAll('#view [data-act]')].filter(e => !['importDB', 'exportDB', 'dataFolder', 'print', 'theme'].includes(e.dataset.act))[i]; if (!b) break; const k = r.split('/')[0] + b.dataset.act + (b.dataset.type || '') + (b.dataset.s || ''); if (seen.has(k)) continue; seen.add(k); b.click(); await wait(2); const m = topModal(); if (m) { modals++; if (/undefined|NaN/.test(m.innerText)) bad.push(k); } } }
    reset(); show('dashboard'); return { bad, routes: routes.length, buttons: seen.size, modals };
  }, fix); console.log(res); ok(!res.bad.length && res.buttons > 100, `${res.routes} pages and ${res.buttons} buttons inside the app`);
  if (process.env.SHOT) for (const r of ['dashboard', 'jobs/J-1001', 'attendance', 'payroll']) { await w.evaluate(r => { history.replaceState(null, '', '#/' + r); render(); }, r); await w.waitForTimeout(150); await w.screenshot({ path: process.env.SHOT.replace('.png', '-' + r.split('/')[0] + '.png') }); }
  const pdf = await a.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.printToPDF({ pageSize: 'A4', printBackground: true })).length); ok(pdf > 5000, 'pdf export works'); await a.close();
  // إشعار التحديث (من غير تثبيت)
  const srv = http.createServer((q, r) => { if (/\.yml/.test(q.url)) r.end('version: 9.9.9\nfiles:\n  - url: x.exe\n    sha512: abc\n    size: 5\npath: x.exe\nsha512: abc\nreleaseDate: 2026-12-30T00:00:00.000Z\nreleaseNotes: |\n  - تجربة ملاحظات\n'); else { r.statusCode = 404; r.end(); } }).listen(0);
  [a, w] = await start({ ...(process.platform === 'linux' ? { APPIMAGE: '/tmp/x' } : {}), AZCAM_UPDATE_URL: 'http://127.0.0.1:' + srv.address().port }); await w.waitForSelector('.updb', { timeout: 15000 }); ok((await w.innerText('.updb')).includes('9.9.9'), 'update bar appears'); await w.click('[data-act=updNotes]'); ok((await w.innerText('.modal')).includes('تجربة ملاحظات'), 'release notes shown'); if (process.env.SHOT) await w.screenshot({ path: process.env.SHOT.replace('.png', '-upd.png') });
  await w.click('.modal [data-close]'); await w.click('[data-act=updGo]'); await w.waitForSelector('.toast.err'); ok(await w.locator('[data-act=updGo]').count() === 1, 'failed download can be retried'); await a.close(); srv.close();
  ok(!errs.length, 'no page errors ' + errs.join()); console.log('desktop tests', n, 'passed'); process.exit(0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
