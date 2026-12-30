'use strict';
// يثبّت إصدار قديم ويتأكد إنه بيشوف آخر إصدار منشور على GitHub وبينزّله، زي ما هيحصل عند العميل بالظبط
const { _electron: el } = require('playwright-core'); const { execFileSync, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const oldExe = path.resolve('dist-old', fs.readdirSync('dist-old').find(f => /^AZCam-Setup-.*\.exe$/.test(f))), dir = 'C:\\azcam-gh', exe = path.join(dir, 'AZ Cam.exe'), want = process.argv[2];
(async () => {
  execFileSync(oldExe, ['/S', '/D=' + dir]); for (let i = 0; i < 60 && !fs.existsSync(exe); i++) await new Promise(r => setTimeout(r, 1000)); await new Promise(r => setTimeout(r, 3000));
  const env = { ...process.env, AZCAM_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'azcam-gh-')), AZCAM_TEST: '1' }; delete env.AZCAM_UPDATE_URL; delete env.GH_TOKEN; delete env.GITHUB_TOKEN;
  const a = await el.launch({ executablePath: exe, env }), w = await a.firstWindow(); await w.waitForSelector('[data-act=updGo]', { timeout: 60000 }); const t = await w.innerText('.updb'); console.log('notice:', t.replace(/\s+/g, ' ')); if (!t.includes(want)) throw new Error('expected ' + want);
  await w.click('[data-act=updGo]'); await w.waitForSelector('[data-act=updInstall]', { timeout: 180000 }); console.log('GITHUB UPDATE TEST PASSED: ' + want + ' found and downloaded from GitHub'); await a.close(); process.exit(0);
})().catch(e => { console.error('GITHUB UPDATE TEST FAILED', e); try { execSync('taskkill /F /IM "AZ Cam.exe" /T'); } catch (x) { } process.exit(1); });
