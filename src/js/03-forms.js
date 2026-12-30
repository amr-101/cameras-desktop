/* ===================== النوافذ (تدعم نافذة فوق نافذة) ===================== */
function toast(msg, err) { $$('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', err ? 'alert' : 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), err ? 4500 : 2600); }
const topModal = () => $$('.modal-bg').pop() || null;
function closeModal(bg) { bg = bg || topModal(); if (bg) { const f = bg._from; bg.remove(); if (f && document.contains(f) && f.focus) f.focus(); } }
function closeAll() { $$('.modal-bg').forEach(x => x.remove()); }
function openModal(title, body, onOk, o = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg'; bg._from = document.activeElement;
  bg.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="mh">${esc(title)}<button type="button" data-close aria-label="إغلاق">${ic('x')}</button></div><form class="mb" novalidate autocomplete="off">${body}<button type="submit" hidden></button></form><div class="mf">${onOk === false ? '' : `<button type="button" class="btn p ${o.danger ? 'dang' : ''}" data-ok>${o.ok || 'حفظ'}</button>`}<button type="button" class="btn" data-close>${onOk === false ? 'إغلاق' : 'إلغاء'}</button>${o.foot || ''}</div></div>`;
  document.body.appendChild(bg);
  const shut = () => { closeModal(bg); if (o.onClose) o.onClose(); };
  bg._shut = () => bg._dirty && onOk !== false ? confirmBox('فيه بيانات كتبتها ولسه متحفظتش. نقفل من غير حفظ؟', () => { setTimeout(shut); }, 'اقفل من غير حفظ', true, 'بيانات متحفظتش') : shut();
  bg.addEventListener('input', () => { bg._dirty = true; });
  $$('[data-close]', bg).forEach(b => b.onclick = b.closest('.mh') ? bg._shut : shut);
  const go = () => {
    if (onOk === false || bg._busy) return; const f = $('form', bg); if (!f.checkValidity()) { const bad = $$('input,select,textarea', f).find(x => !x.checkValidity()); markBad(bad); return; }
    bg._busy = true; let r; try { r = onOk(bg); } catch (er) { console.error(er); toast('حدث خطأ: ' + er.message, true); r = false; } bg._busy = false;
    if (r !== false) closeModal(bg);
  };
  const ok = $('[data-ok]', bg); if (ok) ok.onclick = go;
  $('form', bg).onsubmit = e => { e.preventDefault(); go(); };
  if (o.onOpen) o.onOpen(bg);
  const first = $('.mb input:not([type=hidden]):not([type=date]):not([type=radio]):not([type=checkbox]),.mb select,.mb textarea', bg); if (first && window.innerWidth > 980) first.focus(); else { const c = $('[data-ok],[data-close]', bg); if (c) c.focus({ preventScroll: true }); }
  return bg;
}
/* رسالة خطأ تحت الحقل نفسه */
function markBad(el, msg) {
  if (!el) return false; const w = el.closest('.fld') || el.parentElement; $$('.ferr', w).forEach(x => x.remove());
  const v = el.validity, t = msg || (/date|month/.test(el.type) && !v.valueMissing ? 'راجع التاريخ، السنة مش مظبوطة' : v && v.valueMissing ? 'الحقل ده مطلوب' : v && v.rangeUnderflow ? 'أقل قيمة مسموحة ' + el.min : v && v.rangeOverflow ? 'أكبر قيمة مسموحة ' + el.max : 'القيمة غير صحيحة');
  const s = document.createElement('small'); s.className = 'ferr'; s.textContent = t; w.appendChild(s); el.classList.add('bad-in'); el.focus(); el.scrollIntoView({ block: 'center' });
  el.addEventListener('input', () => { s.remove(); el.classList.remove('bad-in'); }, { once: true }); el.addEventListener('change', () => { s.remove(); el.classList.remove('bad-in'); }, { once: true });
  return false;
}
const inp = (bg, n) => $(`[name="${n}"]`, bg);
const formData = bg => Object.fromEntries([...new FormData($('form', bg))].map(([k, v]) => [k, k === 'phone' || k === 'sn' || k === 'sns' ? toEn(v).trim() : v.trim()]));
/* اختيار بأزرار بدل قائمة: للاختيارات الثابتة في النظام */
const seg = (n, opts, v, attrs = '') => `<div class="seg" role="radiogroup">${opts.map(o => `<label><input type="radio" name="${n}" value="${esc(o[0])}" ${String(o[0]) === String(v) ? 'checked' : ''} ${attrs}><span>${esc(o[1])}</span></label>`).join('')}</div>`;
function fieldHtml(f) {
  const v = f.v == null ? '' : f.v; let i;
  if (f.t === 'list' || f.t === 'ent') i = selW(f);
  else if (f.t === 'seg') return `<div class="fld ${f.w || ''}" data-f="${f.n}"><span>${f.l}</span>${seg(f.n, f.opts, v)}${f.hint ? `<small>${f.hint}</small>` : ''}</div>`;
  else if (f.t === 'html') return `<div class="${f.w || 'full'}" data-f="${f.n || ''}">${f.html}</div>`;
  else if (f.t === 'textarea') i = `<textarea name="${f.n}" rows="${f.rows || 3}" ${f.req ? 'required' : ''}>${esc(v)}</textarea>`;
  else i = `<input name="${f.n}" type="${f.t || 'text'}" value="${esc(v)}" ${f.req ? 'required' : ''} ${f.t === 'number' ? `step="${f.step || 'any'}" inputmode="decimal"` : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.t === 'date' ? 'min="2015-01-01" max="2060-12-31"' : f.t === 'month' ? 'min="2015-01" max="2060-12" pattern="20[1-6][0-9]-(0[1-9]|1[0-2])" placeholder="2026-12"' : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}>`;
  return `<label class="fld ${f.w || ''}" data-f="${f.n}"><span>${f.l}${f.req ? ' <em>*</em>' : ''}</span>${i}${f.hint ? `<small>${f.hint}</small>` : ''}</label>`;
}
const fieldsHtml = fs => `<div class="fgrid">${fs.filter(Boolean).map(fieldHtml).join('')}</div>`;
const formModal = (title, fields, onSave, o = {}) => openModal(title, fieldsHtml(fields), bg => onSave(formData(bg), bg), o);
const confirmBox = (msg, onYes, label = 'تأكيد', danger = false, title = 'تأكيد') => openModal(title, `<p style="margin:0;line-height:1.9">${msg}</p>`, () => onYes(), { ok: label, danger });
const rerender = () => { save(); render._keep = true; render(); };
const go = h => { save(); if (location.hash === '#/' + h) render(); else location.hash = '#/' + h; };

/* ===================== القوائم المنسدلة: آخر اختيار دايمًا إضافة جديد ===================== */
const LISTS = {
  custType: ['أنواع العملاء', () => DB.customers.map(x => [x, 'type'])],
  custSrc: ['مصادر العملاء', () => DB.customers.map(x => [x, 'src'])],
  payMethod: ['طرق الدفع', () => [...DB.invoices.flatMap(i => i.payments), ...DB.jobs.flatMap(j => [...j.receipts, ...Object.values(j.pay)]), ...DB.contracts.flatMap(k => k.payments), ...DB.purchases.flatMap(p => p.payments), ...DB.expenses, ...DB.payroll, ...DB.advances, ...DB.manual].map(x => [x, 'method'])],
  expCat: ['بنود المصروفات', () => DB.expenses.map(x => [x, 'cat'])],
  prodCat: ['تصنيفات الأصناف', () => DB.products.map(x => [x, 'cat'])],
  brand: ['الماركات', () => DB.products.map(x => [x, 'brand'])],
  unit: ['الوحدات', () => DB.products.map(x => [x, 'unit'])],
  jobType: ['أنواع أوامر الشغل', () => DB.jobs.map(x => [x, 'type'])],
  prio: ['الأولويات', () => [...DB.jobs, ...DB.tickets].map(x => [x, 'prio'])],
  role: ['الوظائف', () => DB.employees.map(x => [x, 'role'])],
  terms: ['شروط السداد', () => DB.suppliers.map(x => [x, 'terms'])],
  ticketType: ['أنواع التذاكر', () => DB.tickets.map(x => [x, 'type'])],
  moveReason: ['أسباب تسوية المخزون', () => DB.moves.map(x => [x, 'reason'])],
};
const LOCKED = { expCat: ['إيجار'] };
const ENTS = {
  customer: ['عميل', () => DB.customers, x => x.name + (x.phone ? ' — ' + x.phone : '')],
  site: ['موقع', c => (by(DB.customers, c) || { sites: [] }).sites, x => x.name],
  employee: ['موظف', () => DB.employees.filter(e => e.active), x => x.name + ' — ' + x.role],
  supplier: ['مورد', () => DB.suppliers, x => x.name],
  product: ['صنف', (c) => DB.products.filter(p => c === 'buy' ? p.track !== 'service' : c === 'stock' ? p.track !== 'service' : true), (x, c) => x.name + (x.track === 'service' ? '' : ` (${fmt(stockOf(x))} ${x.unit})`)],
  job: ['أمر شغل', () => DB.jobs.slice().reverse(), x => x.id + ' — ' + x.title],
  device: ['جهاز', c => DB.devices.filter(d => d.customerId === c), x => x.sn + ' — ' + ((by(DB.products, x.pid) || {}).name || '')],
};
const NEW = '__new';
/* f: {n, t:'list'|'ent', k:مفتاح, v, req, ctx, none:'نص الاختيار الفارغ', noEdit} */
function selOpts(f) {
  let o; if (f.t === 'list') { o = DB.lists[f.k].filter(x => !(f.skip || []).includes(x)).map(x => [x, x]); if (f.v && !o.some(x => x[0] === f.v)) o.unshift([f.v, f.v]); if (f.none != null) o.unshift(['', f.none]); }
  else { o = ENTS[f.k][1](f.ctx).map(x => [x.id, ENTS[f.k][2](x, f.ctx)]); if (f.v && !o.some(x => x[0] === f.v)) { const all = { customer: 'customers', employee: 'employees', supplier: 'suppliers', product: 'products', job: 'jobs', invoice: 'invoices', purchase: 'purchases' }[f.k], x = all && by(DB[all], f.v); if (x) o.unshift([x.id, ENTS[f.k][2](x)]); } o.unshift(['', f.none != null ? f.none : '— اختر —']); }
  return o.map(x => `<option value="${esc(x[0])}" ${String(x[0]) === String(f.v == null ? (f.t === 'list' && f.none == null ? o[0][0] : '') : f.v) ? 'selected' : ''}>${esc(x[1])}</option>`).join('') + `<option value="${NEW}">＋ إضافة ${f.t === 'list' ? 'جديد' : ENTS[f.k][0] + ' جديد'}...</option>`;
}
const selW = f => `<span class="selw"><select name="${f.n}" data-sel="${f.t}:${f.k}" data-ctx="${esc(f.ctx || '')}" data-none="${f.none != null ? esc(f.none) : ''}" data-hasnone="${f.none != null ? 1 : ''}" data-skip="${esc((f.skip || []).join('|'))}" data-prev="${esc(f.v == null ? (f.t === 'list' && f.none == null ? DB.lists[f.k].filter(x => !(f.skip || []).includes(x))[0] : '') : f.v)}" ${f.req ? 'required' : ''} ${f.attrs || ''}>${selOpts(f)}</select><button type="button" class="ib" data-act="selEdit" title="${f.t === 'list' ? 'تعديل أو حذف من القائمة' : 'تعديل أو حذف المختار'}" aria-label="تعديل القائمة">${ic('edit')}</button></span>`;
const selF = s => { const [t, k] = s.dataset.sel.split(':'); return { t, k, ctx: s.dataset.ctx || undefined, none: s.dataset.hasnone ? s.dataset.none : null, skip: s.dataset.skip ? s.dataset.skip.split('|') : [] }; };
function refreshSel(s, v) { s.innerHTML = selOpts({ ...selF(s), v }); if (v != null) s.value = v; if (s.selectedIndex < 0 || s.value === NEW) s.selectedIndex = 0; s.dataset.prev = s.value; }
const refreshAll = (key, skip) => $$(`select[data-sel="${key}"]`).forEach(s => { if (s !== skip) refreshSel(s, s.value === NEW ? s.dataset.prev : s.value); });
function setSelCtx(s, ctx, v) { if (!s) return; s.dataset.ctx = ctx || ''; const o = ENTS[selF(s).k][1](ctx); refreshSel(s, v != null ? v : o.length === 1 && selF(s).k === 'site' ? o[0].id : ''); }
function pickNew(s) {
  const f = selF(s), prev = s.dataset.prev || ''; s.value = prev; if (s.selectedIndex < 0) s.selectedIndex = 0;
  const done = v => { refreshSel(s, v); refreshAll(s.dataset.sel, s); s.dispatchEvent(new Event('change', { bubbles: true })); };
  if (f.t === 'list') {
    formModal('إضافة إلى ' + LISTS[f.k][0], [{ n: 'x', l: 'الاسم الجديد', req: 1, w: 'full' }], (o, bg) => { if (DB.lists[f.k].includes(o.x)) return markBad(inp(bg, 'x'), 'موجود في القائمة بالفعل'); DB.lists[f.k].push(o.x); if (f.k === 'jobType') DB.checklists[o.x] = []; save(); done(o.x); toast('تمت الإضافة'); }, { ok: 'إضافة' });
  } else {
    if (f.k === 'site' && !f.ctx) return toast('اختار العميل الأول', true);
    FORMS[f.k](null, r => done(r.id), f.ctx ? { ctx: f.ctx } : {});
  }
}
ACT.selEdit = (ds, el) => {
  const s = $('select', el.parentElement), f = selF(s);
  if (f.t === 'list') return listManager(f.k, () => refreshAll(s.dataset.sel));
  if (!s.value) return toast('اختار من القائمة الأول وبعدين اضغط تعديل', true);
  const r = ENTS[f.k][1](f.ctx).find(x => x.id === s.value); if (!r) return;
  FORMS[f.k](r, () => { refreshAll(s.dataset.sel); s.dispatchEvent(new Event('change', { bubbles: true })); }, { ctx: f.ctx, onDel: () => { refreshAll(s.dataset.sel); s.dispatchEvent(new Event('change', { bubbles: true })); } });
};
const listUse = (k, v) => LISTS[k][1]().filter(([o, p]) => o[p] === v);
function listManager(k, after) {
  const draw = () => DB.lists[k].map((v, i) => { const u = listUse(k, v).length, lock = (LOCKED[k] || []).includes(v); return `<div class="lm"><input value="${esc(v)}" data-i="${i}" aria-label="اسم البند" ${lock ? 'disabled title="بند أساسي في النظام"' : ''}><span class="mut">${u ? 'مستخدم ' + u : ''}</span>${lock ? '<span class="mut">أساسي</span>' : `<button type="button" class="ib d" data-rm="${i}" title="حذف" aria-label="حذف">${ic('trash')}</button>`}</div>`; }).join('');
  const bg = openModal(LISTS[k][0], `<p class="mut" style="margin:0 0 10px">غيّر الاسم مباشرة وهيتغير في كل السجلات القديمة.</p><div class="lms"></div><div class="lm add"><input class="nw" placeholder="اكتب بند جديد" aria-label="بند جديد"><button type="button" class="btn s sm" data-ad>${ic('plus')}إضافة</button></div>`, false, { onClose: after });
  const box = $('.lms', bg), re = () => { box.innerHTML = draw(); save(); if (after) after(); };
  const add = () => { const i = $('.nw', bg), v = i.value.trim(); if (!v) return i.focus(); if (DB.lists[k].includes(v)) return toast('موجود بالفعل', true); DB.lists[k].push(v); if (k === 'jobType') DB.checklists[v] = []; i.value = ''; re(); i.focus(); };
  $('[data-ad]', bg).onclick = add; $('.nw', bg).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  box.onchange = e => {
    const i = +e.target.dataset.i, old = DB.lists[k][i], v = e.target.value.trim(); if (v === old) return;
    if (!v || DB.lists[k].includes(v)) { toast(v ? 'الاسم موجود بالفعل' : 'الاسم مينفعش يكون فاضي', true); e.target.value = old; return; }
    listUse(k, old).forEach(([o, p]) => o[p] = v); DB.lists[k][i] = v; if (k === 'jobType') { DB.checklists[v] = DB.checklists[old] || []; delete DB.checklists[old]; } re(); toast('تم التعديل');
  };
  box.onclick = e => {
    const b = e.target.closest('[data-rm]'); if (!b) return; const i = +b.dataset.rm, v = DB.lists[k][i], u = listUse(k, v), rest = DB.lists[k].filter(x => x !== v);
    if (!rest.length) return toast('لازم يفضل بند واحد على الأقل', true);
    const rm = to => { if (to) u.forEach(([o, p]) => o[p] = to); DB.lists[k] = rest; if (k === 'jobType') delete DB.checklists[v]; re(); toast('تم الحذف'); };
    if (!u.length) return confirmBox(`حذف «${esc(v)}» من القائمة؟`, () => rm(), 'حذف', true);
    openModal('حذف ' + v, `<p style="margin:0 0 10px">«${esc(v)}» مستخدم في ${u.length} سجل. ننقلهم على إيه؟</p>${seg('to', rest.map(x => [x, x]), rest[0])}`, m => rm(formData(m).to), { ok: 'نقل وحذف', danger: true });
  };
  re(); return bg;
}

/* ===================== محرر البنود: فواتير وعروض ومشتريات ===================== */
const leRow = (mode, l = {}) => {
  const p = l.pid && by(DB.products, l.pid);
  return `<div class="le-r"><div class="le-p">${selW({ n: 'pid', t: 'ent', k: 'product', v: l.pid || '', ctx: mode === 'buy' ? 'buy' : undefined, none: '— اختر الصنف —', attrs: 'aria-label="الصنف"' })}</div><input name="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="الكمية" aria-label="الكمية" value="${l.qty || ''}"><input name="price" type="number" min="0" step="any" inputmode="decimal" placeholder="${mode === 'buy' ? 'التكلفة' : 'السعر'}" aria-label="${mode === 'buy' ? 'التكلفة' : 'السعر'}" value="${l.price != null ? l.price : ''}"><b class="le-t num">0</b><button type="button" class="ib d" data-act="leDel" title="حذف البند" aria-label="حذف البند">${ic('trash')}</button>${mode === 'quote' ? '' : `<input name="sns" class="le-s" placeholder="السيريالات (اختياري) افصل بينها بمسافة أو فاصلة" aria-label="السيريالات" value="${esc((l.serials || []).join(' '))}" ${p && p.track === 'serial' ? '' : 'hidden'}>`}</div>`;
};
const linesEd = (mode, lines = []) => `<div class="le full" data-mode="${mode}"><div class="le-h"><span>الصنف</span><span>الكمية</span><span>${mode === 'buy' ? 'تكلفة الوحدة' : 'سعر الوحدة'}</span><span>الإجمالي</span><span></span></div><div class="le-b">${(lines.length ? lines : [{}]).map(l => leRow(mode, l)).join('')}</div><button type="button" class="btn sm" data-act="leAdd">${ic('plus')}بند جديد</button></div>`;
const readLines = root => $$('.le-r', root).map(r => ({ r, pid: $('[name=pid]', r).value, qty: +$('[name=qty]', r).value || 0, price: +$('[name=price]', r).value || 0, serials: $('[name=sns]', r) && !$('[name=sns]', r).hidden ? $('[name=sns]', r).value.replace(/[٠-٩]/g, toEn).split(/[\s,،]+/).filter(Boolean) : [] })).filter(l => l.pid);
function leCalc(le) { $$('.le-r', le).forEach(r => $('.le-t', r).textContent = fmt((+$('[name=qty]', r).value || 0) * (+$('[name=price]', r).value || 0))); const bg = le.closest('.modal-bg'); if (bg && bg._calc) bg._calc(); }
ACT.leAdd = (ds, el) => { const le = el.closest('.le'); $('.le-b', le).insertAdjacentHTML('beforeend', leRow(le.dataset.mode)); const s = $$('select', le).pop(); s.focus(); };
ACT.leDel = (ds, el) => { const le = el.closest('.le'), r = el.closest('.le-r'); if ($$('.le-r', le).length === 1) r.outerHTML = leRow(le.dataset.mode); else r.remove(); leCalc(le); };
/* يتأكد إن البنود سليمة، ويرجع false مع رسالة عند أول غلطة */
function checkLines(L) {
  if (!L.length) { toast('أضف بند واحد على الأقل واختار الصنف', true); return false; }
  const seen = new Set();
  for (const l of L) {
    const p = by(DB.products, l.pid); if (!(l.qty > 0)) return markBad($('[name=qty]', l.r), 'اكتب الكمية');
    if (p.track === 'serial' && !Number.isInteger(l.qty)) return markBad($('[name=qty]', l.r), 'لازم رقم صحيح');
    if (l.serials.length > l.qty) return markBad($('[name=sns]', l.r), 'عدد السيريالات أكبر من الكمية');
    for (const s of l.serials) { if (seen.has(s)) return markBad($('[name=sns]', l.r), 'السيريال ' + s + ' مكرر'); seen.add(s); }
  }
  return true;
}

/* ===================== المسارات ===================== */
const PAGES = {}, FORMS = {}, DELS = {};
const NAV = [
  ['الرئيسية', [['dashboard', 'لوحة التحكم', 'dash']]],
  ['الميدان والخدمة', [['jobs', 'أوامر الشغل والزيارات', 'tool'], ['devices', 'الأجهزة والضمان', 'camera'], ['tickets', 'التذاكر', 'life'], ['contracts', 'عقود الصيانة', 'refresh']]],
  ['المبيعات', [['customers', 'العملاء', 'users'], ['quotes', 'عروض الأسعار', 'quote'], ['invoices', 'الفواتير', 'file']]],
  ['المخزون والمشتريات', [['products', 'الأصناف والمخزون', 'box'], ['suppliers', 'الموردون', 'truck'], ['purchases', 'أوامر الشراء', 'cart']]],
  ['الموظفون', [['employees', 'الموظفون', 'user'], ['attendance', 'الحضور والانصراف', 'clock'], ['payroll', 'كشف المرتبات', 'coins'], ['advances', 'السلف', 'wallet']]],
  ['المالية', [['expenses', 'المصروفات', 'receipt'], ['rent', 'الإيجارات', 'home'], ['treasury', 'الخزينة', 'cash'], ['reports', 'التقارير', 'chart']]],
  ['النظام', [['settings', 'الإعدادات', 'gear']]],
];
const TITLES = {}; NAV.forEach(g => g[1].forEach(i => TITLES[i[0]] = i[1]));
const isToday = j => j.date <= TODAY && addDays(j.date, j.days - 1) >= TODAY && !DONE.includes(j.status) && j.status !== CANCEL;
const isLate = j => addDays(j.date, j.days - 1) < TODAY && !DONE.includes(j.status) && j.status !== CANCEL;
const lateRents = () => DB.rentals.flatMap(r => rentMonths(r).map(ym => ({ r, ym, s: rentStatus(r, ym) }))).filter(x => !x.s.paid && x.s.late > 0);
function navBadges() { return { jobs: DB.jobs.filter(j => isToday(j) || isLate(j)).length, tickets: DB.tickets.filter(t => t.status !== 'مغلقة').length, rent: lateRents().length }; }
function renderNav(active) {
  const bd = navBadges(), nav = $('#nav'), side = $('.side'), y = side.scrollTop;
  nav.innerHTML = NAV.map(g => `<h6>${g[0]}</h6>` + g[1].map(i => `<a href="#/${i[0]}" class="${i[0] === active ? 'on' : ''}" ${i[0] === active ? 'aria-current="page"' : ''}>${ic(i[2])}<span>${i[1]}</span>${bd[i[0]] ? `<span class="cnt hot">${bd[i[0]]}</span>` : ''}</a>`).join('')).join('');
  side.scrollTop = y; $('#shopname').textContent = DB.settings.shop || 'AZ Cam';
}
function render() {
  TODAY = isoOf(new Date());
  const keep = render._keep ? $$('.tools[data-tbl]').map(t => { const id = t.dataset.tbl, on = $('.pill.on', t), q = $('[data-q]', t); return [id, on ? on.dataset.st : '', q ? q.value : '']; }) : [], y = window.scrollY;
  const raw = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [path, qs] = raw.split('?'); QP = Object.fromEntries(new URLSearchParams(qs || ''));
  const [name, ...rest] = path.split('/'); const param = rest.length ? decodeURIComponent(rest.join('/')) : null;
  const key = PAGES[name] ? name : 'dashboard', fn = PAGES[key];
  let out; try { out = fn(param); } catch (e) { console.error(e); out = { html: `<div class="card"><div class="empty">حدث خطأ في عرض الصفحة: ${esc(e.message)}</div></div>` }; }
  renderNav(key);
  const crumbs = ['<a href="#/dashboard">الرئيسية</a>'];
  if (key !== 'dashboard') { crumbs.push('<i>/</i>'); crumbs.push(out.crumb && out.crumb.length ? `<a href="#/${key}">${TITLES[key]}</a>` : `<b>${TITLES[key]}</b>`); }
  if (out.crumb && out.crumb.length) { crumbs.push('<i>/</i>'); crumbs.push(`<b>${esc(out.crumb[0])}</b>`); }
  $('#crumbs').innerHTML = crumbs.join(' ');
  $('#view').innerHTML = out.html; document.title = (out.crumb && out.crumb[0] ? out.crumb[0] : TITLES[key]) + ' | ' + (DB.settings.shop || 'AZ Cam');
  keep.forEach(([id, st, q]) => { const t = $(`.tools[data-tbl="${id}"]`); if (!t) return; $$('.pill', t).forEach(p => p.classList.toggle('on', p.dataset.st === st)); const i = $('[data-q]', t); if (i) i.value = q; });
  $$('.tools[data-tbl]').forEach(t => applyFilter(t.dataset.tbl));
  if (out.after) out.after();
  document.body.classList.remove('nav-open');
  window.scrollTo(0, render._keep ? y : 0); render._keep = false;
}

/* ===================== البحث الشامل ===================== */
function searchIndex() {
  const o = [], cn = id => (by(DB.customers, id) || {}).name || '', add = (g, t, s, h) => o.push({ g, t, s, h });
  DB.customers.forEach(c => add('عملاء', c.name, c.phone, 'customers/' + c.id));
  DB.jobs.forEach(j => add('أوامر شغل', j.id + ' ' + j.title, cn(j.customerId), 'jobs/' + j.id));
  DB.invoices.forEach(i => add('فواتير', i.id, cn(i.customerId), 'invoices/' + i.id));
  DB.employees.forEach(e => add('موظفون', e.name, e.role, 'employees/' + e.id));
  DB.products.forEach(p => add('أصناف', p.name, p.brand, 'products/' + p.id));
  DB.suppliers.forEach(v => add('موردون', v.name, v.phone, 'suppliers/' + v.id));
  DB.purchases.forEach(p => add('أوامر شراء', p.id, (by(DB.suppliers, p.supplierId) || {}).name, 'purchases/' + p.id));
  DB.devices.forEach(d => add('أجهزة (سيريال)', d.sn, cn(d.customerId), 'devices/' + d.id));
  DB.tickets.forEach(t => add('تذاكر', tN(t.id) + ' ' + t.desc, cn(t.customerId), 'tickets/' + t.id));
  DB.quotes.forEach(q => add('عروض أسعار', q.id, cn(q.customerId), 'quotes/' + q.id));
  return o;
}
function doSearch(q) {
  const box = $('#sres'); q = q.trim().toLowerCase(); if (!q) { box.classList.remove('open'); return; }
  const nq = normAr(q), res = searchIndex().filter(x => normAr(x.t + ' ' + (x.s || '')).includes(nq)).slice(0, 20); let last = '';
  box.innerHTML = res.length ? res.map(x => { const g = x.g !== last ? `<div class="grp">${x.g}</div>` : ''; last = x.g; return `${g}<a href="#/${x.h}"><span>${esc(x.t)}</span><small>${esc(x.s || '')}</small></a>`; }).join('') : '<div class="empty" style="padding:16px">لا نتائج مطابقة</div>';
  box.classList.add('open');
}
