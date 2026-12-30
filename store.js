'use strict';
// حفظ البيانات في ملف على الجهاز + نسخ احتياطية. من غير اعتماد على Electron عشان يتختبر لوحده.
const fs = require('fs');
const path = require('path');
const pad = n => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
const valid = s => { try { const o = JSON.parse(s); return !!(o && typeof o === 'object' && o.settings); } catch (e) { return false; } };
const readIf = f => { try { return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; } catch (e) { return ''; } };

function createStore(dir, { keep = 60, delay = 200 } = {}) {
  const file = path.join(dir, 'azcam-data.json'), bdir = path.join(dir, 'Backups');
  fs.mkdirSync(bdir, { recursive: true });
  let pending = null, timer = null, lastError = '';
  const list = () => fs.readdirSync(bdir).filter(f => /^azcam-backup-.*\.json$/.test(f)).sort();

  // لو الملف الأساسي تالف (كهربا قطعت مثلًا) نرجع لآخر نسخة سليمة، ونحتفظ بالتالف
  function load() {
    const main = readIf(file);
    if (main && valid(main)) return { data: main, from: 'main' };
    if (fs.existsSync(file)) { try { fs.copyFileSync(file, path.join(dir, `azcam-damaged-${stamp()}.json`)); } catch (e) { } }
    const prev = readIf(file + '.prev'); if (valid(prev)) return { data: prev, from: 'prev' };
    for (const f of list().reverse()) { const b = readIf(path.join(bdir, f)); if (valid(b)) return { data: b, from: f }; }
    return { data: '', from: fs.existsSync(file) ? 'damaged' : 'new' };
  }
  // كتابة آمنة: ملف مؤقت يتثبّت على الهارد وبعدها يحل محل الأصلي مرة واحدة. وبعده نسخة مطابقة، فلو واحد تلف التاني سليم
  function put(f, json) {
    const tmp = f + '.tmp', fd = fs.openSync(tmp, 'w');
    try { fs.writeFileSync(fd, json, 'utf8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, f);
  }
  function write(json) { put(file, json); try { put(file + '.prev', json); } catch (e) { } }
  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (pending === null) return true;
    try { write(pending); pending = null; lastError = ''; return true; } catch (e) { lastError = String(e.message || e); return false; }
  }
  function save(json, onError) {
    if (!valid(json)) { if (onError) onError('invalid'); return; }
    pending = json; if (timer) clearTimeout(timer);
    timer = setTimeout(() => { if (!flush() && onError) onError(lastError); }, delay);
  }
  function backup(reason = 'manual') {
    if (!flush() || !fs.existsSync(file)) return { ok: false, message: lastError };
    const name = `azcam-backup-${stamp()}-${String(reason).replace(/[^a-z0-9-]/gi, '')}.json`;
    fs.copyFileSync(file, path.join(bdir, name));
    const all = list(); while (all.length > keep) { try { fs.unlinkSync(path.join(bdir, all.shift())); } catch (e) { break; } }
    return { ok: true, name };
  }
  const backups = () => list().reverse().map(name => { const s = fs.statSync(path.join(bdir, name)); return { name, time: s.mtimeMs, size: s.size }; });
  function readBackup(name) { return list().includes(name) ? readIf(path.join(bdir, name)) : ''; }
  // نسخة تلقائية مرة كل يوم
  function daily() { const l = backups()[0]; if (fs.existsSync(file) && (!l || stamp(new Date(l.time)).slice(0, 10) !== stamp().slice(0, 10))) return backup('auto'); return { ok: false }; }
  const info = () => { const b = backups(); let size = 0; try { size = fs.statSync(file).size; } catch (e) { } return { dir, size, count: b.length, last: b[0] ? b[0].time : 0 }; };
  return { dir, file, bdir, load, save, flush, backup, backups, readBackup, daily, info };
}
module.exports = { createStore, valid };
