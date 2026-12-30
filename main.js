'use strict';
// AZ Cam — Electron 22 (آخر إصدار بيدعم Windows 7 و8)
const { app, BrowserWindow, Menu, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { createStore } = require('./store');

app.setName('AZ Cam');
app.setAppUserModelId('com.aztech.azcam');
app.disableHardwareAcceleration(); // توافق مع كروت الشاشة القديمة
let win = null, store = null;
const send = m => { try { if (win && !win.isDestroyed()) win.webContents.send('msg', m); } catch (e) { } };

/* البيانات في Documents\AZCam-Data عشان التحديث أو إلغاء التثبيت ميمسحهاش */
function dataDir() {
  const c = [process.env.AZCAM_DATA, app.isPackaged ? null : path.join(__dirname, 'AZCam-Data')];
  try { c.push(path.join(app.getPath('documents'), 'AZCam-Data')); } catch (e) { }
  c.push(path.join(app.getPath('userData'), 'AZCam-Data'));
  for (const d of c.filter(Boolean)) { try { fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK); return d; } catch (e) { } }
  throw new Error('مفيش مكان ينفع نحفظ فيه البيانات');
}

function setupData() {
  store = createStore(dataDir());
  ipcMain.on('db:load', e => { e.returnValue = store.load(); });
  ipcMain.on('db:save', (e, json) => { if (typeof json === 'string') store.save(json, err => send({ type: 'saveError', message: err })); });
  ipcMain.on('db:backup', (e, reason) => { try { e.returnValue = store.backup(reason); } catch (x) { e.returnValue = { ok: false, message: String(x.message) }; } });
  ipcMain.handle('db:backups', () => store.backups());
  ipcMain.handle('db:readBackup', (e, n) => store.readBackup(String(n)));
  ipcMain.handle('db:folder', () => shell.openPath(store.dir));
  ipcMain.handle('db:info', () => store.info());
  ipcMain.handle('file:export', async (e, name, text) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: String(name), filters: [{ name: 'AZ Cam', extensions: ['json'] }] });
    if (r.canceled) return { ok: false }; try { fs.writeFileSync(r.filePath, String(text), 'utf8'); return { ok: true }; } catch (x) { return { ok: false, message: String(x.message) }; }
  });
  ipcMain.handle('page:print', () => new Promise(res => win.webContents.print({ printBackground: true }, (ok, why) => res({ ok, why }))));
  ipcMain.handle('page:pdf', async (e, name) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: String(name).replace(/[\\/:*?"<>|]/g, '-') + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled) return { ok: false };
    try { fs.writeFileSync(r.filePath, await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } })); shell.openPath(r.filePath); return { ok: true }; } catch (x) { return { ok: false, message: String(x.message) }; }
  });
  const day = () => { try { store.daily(); } catch (e) { } }; day(); setInterval(day, 3600 * 1000);
}

/* ===== التحديث التلقائي من GitHub Releases ===== */
let upd = null, busy = false;
const plain = n => (Array.isArray(n) ? n.map(x => x.note).join('\n') : String(n || '')).replace(/<li>/g, '- ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();
function why(e) {
  const s = String((e && e.message) || e || '');
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'update.log'), `[${new Date().toISOString()}] ${s.slice(0, 600)}\n`); } catch (x) { }
  if (/ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|net::|ERR_/i.test(s)) return 'مقدرناش نوصل للإنترنت. البرنامج شغال عادي، وجرّب التحديث بعدين.';
  if (/404|No published|latest\.yml/i.test(s)) return 'مفيش إصدار منشور لسه.';
  if (/sha512|checksum/i.test(s)) return 'ملف التحديث نزل ناقص. جرّب تاني.';
  return 'التحديث منفعش دلوقتي. جرّب بعد شوية.';
}
function setupUpdates() {
  ipcMain.handle('upd:check', async () => {
    if (!upd) return { ok: false, message: 'التحديث بيشتغل في النسخة المثبّتة بس.' };
    try { const r = await upd.checkForUpdates(), v = r && r.updateInfo.version; return { ok: true, available: newer(v), version: v }; } catch (e) { return { ok: false, message: why(e) }; }
  });
  ipcMain.handle('upd:download', async () => {
    if (!upd || busy) return { ok: false, message: 'التحديث بينزل بالفعل' }; busy = true;
    try { await upd.downloadUpdate(); return { ok: true }; } catch (e) { return { ok: false, message: why(e) }; } finally { busy = false; }
  });
  ipcMain.handle('upd:install', () => { const b = store.backup('before-update'); if (!b.ok && b.message) return { ok: false, message: 'منفعش ناخد نسخة احتياطية قبل التحديث: ' + b.message }; setImmediate(() => { win.destroy(); upd.quitAndInstall(true, true); }); return { ok: true }; });
  if (!app.isPackaged && !process.env.AZCAM_UPDATE_URL) return;
  ({ autoUpdater: upd } = require('electron-updater'));
  upd.autoDownload = false; upd.autoInstallOnAppQuit = false; upd.logger = null;
  if (process.env.AZCAM_UPDATE_URL) { upd.forceDevUpdateConfig = true; upd.setFeedURL({ provider: 'generic', url: process.env.AZCAM_UPDATE_URL }); } // للاختبار فقط
  upd.on('update-available', i => send({ type: 'updAvailable', version: i.version, notes: plain(i.releaseNotes) }));
  upd.on('download-progress', p => send({ type: 'updProgress', percent: Math.round(p.percent || 0) }));
  upd.on('update-downloaded', i => send({ type: 'updReady', version: i.version }));
  upd.on('error', e => why(e));
  const check = () => upd.checkForUpdates().catch(() => { });
  setTimeout(check, process.env.AZCAM_UPDATE_URL ? 500 : 12000); setInterval(check, 6 * 3600 * 1000);
}
function newer(v) { const a = String(v).split('.').map(Number), b = app.getVersion().split('.').map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); return false; }

function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1366, height: 820, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#f2f5f9', title: 'AZ Cam', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  // البرنامج محلي بالكامل: مفيش صفحة خارجية تتفتح جواه
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  win.webContents.on('render-process-gone', () => { if (win) win.reload(); });
  // قفل البرنامج وفيه نموذج متحفظش
  win.webContents.on('will-prevent-unload', e => { const r = process.env.AZCAM_TEST ? 0 : dialog.showMessageBoxSync(win, { type: 'question', buttons: ['اقفل من غير حفظ', 'ارجع للنموذج'], defaultId: 1, cancelId: 1, title: 'AZ Cam', message: 'فيه نموذج مفتوح وبياناته لسه متحفظتش.' }); if (r === 0) e.preventDefault(); });
  // تكبير وتصغير بالكيبورد
  win.webContents.on('before-input-event', (e, i) => { if (!i.control || i.type !== 'keyDown') return; const z = win.webContents, l = z.getZoomLevel(); if (i.key === '+' || i.key === '=') z.setZoomLevel(Math.min(3, l + 0.5)); else if (i.key === '-') z.setZoomLevel(Math.max(-2, l - 0.5)); else if (i.key === '0') z.setZoomLevel(0); });
  win.on('closed', () => { win = null; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    try { setupData(); } catch (e) { dialog.showErrorBox('AZ Cam', String(e.message)); return app.quit(); }
    setupUpdates(); createWindow();
  });
  app.on('before-quit', () => { if (store && !store.flush()) dialog.showErrorBox('AZ Cam', 'آخر تعديل متحفظش على الهارد. اتأكد إن فيه مساحة فاضية.'); });
  app.on('window-all-closed', () => app.quit());
}
