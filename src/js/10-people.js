'use strict';
/* ===================== الموظفون ===================== */
const payLbl = e => e.payType === 'visit' ? 'بالزيارة فقط' : `${fmt(e.rate)} ج.م / ${{ daily: 'يوم', monthly: 'شهر', hourly: 'ساعة' }[e.payType]}`;
const jobNow = eid => DB.jobs.find(j => isToday(j) && j.assigned.includes(eid)) || null;
const attLbl = { P: 'حاضر', A: 'غائب', O: 'إجازة', N: 'لم يُسجّل' }, attTone = { P: 'ok', A: 'bad', O: '', N: 'warn' };
const attChip = a => a.code === 'P' ? (a.open ? chip('حضر ' + a.in, 'ok', true) : chip('حاضر', 'ok')) : chip(attLbl[a.code], attTone[a.code]);
FORMS.employee = (rec, done, o = {}) => {
  const e = rec || { payType: 'daily', rate: '', hire: TODAY, field: true }, mStart = curYm() + '-01';
  formModal(rec ? 'تعديل بيانات ' + rec.name : 'موظف جديد', [
    { n: 'name', l: 'الاسم', req: 1, v: e.name }, { n: 'phone', l: 'الهاتف', t: 'tel', v: e.phone },
    { n: 'role', l: 'الوظيفة', t: 'list', k: 'role', v: e.role }, { n: 'field', l: 'بيطلع زيارات؟', t: 'seg', opts: [['1', 'نعم، ميداني'], ['0', 'لا، مكتبي']], v: e.field ? '1' : '0' },
    { n: 'payType', l: 'نظام المرتب', t: 'seg', w: 'full', opts: Object.entries(PAYT), v: e.payType, hint: 'بالزيارة: ملوش مرتب ثابت، بياخد اللي تحدده له في كل زيارة' },
    { n: 'rate', l: 'قيمة المرتب', t: 'number', min: 0, v: e.rate }, { n: 'hire', l: 'تاريخ بداية الشغل', t: 'date', v: e.hire, req: 1, hint: 'المرتب بيتحسب من اليوم ده' }, rec ? { n: 'from', l: 'المرتب ده ساري من', t: 'date', v: mStart < e.hire ? e.hire : mStart, hint: 'بيتطبق بس لو غيّرت المرتب، والشهور القديمة متتغيرش' } : null,
    { n: 'shiftStart', l: 'ميعاد الحضور', t: 'time', v: e.shiftStart || DB.settings.shiftStart }, { n: 'shiftHours', l: 'عدد ساعات اليوم', t: 'number', min: 1, max: 24, v: e.shiftHours || DB.settings.shiftHours },
  ], (d, bg) => {
    const rate = d.payType === 'visit' ? 0 : +d.rate; if (d.payType !== 'visit' && !(rate > 0)) return markBad(inp(bg, 'rate'), 'اكتب قيمة المرتب');
    const base = { name: d.name, phone: d.phone, role: d.role, field: d.field === '1', shiftStart: d.shiftStart || DB.settings.shiftStart, shiftHours: +d.shiftHours || DB.settings.shiftHours };
    if (rec && rec.left && d.hire > rec.left) return markBad(inp(bg, 'hire'), 'بعد آخر يوم شغل ليه'); if (rec) { Object.assign(rec, base, { hire: d.hire }); if (rec.payType !== d.payType || rec.rate !== rate) setRate(rec, d.from || mStart, d.payType, rate); return fin(rec, done, null, 'تم حفظ بيانات الموظف'); }
    const n = { id: 'e' + nid('e'), ...base, hire: d.hire, active: true, left: null, rates: [] }; setRate(n, d.hire, d.payType, rate); DB.employees.push(n); fin(n, done, 'employees/' + n.id, 'تمت إضافة الموظف');
  }, fo('employee', rec, o, { onOpen: bg => { const up = () => { const t = formData(bg).payType, f = $('[data-f=rate]', bg); f.style.display = t === 'visit' ? 'none' : ''; $('span', f).textContent = { daily: 'اليومية (ج.م)', monthly: 'المرتب الشهري (ج.م)', hourly: 'سعر الساعة (ج.م)' }[t] || ''; }; $$('[name=payType]', bg).forEach(r => r.onchange = up); up(); } }));
};
DELS.employee = { href: 'employees', get: id => by(DB.employees, id), name: x => x.name, check: id => DB.jobs.some(j => j.assigned.includes(id) || j.pay[id]) || DB.payroll.some(p => p.empId === id) || DB.advances.some(a => a.empId === id) || DB.tickets.some(t => t.assigned === id) ? 'الموظف ده له زيارات أو مرتبات أو سلف مسجلة. استخدم «إيقاف» من صفحته بدل الحذف، عشان الحسابات القديمة تفضل سليمة.' : '', run: id => { DB.employees = DB.employees.filter(x => x.id !== id); delete DB.att[id]; } };
ACT.newEmployee = () => FORMS.employee(null);
ACT.toggleEmp = ds => {
  const e = by(DB.employees, ds.id);
  if (e.active) return formModal('إيقاف ' + e.name, [{ n: 'left', l: 'آخر يوم شغل', t: 'date', v: TODAY, req: 1, w: 'full', hint: 'المرتب هيتحسب لحد اليوم ده، ومش هيظهر في تكليف الزيارات بعد كده' }], d => { e.active = false; e.left = d.left; toast('تم إيقاف الموظف'); rerender(); }, { ok: 'إيقاف', danger: true });
  if (e.left && addDays(e.left, 1) < TODAY) { const pt = e.payType, rt = e.rate; setRate(e, addDays(e.left, 1), 'visit', 0); setRate(e, TODAY, pt, rt); }
  e.active = true; e.left = null; toast('تم تفعيل الموظف'); rerender();
};
const empJobs = id => DB.jobs.filter(j => j.assigned.includes(id) || j.pay[id]).sort((a, b) => a.date < b.date ? 1 : -1);
PAGES.employees = id => {
  if (!id) {
    const E = DB.employees; if (!E.length) return { html: pgh('الموظفون', '', '') + emptyBox('users', 'ابدأ بإضافة الموظفين', 'لكل موظف نظام مرتب: يومي أو شهري أو بالساعة أو بالزيارة.', btn('إضافة أول موظف', 'newEmployee', {}, 'p', 'plus')) };
    const cards = E.slice().sort((a, b) => b.active - a.active).map(e => {
      const j = jobNow(e.id), a = attDay(e, TODAY), c = payrollCalc(e.id, curYm());
      const st = !e.active ? chip('متوقف', 'bad') : j ? chip('في زيارة', 'warn', true) : attChip(a);
      return `<a class="card ecard" href="#/employees/${e.id}"><div class="row" style="gap:12px;flex-wrap:nowrap"><span class="avatar">${esc(ini(e.name))}</span><div style="min-width:0"><b>${esc(e.name)}</b><div class="mut" style="font-size:12.5px">${esc(e.role)}</div></div><span style="margin-inline-start:auto">${st}</span></div>
      <div class="kv2"><span>المرتب</span><b>${payLbl(e)}</b><span>حضور الشهر</span><b>${c.b.P} يوم، ${hm(c.b.worked)} ساعة</b><span>أجر زيارات الشهر</span><b>${m(sum(DB.jobs.filter(x => ymOf(x.date) === curYm()), x => (jobPays(x).find(p => p.empId === e.id) || {}).amount))}</b><span>باقي له</span><b>${m(c.net)}</b></div></a>`;
    }).join('');
    const act = E.filter(e => e.active);
    return { html: pgh('الموظفون', `${act.length} موظف، منهم ${act.filter(e => e.field).length} بيطلعوا زيارات`, btn('موظف جديد', 'newEmployee', {}, 'p', 'plus') + btnL('تسجيل الحضور', 'attendance', '', 'clock') + btnL('كشف المرتبات', 'payroll', '', 'coins')) + `<div class="grid g3">${cards}</div>` };
  }
  const e = by(DB.employees, id); if (!e) return notFound('الموظف');
  const ym = monthOf(), c = payrollCalc(id, ym), jobs = empJobs(id), advs = DB.advances.filter(a => a.empId === id), recs = DB.payroll.filter(p => p.empId === id).slice().reverse();
  let col = (dow(ym + '-01') + 1) % 7, cells = '<tr>' + '<td></td>'.repeat(col);
  for (let k = 1; k <= dim(ym); k++) {
    const dt = ym + '-' + pad(k), dis = dt > TODAY || dt < e.hire || (e.left && dt > e.left), a = attDay(e, dt), jb = jobs.find(j => j.status !== CANCEL && j.date <= dt && addDays(j.date, j.days - 1) >= dt);
    cells += `<td class="c ${dis ? 'N' : a.code}" ${dis ? '' : `data-act="attEdit" data-e="${id}" data-d="${dt}"`} title="${dt} ${attLbl[a.code]}${a.in ? ' ' + a.in + (a.out ? ' إلى ' + a.out : '') : ''}">${k}<small>${dis ? '' : a.worked != null ? hm(a.worked) : a.open ? a.in : a.code === 'A' ? 'غياب' : ''}</small>${jb ? '<i></i>' : ''}</td>`;
    if (++col % 7 === 0 && k < dim(ym)) cells += '</tr><tr>';
  }
  return {
    crumb: [e.name],
    html: `<div class="hero"><span class="avatar l">${esc(ini(e.name))}</span><div><h1>${esc(e.name)}</h1><div class="meta">${chip(e.role, 'sig')}${chip(PAYT[e.payType])}${e.active ? attChip(attDay(e, TODAY)) : chip('متوقف من ' + e.left, 'bad')}${e.phone ? `<span>${ic('phone')} ${n_(esc(e.phone))}</span>` : ''}<span>بدأ ${d(e.hire)}</span></div></div>
    <div class="acts">${btn('صرف المرتب', 'paySal', { e: id, m: ym }, 's', 'cash')}${btn('سلفة', 'newAdvance', { id }, '', 'wallet')}${btn('تعديل', 'edit', { type: 'employee', id }, '', 'edit')}${btn(e.active ? 'إيقاف' : 'تفعيل', 'toggleEmp', { id }, e.active ? 'd' : '')}</div></div>
    <div class="kpis">${kpi('coins', 'مستحق ' + MONTHS[ym.slice(5)], m(c.gross), 'مرتب ' + fmt(c.b.base) + ' + زيارات ' + fmt(c.visits), 'payroll?m=' + ym, 'si')}${kpi('cash', 'اتصرف له', m(c.paid), c.recs.length ? c.recs.length + ' مرة' : 'لسه', 'payroll?m=' + ym, 'go')}${kpi('alert', c.net < 0 ? 'مصروف زيادة' : 'باقي له', m(Math.abs(c.net)), c.ded ? 'بعد خصم سلف ' + fmt(c.ded) : '', 'payroll?m=' + ym, c.net > 0 ? 'wa' : '')}${kpi('wallet', 'سلف عليه', m(sum(advs, advLeft)), '', 'advances')}</div>
    <div class="grid g21"><div class="stack">
      ${card('الحضور', `<div class="tw"><table class="att cal"><thead><tr>${['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${cells}</tr></tbody></table></div><p class="mut" style="font-size:12.5px;margin:10px 0 0">اضغط على أي يوم لتسجيل وقت الحضور والانصراف. النقطة معناها إنه كان في زيارة.</p>`, monthSw('employees/' + id, ym))}
      ${card('الزيارات وأجره فيها', mini(['الأمر', 'العميل', 'التاريخ', 'الحالة', 'أجره', 'الدفع'], jobs.slice(0, 30).map(j => { const p = j.pay[id]; return [`${jL(j.id)} ${esc(j.title)}`, cL(j.customerId), d(j.date), chip(j.status), p ? m(p.amount) : '—', p && p.amount ? payModeChip(p) : '—']; }), 'لم يُكلَّف بزيارات بعد'), '', true)}</div>
    <div class="stack">
      ${card('حساب مرتب ' + MONTHS[ym.slice(5)], kv(payBreak(e, c)))}
      ${card('المصروف له', mini(['الشهر', 'المبلغ', 'التاريخ', ''], recs.map(p => [ymLabel(p.ym), m(p.amount), d(p.date), ib('trash', 'del', { type: 'payrec', id: p.id }, 'إلغاء الصرف', 'd')]), 'لم يُصرف شيء'), '', true)}
      ${card('السلف', mini(['التاريخ', 'المبلغ', 'باقي منها', ''], advs.map(a => [d(a.date), m(a.amount), m(advLeft(a)), edDel('advance', a.id)]), 'لا توجد سلف'), btn('سلفة', 'newAdvance', { id }, 'sm', 'plus'), true)}</div></div>`
  };
};
const payModeLbl = { due: 'لسه مادفعتش', cash: 'اتدفع نقدًا', salary: 'مع المرتب' };
const payModeChip = p => chip(p.mode === 'cash' ? 'اتدفع ' + p.date : payModeLbl[p.mode], p.mode === 'cash' ? 'ok' : p.mode === 'due' ? 'warn' : 'inf');
const payBreak = (e, c) => { const b = c.b; return [
  ['النظام', payLbl(e)], ['أيام الحضور', b.P + ' يوم'], ['ساعات الشغل', hm(b.worked)], b.A ? ['الغياب', b.A + ' يوم'] : null, b.late ? ['تأخير', hm(b.late) + ' ساعة'] : null, b.ot ? ['ساعات إضافية', hm(b.ot) + (DB.settings.otOn ? '' : ' (غير محسوبة)')] : null,
  ['المرتب قبل الخصم', m(b.wage)], b.absDed ? ['خصم الغياب', '−' + m(b.absDed)] : null, b.shortDed ? ['خصم ساعات ناقصة', '−' + m(b.shortDed)] : null, b.otPay ? ['أجر الإضافي', '+' + m(b.otPay)] : null, c.visits ? ['أجر الزيارات', '+' + m(c.visits)] : null,
  ['إجمالي المستحق', `<b>${m(c.gross)}</b>`], c.bonus ? ['مكافآت', '+' + m(c.bonus)] : null, c.pen ? ['جزاءات', '−' + m(c.pen)] : null, c.paid ? ['اتصرف', '−' + m(c.paid)] : null, sum(c.recs, r => r.ded) ? ['سلف اتخصمت', '−' + m(sum(c.recs, r => r.ded))] : null, c.ded ? ['سلف هتتخصم', '−' + m(c.ded)] : null, ['الباقي له', `<b>${mc(c.net)}</b>`]]; };

/* ===================== الحضور والانصراف ===================== */
const attCalc = a => ({ h: a.worked != null ? `<b class="num">${hm(a.worked)}</b>${a.worked > 960 ? ' ' + chip('راجع الوقت', 'bad') : ''}` : a.open ? '<span class="mut">لسه مانصرفش</span>' : '—', l: a.late ? `<span class="bad num">${hm(a.late)}</span>` : '—', o: a.ot ? `<span class="ok num">${hm(a.ot)}</span>` : '—', s: a.short ? `<span class="warn num">${hm(a.shortMin)}</span>` : '—' });
const attRow = (e, dt) => {
  const a = attDay(e, dt), rec = attRec(e.id, dt), sh = shiftOf(e), x = attCalc({ ...a, shortMin: a.short * sh.min }), j = DB.jobs.find(q => q.status !== CANCEL && q.assigned.includes(e.id) && q.date <= dt && addDays(q.date, q.days - 1) >= dt);
  return `<tr data-e="${e.id}" data-d="${dt}"><td>${eL(e.id)}<div class="mut" style="font-size:12px">${j ? jL(j.id) + ' ' + esc(j.title) : 'ميعاده ' + n_(sh.start)}</div></td>
  <td>${seg('st_' + e.id, [['P', 'حاضر'], ['A', 'غائب'], ['O', 'إجازة']], rec ? rec.st : a.off ? 'O' : '', 'data-chg="attSt"')}</td>
  <td><span class="tm"><input type="time" value="${a.in}" data-chg="attT" data-k="in" aria-label="وقت حضور ${esc(e.name)}">${dt === TODAY ? `<button class="btn sm s" data-act="attNow" data-k="in" ${a.in ? 'hidden' : ''}>حضر الآن</button>` : ''}</span></td>
  <td><span class="tm"><input type="time" value="${a.out}" data-chg="attT" data-k="out" aria-label="وقت انصراف ${esc(e.name)}">${dt === TODAY ? `<button class="btn sm" data-act="attNow" data-k="out" ${a.in && !a.out ? '' : 'hidden'}>انصرف الآن</button>` : ''}</span></td>
  <td class="x-h">${x.h}</td><td class="x-l">${x.l}</td><td class="x-s">${x.s}</td><td class="x-o">${x.o}</td><td>${ib('x', 'attClear', {}, 'مسح تسجيل اليوم')}</td></tr>`;
};
/* تحديث خانات السطر فقط، عشان الكتابة في خانة الوقت متتقطعش */
function attPatch(tr) {
  const e = by(DB.employees, tr.dataset.e), a = attDay(e, tr.dataset.d), x = attCalc({ ...a, shortMin: a.short * shiftOf(e).min });
  $('.x-h', tr).innerHTML = x.h; $('.x-l', tr).innerHTML = x.l; $('.x-s', tr).innerHTML = x.s; $('.x-o', tr).innerHTML = x.o;
  const rec = attRec(e.id, tr.dataset.d), code = rec ? rec.st : a.off ? 'O' : ''; $$('input[type=radio]', tr).forEach(r => r.checked = r.value === code);
  $$('input[type=time]', tr).forEach(i => { if (i !== document.activeElement) i.value = a[i.dataset.k]; });
  const bi = $('[data-act=attNow][data-k=in]', tr), bo = $('[data-act=attNow][data-k=out]', tr); if (bi) bi.hidden = !!a.in; if (bo) bo.hidden = !(a.in && !a.out);
  const s = $('#attsum'); if (s) s.innerHTML = attSum(tr.dataset.d); save(); renderNav('attendance');
}
CHG.attSt = el => { const tr = el.closest('tr'); setAtt(tr.dataset.e, tr.dataset.d, { st: el.value }); attPatch(tr); };
CHG.attT = el => { const tr = el.closest('tr'), k = el.dataset.k, r = attRec(tr.dataset.e, tr.dataset.d); if (!el.value && !r) return; if (k === 'out' && el.value && !(r && r.in)) { el.value = ''; return toast('سجّل وقت الحضور الأول', true); } setAtt(tr.dataset.e, tr.dataset.d, k === 'in' && !el.value ? { st: 'P', in: '', out: '' } : { st: 'P', [k]: el.value }); attPatch(tr); };
ACT.attNow = (ds, el) => { const tr = el.closest('tr'); setAtt(tr.dataset.e, tr.dataset.d, { st: 'P', [ds.k]: nowHM() }); attPatch(tr); toast(ds.k === 'in' ? 'تم تسجيل الحضور ' + nowHM() : 'تم تسجيل الانصراف ' + nowHM()); };
ACT.attClear = (ds, el) => { const tr = el.closest('tr'); setAtt(tr.dataset.e, tr.dataset.d, null); $$('input[type=time]', tr).forEach(i => i.value = ''); attPatch(tr); };
ACT.attAll = ds => { const l = attEmps(ds.d).filter(e => !attRec(e.id, ds.d)); if (!l.length) return toast('كل الموظفين متسجلين', true); confirmBox(`تسجيل حضور ${l.length} موظف لسه متسجلوش، كل واحد في ميعاد حضوره؟`, () => { l.forEach(e => setAtt(e.id, ds.d, { st: 'P', in: shiftOf(e).start })); toast('تم تسجيل الحضور'); rerender(); }, 'تسجيل الحضور'); };
ACT.attOut = ds => { const l = attEmps(ds.d).filter(e => attDay(e, ds.d).open); if (!l.length) return toast('مفيش حد مستني انصراف', true); formModal('انصراف الكل', [{ n: 't', l: 'وقت الانصراف', t: 'time', v: ds.d === TODAY ? nowHM() : '', req: 1, w: 'full', hint: l.map(e => e.name).join('، ') }], o => { l.forEach(e => setAtt(e.id, ds.d, { out: o.t })); toast('تم تسجيل الانصراف'); rerender(); }, { ok: 'تسجيل الانصراف' }); };
CHG.attDate = el => { if (el.value) location.hash = '#/attendance?d=' + (el.value > TODAY ? TODAY : el.value); };
const attEmps = dt => DB.employees.filter(e => e.hire <= dt && (!e.left || e.left >= dt));
const attSum = dt => { const l = attEmps(dt).map(e => attDay(e, dt)); return `<span>${chip(l.filter(a => a.code === 'P').length + ' حاضر', 'ok')}</span><span>${chip(l.filter(a => a.code === 'A').length + ' غائب', 'bad')}</span><span>${chip(l.filter(a => a.code === 'N').length + ' لم يُسجّل', 'warn')}</span><span>${chip('إجمالي ' + hm(sum(l, a => a.worked || 0)) + ' ساعة')}</span>`; };
PAGES.attendance = () => {
  if (!DB.employees.length) return { html: pgh('الحضور والانصراف', '', '') + emptyBox('clock', 'لسه مفيش موظفين', 'أضف الموظفين الأول، وبعدها هتسجل وقت حضور وانصراف كل واحد من هنا.', btn('إضافة موظف', 'newEmployee', {}, 'p', 'plus')) };
  const mv = QP.v === 'month' || QP.m, tabs = `<div class="tabs"><a href="#/attendance" class="${mv ? '' : 'on'}">تسجيل اليوم</a><a href="#/attendance?v=month" class="${mv ? 'on' : ''}">سجل الشهر</a></div>`;
  if (!mv) {
    const dt = /^\d{4}-\d\d-\d\d$/.test(QP.d || '') && QP.d <= TODAY ? QP.d : TODAY, l = attEmps(dt);
    return { html: pgh('الحضور والانصراف', 'سجّل الوقت، والساعات والتأخير والمرتب بيتحسبوا لوحدهم', btn('حضور الكل', 'attAll', { d: dt }, 'p', 'check') + btn('انصراف الكل', 'attOut', { d: dt }, '', 'clock')) + tabs +
      `<div class="tools"><div class="mnav"><a class="ib" href="#/attendance?d=${addDays(dt, -1)}" title="اليوم السابق" aria-label="اليوم السابق">${ic('right')}</a><label><span>${dt === TODAY ? 'اليوم، ' : ''}${DAYN[dow(dt)]} ${dt}</span><input type="date" value="${dt}" max="${TODAY}" data-chg="attDate" aria-label="اختر اليوم"></label>${dt < TODAY ? `<a class="ib" href="#/attendance?d=${addDays(dt, 1)}" title="اليوم التالي" aria-label="اليوم التالي">${ic('left')}</a>` : ''}</div><div class="row" id="attsum">${attSum(dt)}</div></div>` +
      `<section class="card"><div class="tw"><table class="t attd" id="tblatt"><thead><tr><th>الموظف</th><th>الحالة</th><th>الحضور</th><th>الانصراف</th><th>ساعات الشغل</th><th>تأخير</th><th>ساعات ناقصة</th><th>إضافي</th><th></th></tr></thead><tbody>${l.length ? l.map(e => attRow(e, dt)).join('') : '<tr><td colspan="9"><div class="empty">لا يوجد موظفين بدأوا الشغل في اليوم ده</div></td></tr>'}</tbody></table></div></section><p class="mut" style="font-size:12.5px">لو الانصراف بعد نص الليل اكتب الوقت عادي وهيتحسب على نفس اليوم. مواعيد الشغل وفترة السماح والإضافي من <a class="lnk" href="#/settings">الإعدادات</a>.</p>` };
  }
  const ym = monthOf(), days = Array.from({ length: dim(ym) }, (_, k) => ym + '-' + pad(k + 1)), emps = DB.employees.filter(e => ymOf(e.hire) <= ym && (!e.left || ymOf(e.left) >= ym));
  const rows = emps.map(e => {
    const b = payBase(e, ym);
    return `<tr><td class="n">${eL(e.id)}</td><td class="sum">${b.P}</td><td class="sum">${hm(b.worked)}</td><td class="sum">${b.late ? hm(b.late) : '—'}</td><td class="sum">${b.ot ? hm(b.ot) : '—'}</td><td class="sum bad">${b.A || '—'}</td>${days.map(dt => { const dis = dt > TODAY || dt < e.hire || (e.left && dt > e.left), a = attDay(e, dt); return `<td class="c ${dis ? 'N' : a.code === 'P' && a.short ? 'H' : a.code}" ${dis ? '' : `data-act="attEdit" data-e="${e.id}" data-d="${dt}"`} title="${esc(e.name)} ${dt} ${attLbl[a.code]}${a.in ? ' ' + a.in + (a.out ? ' إلى ' + a.out : '') : ''}">${dis ? '' : a.worked != null ? hm(a.worked) : a.open ? '…' : { P: '✓', A: '✕', O: '–', N: '+' }[a.code]}</td>`; }).join('')}</tr>`;
  }).join('');
  return { html: pgh('الحضور والانصراف', 'الرقم في الخانة هو ساعات الشغل. اضغط أي خانة لتعديلها', '') + tabs + `<div class="tools">${monthSw('attendance', ym)}<div class="legend"><span><i style="background:var(--ok-bg)"></i>يوم كامل</span><span><i style="background:var(--amb-bg)"></i>ساعات ناقصة</span><span><i style="background:var(--bad-bg)"></i>غياب</span><span><i style="background:var(--gray-bg)"></i>إجازة</span><span>… لسه مانصرفش</span></div></div><section class="card"><div class="cb"><div class="tw"><table class="att mon"><thead><tr><th></th><th>أيام</th><th>ساعات</th><th>تأخير</th><th>إضافي</th><th>غياب</th>${days.map(dt => `<th class="${isOff(dt) ? 'fri' : ''}" title="${DAYN[dow(dt)]}">${+dt.slice(8)}</th>`).join('')}</tr></thead><tbody>${rows || '<tr><td>لا يوجد موظفين في الشهر ده</td></tr>'}</tbody></table></div></div></section>` };
};
ACT.attEdit = ds => {
  const e = by(DB.employees, ds.e), a = attDay(e, ds.d), rec = attRec(ds.e, ds.d);
  formModal(`${e.name}، ${DAYN[dow(ds.d)]} ${ds.d}`, [{ n: 'st', l: 'الحالة', t: 'seg', w: 'full', opts: [['P', 'حاضر'], ['A', 'غائب'], ['O', 'إجازة']], v: rec ? rec.st : 'P' }, { n: 'in', l: 'وقت الحضور', t: 'time', v: rec ? a.in : shiftOf(e).start }, { n: 'out', l: 'وقت الانصراف', t: 'time', v: a.out }, { n: 'note', l: 'ملاحظة', w: 'full', v: a.note }], (o, bg) => {
    if (o.st === 'P' && o.out && !o.in) return markBad(inp(bg, 'in'), 'اكتب وقت الحضور');
    setAtt(ds.e, ds.d, { st: o.st, in: o.in, out: o.out, note: o.note }); toast('تم الحفظ'); rerender();
  }, { foot: rec ? `<button type="button" class="btn d" style="margin-inline-start:auto" data-act="attDel" data-e="${ds.e}" data-d="${ds.d}">مسح تسجيل اليوم</button>` : '' });
};
ACT.attDel = (ds, el) => { setAtt(ds.e, ds.d, null); closeModal(el.closest('.modal-bg')); toast('تم المسح'); rerender(); };

/* ===================== كشف المرتبات ===================== */
PAGES.payroll = () => {
  if (!DB.employees.length) return { html: pgh('كشف المرتبات', '', '') + emptyBox('coins', 'لسه مفيش موظفين', 'المرتبات بتتحسب من الحضور والزيارات بعد إضافة الموظفين.', btn('إضافة موظف', 'newEmployee', {}, 'p', 'plus')) };
  const ym = monthOf(), T = { g: 0, d: 0, p: 0, n: 0 };
  const list = DB.employees.map(e => ({ e, c: payrollCalc(e.id, ym) })).filter(x => x.c.b.days || x.c.gross || x.c.recs.length);
  const rows = list.map(({ e, c }) => {
    T.g += c.gross + c.bonus - c.pen; T.d += c.ded + sum(c.recs, r => r.ded); T.p += c.paid; T.n += c.net;
    return { href: 'employees/' + e.id + '?m=' + ym, st: c.left > 0 ? 'due' : c.recs.length ? 'paid' : '', c: [`<b>${esc(e.name)}</b><div class="mut" style="font-size:12px">${payLbl(e)}</div>`, `${c.b.P} يوم<div class="mut" style="font-size:12px">${n_(hm(c.b.worked))} ساعة</div>`, c.b.A ? `<span class="bad">${c.b.A}</span>` : '—', m(c.b.base), c.visits ? m(c.visits) : '—', c.bonus || c.pen ? mc(c.bonus - c.pen) : '—', c.ded || c.recs.some(r => r.ded) ? `<span class="bad">−${fmt(c.ded + sum(c.recs, r => r.ded))}</span>` : '—', c.paid ? m(c.paid) : '—', `<b>${mc(c.net)}</b>`, c.left > 0 ? btn(c.net > 0 ? 'صرف' : 'خصم السلفة', 'paySal', { e: e.id, m: ym }, 'sm s') : c.recs.length ? chip('خالص', 'ok') : ''] };
  });
  const recs = DB.payroll.filter(p => p.ym === ym), open = sum(list, x => x.c.b.open);
  return { html: pgh('كشف المرتبات', 'المستحق من الحضور + أجر الزيارات المحوّل للمرتب − السلف − اللي اتصرف', list.some(x => x.c.left > 0) ? btn('صرف الكل', 'payAll', { m: ym }, 'p', 'cash') : '') + `<div class="tools">${monthSw('payroll', ym)}</div>` +
    `<div class="kpis">${kpi('coins', 'إجمالي المستحق', m(T.g), ym === curYm() ? 'لحد النهارده' : 'الشهر كامل', 'payroll?m=' + ym, 'si')}${kpi('wallet', 'سلف مخصومة', m(T.d), '', 'advances', 'wa')}${kpi('check', 'اتصرف', m(T.p), recs.length + ' عملية صرف', 'treasury?f=مرتب', 'go')}${kpi('alert', 'باقي للصرف', m(T.n), '', 'payroll?m=' + ym, T.n > 0 ? 'al' : 'go')}</div>` +
    (open ? `<div class="note w" style="margin-bottom:14px">فيه ${open} يوم متسجل فيهم حضور من غير انصراف، واتحسبوا يوم كامل (واللي بالساعة متحسبلوش). <a class="lnk" href="#/attendance?v=month&m=${ym}">راجعهم في سجل الشهر</a></div>` : '') +
    table('tblpay', ['الموظف', 'الحضور', 'غياب', 'المرتب', 'زيارات', 'مكافأة وجزاء', 'سلف', 'اتصرف', 'الباقي', ''], rows, { pills: [['', 'الكل'], ['due', 'باقي له'], ['paid', 'خالص']], ph: 'ابحث عن موظف', foot: rows.length ? `<tr><td colspan="5">الإجمالي ${m(T.g)}</td><td></td><td>${T.d ? '−' + fmt(T.d) : '—'}</td><td>${m(T.p)}</td><td>${mc(T.n)}</td><td></td></tr>` : '' }) + '<div style="height:16px"></div>' +
    card('عمليات الصرف في ' + ymLabel(ym), mini(['التاريخ', 'الموظف', 'المصروف', 'مكافأة', 'جزاء', 'سلف مخصومة', 'الطريقة', ''], recs.slice().reverse().map(p => [d(p.date), eL(p.empId), `<b>${m(p.amount)}</b>`, p.bonus ? m(p.bonus) : '—', p.pen ? m(p.pen) : '—', p.ded ? m(p.ded) : '—', esc(p.method), ib('trash', 'del', { type: 'payrec', id: p.id }, 'إلغاء الصرف', 'd')]), 'لم يُصرف شيء في الشهر ده'), '', true) };
};
ACT.paySal = ds => {
  const e = by(DB.employees, ds.e), c = payrollCalc(ds.e, ds.m);
  formModal(`صرف مرتب ${e.name}، ${ymLabel(ds.m)}`, [{ t: 'html', html: `<div class="calc">${[['المستحق', c.gross], c.settled ? ['اتحاسب قبل كده', -c.settled] : null, c.ded ? ['سلف', -c.ded] : null].filter(Boolean).map(x => `<div><span>${x[0]}</span><b>${mc(x[1])}</b></div>`).join('')}<div class="tot"><span>الصافي</span><b id="psn"></b></div></div>${ds.m === curYm() ? '<p class="mut" style="font-size:12.5px;margin:8px 0 0">ده المستحق لحد النهارده. باقي أيام الشهر هتتحسب عادي وتتصرف بعدين.</p>' : ''}` },
    { n: 'bonus', l: 'مكافأة', t: 'number', min: 0 }, { n: 'pen', l: 'جزاء', t: 'number', min: 0 }, { n: 'amount', l: 'هتصرف كام دلوقتي', t: 'number', min: 0, req: 1, v: Math.max(0, c.net), hint: 'تقدر تصرف جزء والباقي يفضل مستحق' }, { n: 'method', l: 'طريقة الدفع', t: 'list', k: 'payMethod' }, { n: 'date', l: 'التاريخ', t: 'date', v: TODAY, req: 1 }],
    (o, bg) => {
      const bonus = +o.bonus || 0, pen = +o.pen || 0, amt = +o.amount, N = calc(bonus, pen); if (pen > Math.max(0, c.left)) return markBad(inp(bg, 'pen'), 'الجزاء أكبر من المستحق');
      if (amt > N) return markBad(inp(bg, 'amount'), 'أكبر من الصافي ' + fmt(N) + '. لو عايز تديله زيادة اكتبها مكافأة أو سلفة'); if (!amt && !pen && !c.ded) return markBad(inp(bg, 'amount'), 'اكتب المبلغ');
      paySalary(ds.e, ds.m, { bonus, pen, amount: amt, date: o.date, method: o.method }); warnCash('تم صرف المرتب'); rerender();
    }, { ok: 'صرف', onOpen: bg => { const up = t => { const n = calc(+inp(bg, 'bonus').value || 0, +inp(bg, 'pen').value || 0); $('#psn', bg).innerHTML = m(n); if (t) inp(bg, 'amount').value = n; }; inp(bg, 'bonus').oninput = inp(bg, 'pen').oninput = () => up(1); up(); } });
  function calc(b, p) { const room = Math.max(0, r2(c.left - p)); return r2(room - Math.min(room, c.advOut) + b); }
};
ACT.payAll = ds => { const l = DB.employees.map(e => ({ e, c: payrollCalc(e.id, ds.m) })).filter(x => x.c.left > 0), t = sum(l, x => x.c.net); confirmBox(`صرف الباقي لـ ${l.length} موظف عن ${ymLabel(ds.m)} بإجمالي <b>${m(t)}</b> من ${esc(DB.lists.payMethod[0])}؟`, () => { l.forEach(x => paySalary(x.e.id, ds.m, {})); warnCash('تم صرف كل المرتبات'); rerender(); }, 'صرف الكل'); };
DELS.payrec = { href: 'payroll', get: id => by(DB.payroll, id), name: p => `صرف ${fmt(p.amount)} ج.م لـ ${by(DB.employees, p.empId).name}`, title: 'إلغاء الصرف', note: 'المبلغ هيرجع للخزينة، والسلف المخصومة هترجع على الموظف.', run: id => { DB.payroll = DB.payroll.filter(p => p.id !== id); } };
const warnCash = msg => { const b = treasuryBalance(); if (b < 0) toast(msg + '. تنبيه: رصيد الخزينة بالسالب ' + fmt(b), true); else toast(msg); };

/* ===================== السلف ===================== */
FORMS.advance = (rec, done, o = {}) => { const a = rec || { empId: o.emp || '', date: TODAY, deductMonth: curYm() }, used = rec ? r2(rec.amount - advLeft(rec)) : 0; formModal(rec ? 'تعديل سلفة' : 'سلفة جديدة', [{ n: 'empId', l: 'الموظف', t: 'ent', k: 'employee', v: a.empId, req: 1, w: 'full' }, { n: 'amount', l: 'المبلغ', t: 'number', min: used || 0.01, req: 1, v: a.amount }, { n: 'date', l: 'التاريخ', t: 'date', v: a.date, req: 1 }, { n: 'deductMonth', l: 'تتخصم من مرتب شهر', t: 'month', v: a.deductMonth, req: 1, hint: 'لو المرتب مكفّاش، الباقي يترحّل للشهر اللي بعده' }, { n: 'method', l: 'طريقة الدفع', t: 'list', k: 'payMethod', v: a.method }, { n: 'note', l: 'ملاحظة', w: 'full', v: a.note }], (d, bg) => { if (used && d.empId !== rec.empId) return markBad(inp(bg, 'empId'), 'اتخصم جزء منها، مينفعش تتنقل لموظف تاني'); d.amount = +d.amount; const x = rec || { id: 'a' + nid('a') }; Object.assign(x, d); if (!rec) DB.advances.push(x); fin(x, done, null, 'تم الحفظ'); if (treasuryBalance() < 0) warnCash('تم الحفظ'); }, fo('advance', rec, o)); };
DELS.advance = { href: 'advances', get: id => by(DB.advances, id), name: a => `سلفة ${by(DB.employees, a.empId).name} بمبلغ ${fmt(a.amount)}`, check: id => { const a = by(DB.advances, id); return advLeft(a) < a.amount ? 'اتخصم جزء من السلفة دي من المرتب. الغِ صرف المرتب الأول.' : ''; }, run: id => { DB.advances = DB.advances.filter(x => x.id !== id); } };
ACT.newAdvance = ds => FORMS.advance(null, null, { emp: ds.id });
PAGES.advances = () => {
  const rows = DB.advances.slice().sort((a, b) => a.date < b.date ? 1 : -1).map(a => { const l = advLeft(a); return { href: 'employees/' + a.empId, st: l > 0 ? 'open' : 'done', c: [d(a.date), eL(a.empId), m(a.amount), m(l), ymLabel(a.deductMonth), esc(a.note || '—'), l <= 0 ? chip('اتخصمت', 'ok') : l < a.amount ? chip('اتخصم جزء', 'warn') : chip('لسه', 'warn'), edDel('advance', a.id)] }; });
  return { html: pgh('السلف', 'السلفة بتطلع من الخزينة وتتخصم لوحدها وقت صرف المرتب', btn('سلفة جديدة', 'newAdvance', {}, 'p', 'plus')) + `<div class="kpis">${kpi('wallet', 'إجمالي السلف', m(sum(DB.advances, a => a.amount)), DB.advances.length + ' سلفة', 'advances', 'si')}${kpi('clock', 'لسه متخصمتش', m(sum(DB.advances, advLeft)), '', 'advances?f=open', 'wa')}</div>` + table('tbladv', ['التاريخ', 'الموظف', 'المبلغ', 'الباقي', 'تتخصم من', 'ملاحظة', 'الحالة', ''], rows, { pills: [['', 'الكل'], ['open', 'لسه'], ['done', 'اتخصمت']], empty: 'لا توجد سلف' }) };
};
