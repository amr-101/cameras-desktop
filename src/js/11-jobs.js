'use strict';
const JOB_STATUS = ['مجدول', 'جاري التنفيذ', 'بانتظار قطع', 'مكتمل', 'مُسلَّم'];
const custName = id => (by(DB.customers, id) || {}).name || '—';
const siteOf = (cid, sid) => ((by(DB.customers, cid) || { sites: [] }).sites.find(s => s.id === sid)) || null;
/* ===================== الدفعات: مكان واحد لكل التحصيل والسداد ===================== */
const PAYSRC = {
  invoice: { get: id => by(DB.invoices, id), arr: x => x.payments, due: x => invDue(x), t: x => 'فاتورة ' + x.id, dir: 'in' },
  job: { get: id => by(DB.jobs, id), arr: x => x.receipts, due: x => jobMoney(x).feeDue, t: x => 'زيارة ' + x.id, dir: 'in' },
  contract: { get: id => by(DB.contracts, id), arr: x => x.payments, due: x => conDue(x), t: x => 'عقد ' + x.id, dir: 'in' },
  purchase: { get: id => by(DB.purchases, id), arr: x => x.payments, due: x => poDue(x), t: x => 'أمر شراء ' + x.id, dir: 'out' },
};
const payTable = (src, x) => mini(['التاريخ', 'المبلغ', 'الطريقة', ''], PAYSRC[src].arr(x).map(p => [d(p.date), `<b>${m(p.amount)}</b>`, esc(p.method) + (p.cleared === false ? ' ' + chip('يستحق ' + p.due, 'warn') : ''), `<span class="ibs noprint">${p.cleared === false ? btn('اتحصّل', 'payClear', { src, id: x.id, p: p.id }, 'sm s') : ''}${ib('edit', 'pay', { src, id: x.id, p: p.id }, 'تعديل الدفعة')}${ib('trash', 'payDel', { src, id: x.id, p: p.id }, 'حذف الدفعة', 'd')}</span>`]), 'لا توجد دفعات بعد');
ACT.pay = ds => {
  const S = PAYSRC[ds.src], x = S.get(ds.id), old = ds.p ? S.arr(x).find(p => p.id === ds.p) : null, due = r2(S.due(x) + (old ? old.amount : 0));
  if (due <= 0) return toast('مفيش مبلغ متبقي', true);
  formModal(`${old ? 'تعديل دفعة' : S.dir === 'in' ? 'تحصيل' : 'سداد'}، ${S.t(x)}`, [{ n: 'amount', l: 'المبلغ', t: 'number', min: 0.01, max: due, req: 1, v: old ? old.amount : due, hint: 'المتبقي ' + fmt(due) }, { n: 'method', l: 'طريقة الدفع', t: 'list', k: 'payMethod', v: old && old.method }, { n: 'date', l: 'التاريخ', t: 'date', v: old ? old.date : TODAY, req: 1 }, ds.src === 'invoice' ? { n: 'due', l: 'تاريخ استحقاق الشيك', t: 'date', v: old && old.due, hint: 'سيبه فاضي لو الفلوس وصلت' } : null], o => {
    const p = old || { id: 'y' + nid('y') }; Object.assign(p, { amount: +o.amount, method: o.method, date: o.date }); if (ds.src === 'invoice') { p.due = o.due || null; p.cleared = !o.due; } if (!old) S.arr(x).push(p);
    S.dir === 'out' ? warnCash('تم تسجيل الدفعة') : toast('تم تسجيل الدفعة'); rerender();
  });
};
ACT.payClear = ds => { const p = PAYSRC[ds.src].arr(PAYSRC[ds.src].get(ds.id)).find(y => y.id === ds.p); p.cleared = true; p.date = TODAY; p.due = null; toast('اتضاف للخزينة'); rerender(); };
ACT.payDel = ds => { const a = PAYSRC[ds.src].arr(PAYSRC[ds.src].get(ds.id)), i = a.findIndex(y => y.id === ds.p); confirmBox(`حذف دفعة بمبلغ <b>${m(a[i].amount)}</b>؟ هتتشال من الخزينة.`, () => { a.splice(i, 1); toast('تم حذف الدفعة'); rerender(); }, 'حذف', true); };
/* تحصيل من عميل أو سداد لمورد: يعرض كل المستحقات ويختار منها */
const openDues = (dir, who) => !who ? [] : dir === 'in' ? [...DB.invoices.filter(i => i.customerId === who).map(x => ['invoice', x]), ...DB.jobs.filter(j => j.customerId === who).map(x => ['job', x]), ...DB.contracts.filter(k => k.customerId === who).map(x => ['contract', x])].filter(([s, x]) => PAYSRC[s].due(x) > 0) : DB.purchases.filter(p => p.supplierId === who && poDue(p) > 0).map(x => ['purchase', x]);
ACT.collect = ds => {
  const dir = ds.dir || 'in';
  formModal(dir === 'in' ? 'تحصيل من عميل' : 'سداد لمورد', [{ n: 'who', l: dir === 'in' ? 'العميل' : 'المورد', t: 'ent', k: dir === 'in' ? 'customer' : 'supplier', v: ds.who || '', req: 1, w: 'full' }, { t: 'html', n: 'dues', html: '' }, { n: 'amount', l: 'المبلغ', t: 'number', min: 0.01, req: 1 }, { n: 'method', l: 'طريقة الدفع', t: 'list', k: 'payMethod' }, { n: 'date', l: 'التاريخ', t: 'date', v: TODAY, req: 1 }], (o, bg) => {
    if (!o.it) { toast('مفيش مستحقات مختارة', true); return false; } const [s, id] = o.it.split(':'), x = PAYSRC[s].get(id), due = PAYSRC[s].due(x); if (+o.amount > due) return markBad(inp(bg, 'amount'), 'أكبر من المتبقي ' + fmt(due));
    PAYSRC[s].arr(x).push({ id: 'y' + nid('y'), amount: +o.amount, method: o.method, date: o.date, ...(s === 'invoice' ? { cleared: true, due: null } : {}) }); dir === 'out' ? warnCash('تم تسجيل الدفعة') : toast('تم تسجيل الدفعة'); rerender();
  }, { onOpen: bg => {
    const draw = () => { const l = openDues(dir, inp(bg, 'who').value), box = $('[data-f=dues]', bg); box.innerHTML = l.length ? l.map(([s, x], i) => `<label class="chk"><input type="radio" name="it" value="${s}:${x.id}" ${i ? '' : 'checked'}><span>${PAYSRC[s].t(x)}</span><b style="margin-inline-start:auto">${m(PAYSRC[s].due(x))}</b></label>`).join('') : `<div class="note">${inp(bg, 'who').value ? 'لا توجد مبالغ مستحقة' : 'اختار الاسم عشان تظهر المستحقات'}</div>`; const set = () => { const c = $('[name=it]:checked', box); if (c) { const [s, id] = c.value.split(':'); inp(bg, 'amount').value = PAYSRC[s].due(PAYSRC[s].get(id)); } else inp(bg, 'amount').value = ''; }; box.onchange = set; set(); };
    inp(bg, 'who').addEventListener('change', draw); draw();
  } });
};

/* ===================== أوامر الشغل والزيارات ===================== */
const busyMap = (date, days, excl) => { const o = {}, end = addDays(date, (days || 1) - 1); DB.jobs.forEach(j => { if (j.id !== excl && !DONE.includes(j.status) && j.status !== CANCEL && j.date <= end && addDays(j.date, j.days - 1) >= date) j.assigned.forEach(e => o[e] = j.id); }); return o; };
const teamHtml = (sel, pay, date, days, excl) => {
  const b = busyMap(date, days, excl), l = DB.employees.filter(e => (e.active && e.field) || sel.includes(e.id));
  return (l.map(e => { const on = sel.includes(e.id), p = pay[e.id]; return `<div class="tp ${on ? 'on' : ''}"><label class="chk"><input type="checkbox" name="emp" value="${e.id}" ${on ? 'checked' : ''}><span><b>${esc(e.name)}</b> <span class="mut">${esc(e.role)}</span> ${b[e.id] ? chip('مشغول في ' + b[e.id], 'warn') : ''}</span></label><label class="tpp"><span>هياخد</span><input type="number" min="0" step="any" inputmode="decimal" name="pay_${e.id}" value="${p && p.amount || ''}" placeholder="0" ${p && p.mode === 'cash' ? 'readonly title="اتدفع بالفعل، عدّله من حساب الزيارة"' : ''}> ج.م</label></div>`; }).join('') || '<div class="empty" style="padding:14px">لا يوجد موظفين ميدانيين بعد</div>') + `<button type="button" class="btn sm" data-act="teamNew" style="margin-top:8px">${ic('plus')}موظف جديد</button>`;
};
const readTeam = root => ({ ids: $$('[name=emp]:checked', root).map(x => x.value), amt: id => +$(`[name="pay_${id}"]`, root).value || 0 });
const redrawTeam = (bg, add) => { const b = $('.team', bg), t = readTeam(b), pay = { ...bg._pay }; t.ids.forEach(i => { if (!(pay[i] && pay[i].mode === 'cash')) pay[i] = { amount: t.amt(i), mode: (pay[i] || {}).mode || 'due' }; }); b.innerHTML = teamHtml(add ? [...t.ids, add] : t.ids, pay, (inp(bg, 'date') || {}).value || bg._date, +(inp(bg, 'days') || {}).value || bg._days || 1, bg._jid); };
ACT.teamNew = (ds, el) => { const bg = el.closest('.modal-bg'); FORMS.employee(null, r => redrawTeam(bg, r.active && r.field ? r.id : null)); };
/* يحفظ الفريق مع أجر كل موظف، ويحمي أي مبلغ اتدفع فعلًا */
function applyTeam(j, root) {
  const t = readTeam(root), gone = Object.keys(j.pay).find(e => !t.ids.includes(e) && j.pay[e].mode === 'cash' && j.pay[e].amount > 0);
  if (gone) { toast(`${by(DB.employees, gone).name} اتدفعله ${fmt(j.pay[gone].amount)} في الزيارة دي. عدّل المبلغ من حساب الزيارة الأول`, true); return false; }
  const pay = {}; t.ids.forEach(id => { const o = j.pay[id]; pay[id] = o && o.mode === 'cash' ? o : { amount: t.amt(id), mode: o ? o.mode : 'due', date: null, method: null }; }); j.assigned = t.ids; j.pay = pay; return true;
}
FORMS.job = (rec, done, o = {}) => {
  const j = rec || Object.assign({ type: DB.lists.jobType[0], prio: DB.lists.prio[0], customerId: '', siteId: '', date: TODAY, time: '10:00', days: 1, fee: '', assigned: [], pay: {}, title: '', notes: '' }, o.pre || {});
  formModal(rec ? 'تعديل ' + rec.id : 'أمر شغل جديد', [
    { n: 'customerId', l: 'العميل', t: 'ent', k: 'customer', v: j.customerId, req: 1 }, { n: 'siteId', l: 'الموقع', t: 'ent', k: 'site', ctx: j.customerId, v: j.siteId, none: 'بدون تحديد' },
    { n: 'type', l: 'نوع الشغل', t: 'list', k: 'jobType', v: j.type }, { n: 'prio', l: 'الأولوية', t: 'list', k: 'prio', v: j.prio },
    { n: 'title', l: 'المطلوب عمله', v: j.title, w: 'full', ph: 'مثال: تركيب 4 كاميرات' },
    { n: 'date', l: 'التاريخ', t: 'date', v: j.date, req: 1 }, { n: 'time', l: 'الساعة', t: 'time', v: j.time }, { n: 'days', l: 'عدد الأيام', t: 'number', min: 1, step: 1, v: j.days, req: 1 },
    { n: 'fee', l: rec && rec.invoiceId ? 'مطلوب من العميل بخلاف الفاتورة' : 'هناخد من العميل كام', t: 'number', min: 0, v: j.fee || '', hint: rec && rec.invoiceId ? 'الفاتورة محسوبة لوحدها' : 'قيمة الزيارة أو المصنعية. لو هتعمل فاتورة بالأجهزة سيبها فاضية' },
    { t: 'html', html: `<div class="sub">مين هيطلع وهياخد كام؟</div><div class="team">${teamHtml(j.assigned, j.pay, j.date, j.days, rec && rec.id)}</div>` },
    { n: 'notes', l: 'ملاحظات', t: 'textarea', rows: 2, v: j.notes, w: 'full' }], (f, bg) => {
      const x = rec || { id: '', pay: {}, assigned: [], receipts: [], materials: [], checklist: [], status: JOB_STATUS[0], invoiceId: null, quoteId: null, ticketId: null, contractId: null, visitNo: null };
      const got = rec ? jobGot(rec) : 0; if ((+f.fee || 0) < got) return markBad(inp(bg, 'fee'), 'العميل دفع بالفعل ' + fmt(got));
      if (rec && f.customerId !== rec.customerId && (rec.ticketId || rec.contractId || rec.quoteId)) return markBad(inp(bg, 'customerId'), 'الأمر مرتبط بتذكرة أو عقد أو عرض سعر لنفس العميل، فمينفعش يتغير');
      if (!applyTeam(x, $('.team', bg))) return false; if (rec) moveCust(rec, f.customerId, f.siteId);
      const same = rec && rec.type === f.type; Object.assign(x, { customerId: f.customerId, siteId: f.siteId, type: f.type, prio: f.prio, title: f.title || `${f.type} ${custName(f.customerId)}`, date: f.date, time: f.time, days: +f.days, fee: +f.fee || 0, notes: f.notes });
      if (!same && !x.checklist.some(c => c.done)) x.checklist = (DB.checklists[f.type] || []).map(t => ({ t, done: false }));
      if (rec) return fin(x, done, null, 'تم حفظ التعديل');
      x.id = 'J-' + nid('J', 1000); ['ticketId', 'quoteId', 'contractId', 'visitNo'].forEach(k => { if (o.pre && o.pre[k] != null) x[k] = o.pre[k]; }); DB.jobs.push(x);
      if (x.ticketId) { const t = by(DB.tickets, x.ticketId); t.jobId = x.id; if (t.status === 'جديدة') t.status = 'قيد التنفيذ'; if (!t.assigned && x.assigned[0]) t.assigned = x.assigned[0]; } if (x.quoteId) by(DB.quotes, x.quoteId).jobId = x.id;
      fin(x, done, 'jobs/' + x.id, 'تم إنشاء ' + x.id);
    }, fo('job', rec, o, { wide: true, onOpen: bg => {
      bg._pay = j.pay; bg._jid = rec && rec.id; inp(bg, 'customerId').addEventListener('change', e => setSelCtx(inp(bg, 'siteId'), e.target.value)); if (!rec && j.customerId && !j.siteId) setSelCtx(inp(bg, 'siteId'), j.customerId);
      inp(bg, 'date').addEventListener('change', () => redrawTeam(bg)); inp(bg, 'days').addEventListener('change', () => redrawTeam(bg));
    } }));
};
DELS.job = { href: 'jobs', get: id => by(DB.jobs, id), name: x => x.id, note: 'هيتحذف معاه تحصيل الزيارة وأجور الموظفين فيها، والخامات هترجع المخزن. المصاريف هتفضل في المصروفات.', check: id => by(DB.jobs, id).invoiceId ? 'الأمر عليه فاتورة. احذف الفاتورة الأول.' : '', run: id => { const j = by(DB.jobs, id); j.materials.slice().forEach(x => returnMat(j, x)); DB.expenses.forEach(x => { if (x.jobId === id) x.jobId = null; }); DB.tickets.forEach(t => { if (t.jobId === id) t.jobId = null; }); DB.quotes.forEach(q => { if (q.jobId === id) q.jobId = null; }); DB.jobs = DB.jobs.filter(x => x.id !== id); } };
ACT.newJob = ds => FORMS.job(null, null, { pre: { customerId: ds.cid || '', ...(ds.type && DB.lists.jobType.includes(ds.type) ? { type: ds.type } : {}) } });
ACT.editTeam = ds => { const j = by(DB.jobs, ds.id); openModal('فريق ' + j.id, `<div class="sub">مين هيطلع وهياخد كام؟</div><div class="team">${teamHtml(j.assigned, j.pay, j.date, j.days, j.id)}</div>`, bg => { if (!applyTeam(j, $('.team', bg))) return false; toast('تم حفظ الفريق'); rerender(); }, { onOpen: bg => { bg._pay = j.pay; bg._jid = j.id; bg._date = j.date; bg._days = j.days; } }); };

/* ===== حساب الزيارة: خدت كام، دفعت كام، صرفت كام، والباقي ربحك ===== */
const vxRow = (x = {}) => `<div class="vx" data-id="${x.id || ''}">${selW({ n: 'xc', t: 'list', k: 'expCat', skip: ['إيجار'], v: x.cat || (DB.lists.expCat.includes('وقود ومواصلات') ? 'وقود ومواصلات' : undefined), attrs: 'aria-label="بند المصروف"' })}<input name="xa" type="number" min="0" step="any" inputmode="decimal" placeholder="المبلغ" aria-label="مبلغ المصروف" value="${x.amount || ''}"><input name="xn" placeholder="ملاحظة" aria-label="ملاحظة" value="${esc(x.notes || '')}"><button type="button" class="ib d" data-act="vxDel" title="حذف" aria-label="حذف المصروف">${ic('trash')}</button></div>`;
ACT.vxAdd = (ds, el) => { const b = $('.vxs', el.closest('.modal-bg')); b.insertAdjacentHTML('beforeend', vxRow()); $$('[name=xa]', b).pop().focus(); };
ACT.vxDel = (ds, el) => { const bg = el.closest('.modal-bg'); el.closest('.vx').remove(); bg._calc(); };
ACT.visitAcc = ds => {
  const j = by(DB.jobs, ds.id), M = jobMoney(j), exps = jobExps(j), iDue = M.inv ? invDue(M.inv) : 0;
  const ppl = [...new Set([...j.assigned, ...Object.keys(j.pay)])].map(id => { const p = j.pay[id] || { amount: 0, mode: 'due' }; return `<div class="vp" data-e="${id}"><b>${esc(by(DB.employees, id).name)}</b><input type="number" min="0" step="any" inputmode="decimal" name="p_${id}" value="${p.amount || ''}" placeholder="0" aria-label="أجر ${esc(by(DB.employees, id).name)}">${seg('m_' + id, Object.entries(payModeLbl), p.mode)}</div>`; }).join('');
  openModal('حساب ' + j.id, `<div class="vb"><h4><i class="in"></i>من العميل</h4>${M.inv ? `<div class="vl"><span>فاتورة ${M.inv.id}</span><b>${m(invTotal(M.inv))}</b></div>` : ''}<div class="fgrid">${fieldHtml({ n: 'fee', l: M.inv ? 'مبلغ إضافي بخلاف الفاتورة' : 'هناخد من العميل كام', t: 'number', min: 0, v: M.fee || '' })}${fieldHtml({ n: 'now', l: 'دفع كام دلوقتي', t: 'number', min: 0, v: '', hint: M.paid ? 'دفع قبل كده ' + fmt(M.paid) : 'سيبها فاضية لو لسه مادفعش' })}${fieldHtml({ n: 'method', l: 'طريقة الدفع', t: 'list', k: 'payMethod' })}${fieldHtml({ n: 'date', l: 'تاريخ الدفع', t: 'date', v: TODAY, req: 1 })}</div></div>
    <div class="vb"><h4><i class="out"></i>للموظفين</h4>${ppl || `<div class="mut">مفيش فريق متحدد. اقفل واضغط «تعديل الفريق» الأول.</div>`}</div>
    <div class="vb"><h4><i class="out"></i>مصاريف الزيارة</h4><div class="vxs">${exps.map(vxRow).join('')}</div><button type="button" class="btn sm" data-act="vxAdd">${ic('plus')}مصروف</button></div>
    <div class="calc" id="vsum"></div>`, bg => {
      const fee0 = +inp(bg, 'fee').value || 0, now = +inp(bg, 'now').value || 0, method = inp(bg, 'method').value, date = inp(bg, 'date').value, got = jobGot(j);
      const fee = !fee0 && now && !M.inv ? r2(now + got) : fee0;
      if (fee < got) return markBad(inp(bg, 'fee'), 'العميل دفع بالفعل ' + fmt(got)); const room = r2(fee - got + iDue); if (now > room) return markBad(inp(bg, 'now'), 'أكبر من المطلوب ' + fmt(room));
      const rows = $$('.vx', bg); for (const r of rows) if (!(+$('[name=xa]', r).value > 0) && r.dataset.id) return markBad($('[name=xa]', r), 'اكتب المبلغ أو احذف السطر');
      j.fee = fee; const a = Math.min(now, r2(fee - got)), b = r2(now - a); if (a > 0) j.receipts.push({ id: 'y' + nid('y'), amount: a, method, date }); if (b > 0) M.inv.payments.push({ id: 'y' + nid('y'), amount: b, method, date, cleared: true, due: null });
      $$('.vp', bg).forEach(r => { const id = r.dataset.e, amt = +$(`[name="p_${id}"]`, r).value || 0, mode = $(`[name="m_${id}"]:checked`, r).value, old = j.pay[id] || {}; j.pay[id] = { amount: amt, mode, date: mode === 'cash' ? (old.mode === 'cash' ? old.date : date) : null, method: mode === 'cash' ? (old.mode === 'cash' ? old.method : DB.lists.payMethod[0]) : null }; });
      const keep = rows.map(r => r.dataset.id).filter(Boolean); DB.expenses = DB.expenses.filter(x => x.jobId !== j.id || keep.includes(x.id));
      rows.forEach(r => { const amt = +$('[name=xa]', r).value; if (!(amt > 0)) return; const x = r.dataset.id ? by(DB.expenses, r.dataset.id) : { id: 'x' + nid('x'), date, payee: '', method: DB.lists.payMethod[0], jobId: j.id }; Object.assign(x, { cat: $('[name=xc]', r).value, amount: amt, notes: $('[name=xn]', r).value.trim() }); if (!r.dataset.id) DB.expenses.push(x); });
      warnCash('تم حفظ حساب الزيارة'); rerender();
    }, { wide: true, ok: 'حفظ الحساب', foot: '<span class="fnet" id="vnet"></span>', onOpen: bg => {
      bg._calc = () => { const got = jobGot(j), fv = +inp(bg, 'fee').value || 0, now = +inp(bg, 'now').value || 0, fee = !fv && now && !M.inv ? now + got : fv, rev = r2(fee + (M.inv ? invTotal(M.inv) : 0)), pay = sum($$('.vp input[type=number]', bg), i => +i.value), ex = sum($$('[name=xa]', bg), i => +i.value), net = r2(rev - pay - ex - M.mat), due = r2(rev - M.paid - now);
        $('#vnet', bg).innerHTML = `ربحك <b class="${net < 0 ? 'bad' : 'ok'}">${m(net)}</b>`; $('#vsum', bg).innerHTML = `<div><span>من العميل</span><b>${m(rev)}</b></div><div><span>للموظفين</span><b>−${m(pay)}</b></div><div><span>مصاريف الزيارة</span><b>−${m(ex)}</b></div>${M.mat ? `<div><span>تكلفة الأجهزة والخامات</span><b>−${m(M.mat)}</b></div>` : ''}<div class="tot ${net < 0 ? 'neg' : ''}"><span>الباقي ربحك</span><b>${mc(net)}</b></div>${due > 0 ? `<div class="mut"><span>لسه على العميل</span><b>${m(due)}</b></div>` : ''}`; };
      $('form', bg).addEventListener('input', bg._calc); bg._calc();
    } });
};

/* ===== الخامات والقطع المصروفة على الزيارة ===== */
const mkDevice = o => { const x = { id: 'd' + nid('d'), loc: '', invoiceId: null, jobId: null, siteId: '', ...o }; DB.devices.push(x); return x; };
function returnMat(j, x) { const p = by(DB.products, x.pid); if (p.track === 'serial') x.serials.forEach(sn => { const s = DB.serials.find(q => q.sn === sn); s.status = 'in_stock'; s.jobId = null; DB.devices = DB.devices.filter(q => q.sn !== sn || q.jobId !== j.id); DB.tickets.forEach(t => { if (t.deviceId && !by(DB.devices, t.deviceId)) t.deviceId = null; }); }); else p.stock = r2(p.stock + x.qty); j.materials.splice(j.materials.indexOf(x), 1); }
ACT.addMaterial = ds => {
  const j = by(DB.jobs, ds.id);
  formModal('صرف خامة أو قطعة على ' + j.id, [{ n: 'pid', l: 'الصنف', t: 'ent', k: 'product', ctx: 'stock', req: 1, w: 'full' }, { n: 'qty', l: 'الكمية', t: 'number', min: 0.01, v: 1, req: 1 }, { n: 'sn', l: 'السيريال (اختياري)', hint: 'للأجهزة اللي ليها سيريال' }, { t: 'html', html: '<div class="note">بتتخصم من المخزن وتتحسب تكلفة على الزيارة. الأصناف اللي في الفاتورة متضافة لوحدها، متكررهاش هنا.</div>' }], (o, bg) => {
    const p = by(DB.products, o.pid), q = +o.qty; if (q > stockOf(p)) return markBad(inp(bg, 'qty'), `المتاح ${fmt(stockOf(p))} ${p.unit}`); const x = { pid: p.id, qty: q, cost: p.cost, serials: [] };
    if (p.track === 'serial') { if (!Number.isInteger(q)) return markBad(inp(bg, 'qty'), 'لازم رقم صحيح'); const want = o.sn.split(/[\s,،]+/).filter(Boolean), bad = want.find(s => !DB.serials.some(y => y.sn === s && y.pid === p.id && y.status === 'in_stock')); if (bad) return markBad(inp(bg, 'sn'), `السيريال ${bad} مش في المخزن`); if (want.length > q) return markBad(inp(bg, 'sn'), 'أكتر من الكمية');
      const pick = [...want]; DB.serials.forEach(s => { if (pick.length < q && s.pid === p.id && s.status === 'in_stock' && !pick.includes(s.sn)) pick.push(s.sn); }); pick.forEach(sn => { const s = DB.serials.find(y => y.sn === sn); s.status = 'sold'; s.jobId = j.id; x.serials.push(sn); mkDevice({ sn, pid: p.id, customerId: j.customerId, siteId: j.siteId, installDate: j.date, warrantyEnd: addMonths(j.date, p.warranty), jobId: j.id }); }); }
    else p.stock = r2(p.stock - q);
    j.materials.push(x); toast('تم الصرف من المخزن'); rerender();
  }, { ok: 'صرف' });
};
ACT.delMaterial = ds => { const j = by(DB.jobs, ds.id), x = j.materials[+ds.k]; confirmBox(`إرجاع ${fmt(x.qty)} «${esc(by(DB.products, x.pid).name)}» للمخزن؟`, () => { returnMat(j, x); toast('رجع للمخزن'); rerender(); }, 'إرجاع'); };

ACT.jobStatus = ds => {
  const j = by(DB.jobs, ds.id); j.status = ds.s; const t = j.ticketId && by(DB.tickets, j.ticketId); if (t) t.status = DONE.includes(ds.s) ? 'مغلقة' : ds.s === 'بانتظار قطع' ? 'بانتظار قطع' : 'قيد التنفيذ';
  toast('الحالة: ' + ds.s); rerender(); const M = jobMoney(j); if (ds.s === 'مكتمل' && !M.rev && !M.pay && !M.exp) ACT.visitAcc({ id: j.id });
};
ACT.jobCancel = ds => { const j = by(DB.jobs, ds.id); if (j.status === CANCEL) { j.status = JOB_STATUS[0]; toast('رجع مجدول'); return rerender(); } if (j.invoiceId) return toast('الأمر عليه فاتورة. احذف الفاتورة الأول', true); confirmBox('إلغاء الأمر؟ المبلغ المطلوب من العميل وأجور الموظفين اللي لسه مادفعتش مش هتتحسب. أي فلوس اتحصلت أو اتدفعت فعلًا هتفضل في الخزينة.', () => { j.status = CANCEL; toast('تم إلغاء الأمر'); rerender(); }, 'إلغاء الأمر', true); };
CHG.chk = el => { const c = by(DB.jobs, el.dataset.id).checklist[+el.dataset.k]; c.done = el.checked; rerender(); };
ACT.chkAdd = ds => formModal('بند في قائمة الفحص', [{ n: 't', l: 'البند', req: 1, w: 'full' }], o => { by(DB.jobs, ds.id).checklist.push({ t: o.t, done: false }); rerender(); }, { ok: 'إضافة' });
ACT.chkDel = ds => { by(DB.jobs, ds.id).checklist.splice(+ds.k, 1); rerender(); };
let JOBVIEW = 'list';
ACT.jobView = ds => { JOBVIEW = ds.v; rerender(); };
PAGES.jobs = id => {
  if (!id) {
    if (!DB.jobs.length) return { html: pgh('أوامر الشغل والزيارات', '', '') + emptyBox('tool', 'لسه مفيش زيارات', 'سجّل الزيارة: العميل، مين هيطلع، هتاخد من العميل كام، والموظف هياخد كام. وبعد الزيارة سجّل المصاريف وشوف ربحك.', btn('أول أمر شغل', 'newJob', {}, 'p', 'plus')) };
    const jobs = DB.jobs.slice().sort((a, b) => a.date + a.time < b.date + b.time ? 1 : -1), mon = jobs.filter(j => ymOf(j.date) === curYm() && jobCounts(j)).map(jobMoney);
    const toggle = `<div class="sw">${[['list', 'قائمة'], ['board', 'لوحة']].map(x => `<button class="${JOBVIEW === x[0] ? 'on' : ''}" data-act="jobView" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    const rows = jobs.map(j => { const M = jobMoney(j); return { href: 'jobs/' + j.id, st: j.status + '|t:' + j.type + (isToday(j) ? '|today' : '') + (isLate(j) ? '|late' : ''), c: [`${jL(j.id)}<div class="mut" style="font-size:12px">${esc(j.type)}</div>`, `<b>${esc(j.title)}</b><div style="font-size:12.5px">${cL(j.customerId)}</div>`, `${d(j.date)}<div class="mut num" style="font-size:12px">${j.time || ''}</div>`, eListL(j.assigned), chip(j.status) + (isLate(j) ? ' ' + chip('متأخر', 'bad') : ''), m(M.rev), m(M.pay), m(r2(M.exp + M.mat)), `<b>${mc(M.net)}</b>`, M.due > 0 ? `<span class="bad">${m(M.due)}</span>` : '—'] }; });
    const board = `<div class="board">${JOB_STATUS.map(s => { const l = jobs.filter(j => j.status === s); return `<div class="col"><h5>${chip(s)}<span>${l.length}</span></h5>${l.map(j => `<a class="bc" href="#/jobs/${j.id}"><div class="t">${esc(j.title)}</div><div class="mut">${esc(custName(j.customerId))}</div><div class="row" style="margin-top:6px;gap:6px">${chip(j.type)}<span class="num mut">${j.date}</span></div><div class="mut" style="margin-top:4px;font-size:12px">${j.assigned.map(e => esc(by(DB.employees, e).name)).join('، ') || 'بدون فريق'}</div></a>`).join('')}</div>`; }).join('')}</div>`;
    return { html: pgh('أوامر الشغل والزيارات', 'لكل زيارة: خدت من العميل كام، والموظفين خدوا كام، والمصاريف، والباقي ربحك', btn('أمر شغل جديد', 'newJob', {}, 'p', 'plus')) +
      `<div class="kpis">${kpi('clock', 'النهارده', jobs.filter(isToday).length, jobs.filter(isLate).length ? jobs.filter(isLate).length + ' متأخرة' : '', 'jobs?f=today', 'si')}${kpi('users', 'من العملاء هذا الشهر', m(sum(mon, x => x.rev)), 'اتحصل ' + fmt(sum(mon, x => x.paid)), 'jobs', 'go')}${kpi('coins', 'للموظفين هذا الشهر', m(sum(mon, x => x.pay)), '', 'jobs', 'wa')}${kpi('receipt', 'مصاريف وخامات', m(sum(mon, x => x.exp + x.mat)), '', 'jobs', 'wa')}${kpi('chart', 'ربح الزيارات هذا الشهر', mc(sum(mon, x => x.net)), 'قبل المرتبات الثابتة والإيجار', 'reports', 'go')}</div>` +
      (JOBVIEW === 'board' ? `<div class="tools">${toggle}</div>${board}` : table('tblj', ['الأمر', 'المطلوب', 'الموعد', 'الفريق', 'الحالة', 'من العميل', 'للموظفين', 'مصاريف وخامات', 'ربحك', 'باقي على العميل'], rows, { tools: toggle, pills: [['', 'الكل'], ['today', 'النهارده'], ['late', 'متأخر'], ...[...JOB_STATUS, CANCEL].map(x => [x, x]), ...DB.lists.jobType.map(x => ['t:' + x, esc(x)])], ph: 'ابحث بالعميل أو الموظف أو الرقم' })) };
  }
  const j = by(DB.jobs, id); if (!j) return notFound('أمر الشغل');
  const M = jobMoney(j), dn = j.checklist.filter(x => x.done).length, ix = JOB_STATUS.indexOf(j.status), st = siteOf(j.customerId, j.siteId), devs = DB.devices.filter(x => x.jobId === id || (M.inv && x.invoiceId === M.inv.id)), exps = jobExps(j), q = j.quoteId && by(DB.quotes, j.quoteId);
  const wages = j.assigned.map(e => by(DB.employees, e)).filter(e => e.payType !== 'visit');
  const ppl = [...new Set([...j.assigned, ...Object.keys(j.pay)])];
  return {
    crumb: [j.id],
    html: `<div class="hero"><span class="avatar l">${ic('tool')}</span><div><h1>${j.id}: ${esc(j.title)}</h1><div class="meta">${chip(j.type)}${chip(j.status, null, true)}${chip(j.prio)}<span>${cL(j.customerId)}</span>${(by(DB.customers, j.customerId) || {}).phone ? `<span>${ic('phone')} ${n_(esc(by(DB.customers, j.customerId).phone))}</span>` : ''}${st ? `<span>${ic('pin')} ${esc(st.name)}${st.addr ? '، ' + esc(st.addr) : ''}</span>` : ''}<span>${d(j.date)} ${n_(j.time || '')}${j.days > 1 ? '، ' + j.days + ' أيام' : ''}</span></div></div>
    <div class="acts">${j.status === CANCEL ? '' : btn('حساب الزيارة', 'visitAcc', { id }, 's', 'coins')}${btn('تعديل', 'edit', { type: 'job', id }, '', 'edit')}${j.invoiceId ? '' : btn('عمل فاتورة', 'newInvoice', { job: id }, '', 'file')}<button class="btn" data-act="print">${ic('print')}طباعة</button>${btn(j.status === CANCEL ? 'إعادة تفعيل' : 'إلغاء الأمر', 'jobCancel', { id }, j.status === CANCEL ? '' : 'd')}</div></div>
    ${j.status === CANCEL ? '<div class="note w" style="margin-bottom:16px">الأمر ده ملغي.</div>' : `<div class="stepper noprint">${JOB_STATUS.map((s, k) => `<button class="${k < ix ? 'done' : k === ix ? 'cur' : ''}" data-act="jobStatus" data-id="${id}" data-s="${s}">${s}</button>`).join('')}</div>`}
    <section class="money noprint" aria-label="حساب الزيارة"><div><span>من العميل</span><b>${m(M.rev)}</b><small>${M.due > 0 ? 'دفع ' + fmt(M.paid) + '، باقي ' + fmt(M.due) : M.rev ? 'دفع بالكامل' : 'لم يُحدد'}</small></div><i>−</i><div><span>للموظفين</span><b>${m(M.pay)}</b><small>${ppl.length} في الفريق</small></div><i>−</i><div><span>مصاريف الزيارة</span><b>${m(M.exp)}</b><small>${exps.length} بند</small></div><i>−</i><div><span>أجهزة وخامات</span><b>${m(M.mat)}</b><small>بسعر التكلفة</small></div><i>=</i><div class="net ${M.net < 0 ? 'neg' : ''}"><span>الباقي ربحك</span><b>${mc(M.net)}</b>${btn('تسجيل الحساب', 'visitAcc', { id }, 'sm')}</div></section>
    ${wages.length && j.status !== CANCEL ? `<p class="mut noprint" style="margin:-6px 0 16px;font-size:12.5px">مرتب ${wages.map(e => esc(e.name)).join('، ')} الثابت محسوب في كشف المرتبات، والمبلغ هنا هو أجر الزيارة بس.</p>` : ''}
    <div class="grid g21"><div class="stack">
      ${card('فريق الزيارة', mini(['الموظف', '<span class="noprint">أجره في الزيارة</span>', '<span class="noprint">الدفع</span>'], ppl.map(e => { const p = j.pay[e]; return [eL(e) + ` <span class="mut" style="font-size:12px">${esc(by(DB.employees, e).role)}</span>`, `<span class="noprint">${p && p.amount ? m(p.amount) : '—'}</span>`, `<span class="noprint">${p && p.amount ? payModeChip(p) : '—'}</span>`]; }), 'لسه مفيش حد متكلف بالزيارة'), btn('تعديل الفريق', 'editTeam', { id }, 'sm', 'users'), true)}
      ${card('مصاريف الزيارة', mini(['التاريخ', 'البند', 'ملاحظة', 'المبلغ', ''], exps.map(x => [d(x.date), esc(x.cat), esc(x.notes || '—'), m(x.amount), edDel('expense', x.id)]), 'لا توجد مصاريف على الزيارة'), btn('مصروف', 'newExpense', { job: id }, 'sm', 'plus'), true).replace('class="card"', 'class="card noprint"')}
      ${card('خامات وقطع من المخزن', mini(['الصنف', 'الكمية', '<span class="noprint">التكلفة</span>', ''], j.materials.map((x, k) => [pL(x.pid) + (x.serials.length ? `<div class="mono mut">${x.serials.map(esc).join(' ')}</div>` : ''), `${fmt(x.qty)} ${esc(by(DB.products, x.pid).unit)}`, `<span class="noprint">${m(x.qty * x.cost)}</span>`, `<span class="noprint">${ib('trash', 'delMaterial', { id, k }, 'إرجاع للمخزن', 'd')}</span>`]), 'لم تُصرف خامات'), btn('صرف خامة', 'addMaterial', { id }, 'sm', 'plus'), true)}
      ${devs.length ? card('الأجهزة المركّبة', mini(['السيريال', 'الصنف', 'المكان', 'الضمان'], devs.map(x => [dL(x.id), pL(x.pid), esc(x.loc || '—'), warrChip(x)])), '', true) : ''}
    </div><div class="stack">
      ${card(`قائمة الفحص (${dn} من ${j.checklist.length})`, (j.checklist.length ? bar(dn / j.checklist.length * 100, dn === j.checklist.length ? 'ok' : '') : '<div class="empty" style="padding:10px">لا توجد بنود</div>') + `<div style="margin-top:8px">${j.checklist.map((x, k) => `<div class="ckr"><label class="chk ${x.done ? 'done' : ''}"><input type="checkbox" data-chg="chk" data-id="${id}" data-k="${k}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}</span></label>${ib('x', 'chkDel', { id, k }, 'حذف البند')}</div>`).join('')}</div>`, btn('بند', 'chkAdd', { id }, 'sm', 'plus'))}
      ${card('دفعات العميل للزيارة', payTable('job', j), M.feeDue > 0 ? btn('تحصيل', 'pay', { src: 'job', id }, 'sm s') : '', true).replace('class="card"', 'class="card noprint"')}
      ${card('مرتبط بـ', kv([['العميل', cL(j.customerId)], ['الفاتورة', j.invoiceId ? iL(j.invoiceId) + ' ' + chip(invStatus(M.inv)) : '—'], q ? ['عرض السعر', qL(q.id)] : null, j.ticketId ? ['التذكرة', tL(j.ticketId)] : null, j.contractId ? ['العقد', kL(j.contractId)] : null]))}
      ${j.notes ? card('ملاحظات', `<p style="margin:0;white-space:pre-wrap">${esc(j.notes)}</p>`) : ''}
    </div></div>`
  };
};
