'use strict';
/* ===================== الخاص ببرنامج ويندوز ===================== */
const dt = ms => { const t = new Date(ms); return n_(isoOf(t)) + ' ' + n_(pad(t.getHours()) + ':' + pad(t.getMinutes())); };
const deskCards = () => card('البيانات والنسخ الاحتياطي', `<p style="margin-top:0">البيانات محفوظة على الجهاز ده، وبتتاخد نسخة تلقائية كل يوم. انقل نسخة على فلاشة أو درايف كل فترة، عشان لو الهارد عطل.</p><div id="dinfo" class="mut" style="margin-bottom:12px"></div><div class="row">${btn('نسخة على فلاشة', 'exportDB', {}, 's', 'dl')}${btn('استرجاع من نسخة', 'pickBackup', {}, '', 'refresh')}${btn('فتح مجلد البيانات', 'dataFolder', {}, '', 'box')}</div><input type="file" id="impf" accept=".json,application/json" data-chg="importDB" hidden>`)
  + card('البرنامج والتحديثات', kv([['الإصدار', n_(APP_VERSION)], ['الدعم الفني', 'AZ Tech ' + n_('01067655215')]]) + `<div class="row" style="margin-top:12px">${btn('البحث عن تحديث', 'updCheck', {}, '', 'refresh')}</div>`);
async function deskInfo() { const i = await DESK.info(), e = $('#dinfo'); if (e) e.innerHTML = `<bdi dir="ltr">${esc(i.dir)}</bdi><br>${i.last ? 'آخر نسخة تلقائية ' + dt(i.last) + '، ومحفوظ ' + i.count + ' نسخة' : 'لسه مفيش نسخ'}`; }
ACT.dataFolder = () => DESK.openFolder();
const BRS = { auto: 'يومية تلقائية', 'before-update': 'قبل تحديث', 'before-restore': 'قبل استرجاع', 'before-wipe': 'قبل مسح', manual: 'يدوية' };
ACT.pickBackup = async () => {
  const l = await DESK.backups();
  const bg = openModal('استرجاع من نسخة', `<div class="bks">${l.length ? l.map(b => { const k = b.name.replace(/^azcam-backup-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d-/, '').replace('.json', ''); return `<div><span>${dt(b.time)}</span><span class="mut">${BRS[k] || ''}</span><button type="button" class="btn sm" data-b="${esc(b.name)}">استرجاع</button></div>`; }).join('') : '<div class="empty">لسه مفيش نسخ على الجهاز</div>'}</div><button type="button" class="btn" data-file style="margin-top:12px">${ic('dl')}اختيار ملف من فلاشة</button>`, false);
  $$('[data-b]', bg).forEach(b => b.onclick = async () => restoreText(await DESK.readBackup(b.dataset.b)));
  $('[data-file]', bg).onclick = () => { closeModal(bg); $('#impf').click(); };
};
/* طباعة أو حفظ PDF */
function printDesk() {
  const t = document.title.split('|')[0].trim(), bg = openModal('طباعة', `<div class="row"><button type="button" class="btn p" data-p>${ic('print')}طباعة على الطابعة</button><button type="button" class="btn" data-f>${ic('file')}حفظ ملف PDF</button></div>`, false);
  const run = async f => { closeModal(bg); const r = await f(); if (!r.ok && (r.message || (r.why && !/cancel/i.test(r.why)))) toast('منفعش: ' + (r.message || 'اتأكد إن الطابعة متوصلة'), true); };
  $('[data-p]', bg).onclick = () => run(() => DESK.print()); $('[data-f]', bg).onclick = () => run(() => DESK.pdf(t));
}
/* شريط التحديث */
let UPD = null;
function drawUpd() {
  const e = $('#upd'); if (!UPD) { e.innerHTML = ''; return; } const v = n_(esc(UPD.version || ''));
  e.innerHTML = UPD.s === 'new' ? `<div class="updb"><b>إصدار جديد ${v}</b><span>${UPD.notes ? `<button class="lnkb" data-act="updNotes">إيه الجديد؟</button>` : ''}</span>${btn('تحديث الآن', 'updGo', {}, 's sm', 'dl')}${btn('بعدين', 'updLater', {}, 'sm')}</div>`
    : UPD.s === 'load' ? `<div class="updb"><b>التحديث بينزل</b><span>كمّل شغلك عادي</span><div class="bar"><i style="width:${UPD.p || 0}%"></i></div>${n_((UPD.p || 0) + '%')}</div>`
      : `<div class="updb"><b>الإصدار ${v} جاهز</b><span>البرنامج هيقفل ويفتح لوحده في أقل من دقيقة، وبياناتك زي ما هي</span>${btn('تثبيت وإعادة تشغيل', 'updInstall', {}, 's sm', 'refresh')}${btn('بعدين', 'updLater', {}, 'sm')}</div>`;
}
ACT.updNotes = () => openModal('الجديد في ' + UPD.version, `<div style="white-space:pre-wrap;line-height:1.9">${esc(UPD.notes)}</div>`, false);
ACT.updLater = () => { UPD = null; drawUpd(); };
ACT.updGo = async () => { UPD.s = 'load'; UPD.p = 0; drawUpd(); const r = await DESK.updDownload(); if (!r.ok) { UPD.s = 'new'; drawUpd(); toast(r.message, true); } };
ACT.updCheck = async () => { toast('بندوّر على تحديث...'); const r = await DESK.updCheck(); if (!r.ok) toast(r.message, true); else if (!r.available) toast('عندك أحدث إصدار'); };
ACT.updInstall = async () => { if (topModal()) return toast('احفظ النموذج المفتوح الأول', true); save(); const r = await DESK.updInstall(); if (!r.ok) toast(r.message, true); };
if (DESK) {
  DESK.on(x => {
    if (x.type === 'updAvailable') { if (!UPD || UPD.s === 'new') UPD = { s: 'new', version: x.version, notes: x.notes }; }
    else if (x.type === 'updProgress') { if (UPD && UPD.s === 'load') UPD.p = x.percent; } else if (x.type === 'updReady') UPD = { s: 'ready', version: x.version };
    else if (x.type === 'saveError') { SAVE_OK = false; return toast('آخر تعديل متحفظش على الهارد. اتأكد إن فيه مساحة فاضية', true); }
    drawUpd();
  });
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    if (LOADED === 'damaged') openModal('ملف البيانات تالف', '<p style="margin:0;line-height:1.9">الملف متقراش، ومفيش نسخة سليمة على الجهاز. الملف القديم محفوظ في مجلد البيانات. لو عندك نسخة على فلاشة استرجعها من الإعدادات قبل ما تسجّل أي حاجة.</p>', false);
    else if (LOADED && !['main', 'new'].includes(LOADED)) openModal('رجّعنا بياناتك من نسخة احتياطية', '<p style="margin:0;line-height:1.9">ملف البيانات كان تالف، غالبًا من قطع الكهربا، ففتحنا آخر نسخة سليمة. راجع آخر حاجة سجلتها.</p>', false);
  }, 300));
}
