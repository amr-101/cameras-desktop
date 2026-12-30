'use strict';
/* ===================== التاريخ والأدوات ===================== */
const KEY = 'camera-shop-v1';
const pad = n => String(n).padStart(2, '0');
const isoOf = t => t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
let TODAY = isoOf(new Date());
const nowHM = () => { const t = new Date(); return pad(t.getHours()) + ':' + pad(t.getMinutes()); };
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + n); return isoOf(t); };
const dim = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const addYm = (ym, n) => { const [y, m] = ym.split('-').map(Number); const t = new Date(y, m - 1 + n, 1, 12); return t.getFullYear() + '-' + pad(t.getMonth() + 1); };
const addMonths = (d, n) => { const ym = addYm(d.slice(0, 7), n); return ym + '-' + pad(Math.min(+d.slice(8), dim(ym))); };
const diffDays = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
const ymOf = d => (d || '').slice(0, 7);
const curYm = () => TODAY.slice(0, 7);
const dow = d => new Date(d + 'T12:00:00').getDay();
const MONTHS = { '01': 'يناير', '02': 'فبراير', '03': 'مارس', '04': 'أبريل', '05': 'مايو', '06': 'يونيو', '07': 'يوليو', '08': 'أغسطس', '09': 'سبتمبر', '10': 'أكتوبر', '11': 'نوفمبر', '12': 'ديسمبر' };
const ymLabel = ym => MONTHS[ym.slice(5)] + ' ' + ym.slice(0, 4);
const DAYN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const lastMonths = (n, end) => Array.from({ length: n }, (_, k) => addYm(end || curYm(), k - n + 1));
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
/* بحث عربي: أحمد = احمد، فاطمة = فاطمه، والأرقام ١٢٣ = 123 */
const toEn = s => String(s).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/٫/g, '.');
const normAr = s => toEn(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const sum = (a, f) => r2(a.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0));
const by = (arr, id) => arr.find(x => x.id === id);

/* ===================== التخزين ===================== */
let DB = null;
const nid = (p, start = 0) => { DB.seq[p] = (DB.seq[p] || start) + 1; return DB.seq[p]; };

/* نظام فاضي تمامًا: إعدادات وقوائم اختيار فقط، بدون أي سجلات */
function fresh() {
  return {
    v: 1, seq: {},
    settings: { shop: '', phone: '', addr: '', opening: 0, shiftStart: '09:00', shiftHours: 8, grace: 15, offDays: [5], otOn: false, otRate: 1, lastBackup: null, created: isoOf(new Date()) },
    lists: {
      custType: ['فرد', 'نشاط تجاري', 'شركة', 'مؤسسة'],
      custSrc: ['زيارة المحل', 'ترشيح', 'فيسبوك', 'واتساب', 'إعلان'],
      payMethod: ['نقدي', 'فودافون كاش', 'إنستا باي', 'تحويل بنكي', 'شيك'],
      expCat: ['إيجار', 'كهرباء ومياه', 'إنترنت وهاتف', 'وقود ومواصلات', 'دعاية وتسويق', 'أدوات وعُدد', 'صيانة سيارة', 'مصاريف تشغيل', 'ضيافة', 'أخرى'],
      prodCat: ['كاميرات', 'أجهزة تسجيل', 'هارد ديسك', 'كابلات', 'ملحقات', 'شبكات', 'شاشات', 'خدمات'],
      brand: ['Hikvision', 'Dahua', 'أخرى'],
      unit: ['قطعة', 'متر', 'لفة', 'علبة', 'خدمة'],
      jobType: ['تركيب', 'صيانة', 'معاينة'],
      prio: ['عادية', 'عالية', 'منخفضة'],
      role: ['فني تركيب', 'فني صيانة', 'مساعد فني', 'مشرف تركيبات', 'مبيعات', 'محاسب', 'سائق'],
      terms: ['نقدي', 'آجل 15 يوم', 'آجل 30 يوم'],
      ticketType: ['عطل', 'ضمان / RMA', 'طلب توسعة', 'استفسار'],
      moveReason: ['رصيد أول المدة', 'جرد', 'تالف', 'مفقود'],
    },
    checklists: {
      'تركيب': ['معاينة الموقع وتحديد المسارات', 'سحب الكابلات', 'تركيب الكاميرات', 'تركيب جهاز التسجيل والهارد', 'ضبط التسجيل والرؤية الليلية', 'تفعيل المشاهدة عن الموبايل', 'تغيير كلمات المرور الافتراضية', 'تدريب العميل والتسليم'],
      'صيانة': ['فحص العطل', 'تنظيف العدسات والأجهزة', 'اختبار التسجيل والتشغيل الرجعي', 'فحص الهارد والتخزين', 'إبلاغ العميل بالنتيجة'],
      'معاينة': ['زيارة الموقع', 'تحديد أماكن الكاميرات', 'قياس أطوال الكابلات', 'تحديد مدة التسجيل المطلوبة', 'تصوير الموقع'],
    },
    employees: [], att: {}, advances: [], payroll: [], customers: [], suppliers: [], products: [], serials: [], moves: [],
    purchases: [], invoices: [], devices: [], jobs: [], tickets: [], contracts: [], quotes: [], rentals: [], expenses: [], manual: [],
  };
}
/* يكمّل أي حقول ناقصة عند فتح نسخة قديمة أو استرجاع نسخة احتياطية */
function normalize(D) {
  const F = fresh();
  Object.keys(F).forEach(k => { if (D[k] == null) D[k] = F[k]; });
  Object.keys(F.settings).forEach(k => { if (D.settings[k] === undefined) D.settings[k] = F.settings[k]; });
  const T = { employees: { rates: [], active: true, left: null, hire: '2026-01-01' }, customers: { sites: [] }, products: { stock: 0, cost: 0, price: 0, min: 0, warranty: 0 }, invoices: { lines: [], payments: [], discount: 0 }, purchases: { lines: [], payments: [] }, quotes: { lines: [], discount: 0 }, jobs: { pay: {}, receipts: [], materials: [], checklist: [], assigned: [], days: 1, fee: 0, title: '' }, contracts: { payments: [], visits: 1 }, payroll: { advs: [], bonus: 0, pen: 0, ded: 0 }, rentals: { rates: [] } };
  Object.keys(T).forEach(k => D[k].forEach(x => Object.keys(T[k]).forEach(p => { if (x[p] == null) x[p] = JSON.parse(JSON.stringify(T[k][p])); })));
  [...D.invoices, ...D.purchases].forEach(x => x.lines.forEach(l => { l.serials = l.serials || []; })); D.jobs.forEach(j => j.materials.forEach(l => { l.serials = l.serials || []; }));
  Object.keys(F.lists).forEach(k => { if (!Array.isArray(D.lists[k]) || !D.lists[k].length) D.lists[k] = F.lists[k]; });
  return D;
}
/* يرفض نسخة احتياطية ناقصة: أي سجل بيشاور على سجل مش موجود */
function brokenRefs(D) {
  const has = (k, id) => D[k].some(x => x.id === id), bad = [], ck = (k, id, w) => { if (id && !has(k, id)) bad.push(w); };
  D.jobs.forEach(j => { if (!has('customers', j.customerId)) bad.push(j.id); [...j.assigned, ...Object.keys(j.pay)].forEach(e => ck('employees', e, j.id)); j.materials.forEach(l => ck('products', l.pid, j.id)); ck('invoices', j.invoiceId, j.id); });
  ['invoices', 'quotes', 'contracts', 'tickets', 'devices'].forEach(k => D[k].forEach(x => { if (!has('customers', x.customerId)) bad.push(x.id); (x.lines || []).forEach(l => { if (!has('products', l.pid)) bad.push(x.id); }); }));
  D.purchases.forEach(x => { if (!has('suppliers', x.supplierId)) bad.push(x.id); x.lines.forEach(l => { if (!has('products', l.pid)) bad.push(x.id); }); }); D.devices.forEach(x => ck('products', x.pid || '-', x.id));
  [...D.payroll, ...D.advances].forEach(x => { if (!has('employees', x.empId)) bad.push(x.id); }); D.expenses.forEach(x => ck('rentals', x.rentId, x.id)); D.employees.forEach(e => { if (!e.rates.length) bad.push(e.id); }); D.rentals.forEach(e => { if (!e.rates.length) bad.push(e.id); });
  return [...new Set(bad)];
}
/* في البرنامج: البيانات في ملف على الجهاز. في المتصفح: localStorage */
const DESK = typeof window !== 'undefined' && window.desktop ? window.desktop : null; let LOADED = '';
let SAVE_OK = true, DBLEN = 0; const QUOTA = 5000000;
function save() { try { const s = JSON.stringify(DB); DBLEN = s.length; if (DESK) DESK.save(s); else localStorage.setItem(KEY, s); SAVE_OK = true; } catch (e) { SAVE_OK = false; if (typeof toast === 'function') toast('المتصفح رفض حفظ البيانات. نزّل نسخة احتياطية من الإعدادات فورًا', true); } }
function load() {
  let s = null; if (DESK) { const r = DESK.load(); s = r.data; LOADED = r.from; } else try { s = localStorage.getItem(KEY); } catch (e) { }
  if (s) { try { DB = normalize(JSON.parse(s)); DBLEN = s.length; if (DESK && LOADED !== 'main') save(); return; } catch (e) { try { localStorage.setItem(KEY + '-damaged', s); } catch (_) { } } }
  DB = fresh(); if (LOADED !== 'damaged') save();
}

/* ===================== الحضور بالساعة ===================== */
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hm = min => { min = Math.round(min); return Math.floor(min / 60) + ':' + pad(min % 60); };
const spanMin = (a, b) => { let x = toMin(b) - toMin(a); if (x < 0) x += 1440; return x; };
const shiftOf = e => ({ start: e.shiftStart || DB.settings.shiftStart, min: Math.round((+e.shiftHours || +DB.settings.shiftHours || 8) * 60) });
const isOff = d => DB.settings.offDays.includes(dow(d));
const attRec = (eid, d) => (DB.att[eid] || {})[d] || null;
/* نتيجة يوم واحد: P حاضر، A غائب، O إجازة، N غير مسجل */
function attDay(e, d) {
  const rec = attRec(e.id, d), sh = shiftOf(e), off = isOff(d), g = +DB.settings.grace || 0;
  const o = { code: rec ? rec.st : off ? 'O' : 'N', in: '', out: '', note: rec ? rec.note || '' : '', worked: null, late: 0, ot: 0, short: 0, open: false, off };
  if (o.code !== 'P') return o;
  o.in = rec.in || ''; o.out = rec.out || '';
  if (o.in && !off) { const l = toMin(o.in) - toMin(sh.start); if (l > g) o.late = l; }
  if (o.in && o.out) {
    o.worked = spanMin(o.in, o.out);
    if (off) o.ot = o.worked;
    else if (sh.min - o.worked > g) o.short = (sh.min - o.worked) / sh.min;
    else if (o.worked - sh.min > g) o.ot = o.worked - sh.min;
  } else if (o.in) o.open = true;
  return o;
}
function setAtt(eid, d, patch) {
  DB.att[eid] = DB.att[eid] || {};
  if (patch === null) { delete DB.att[eid][d]; return; }
  const r = Object.assign({ st: 'P', in: '', out: '', note: '' }, DB.att[eid][d] || {}, patch);
  if (r.st !== 'P') { r.in = ''; r.out = ''; }
  DB.att[eid][d] = r;
}

/* ===================== المرتبات ===================== */
const PAYT = { daily: 'يومي', monthly: 'شهري', hourly: 'بالساعة', visit: 'بالزيارة' };
const rateAt = (e, d) => { let r = e.rates[0]; e.rates.forEach(x => { if (x.from <= d) r = x; }); return r; };
function setRate(e, from, payType, rate) { e.rates = (e.rates || []).filter(r => r.from < from); e.rates.push({ from, payType, rate }); e.payType = payType; e.rate = rate; }
/* حساب أساس المرتب من سجل الحضور، يوم بيوم، وبالسعر الساري في كل يوم */
function payBase(e, ym) {
  const n = dim(ym), first = ym + '-01', last = ym + '-' + pad(n), S = DB.settings;
  const from = e.hire > first ? e.hire : first; let to = last < TODAY ? last : TODAY; if (e.left && e.left < to) to = e.left;
  const o = { from, to, days: 0, P: 0, A: 0, O: 0, N: 0, worked: 0, late: 0, ot: 0, open: 0, wage: 0, absDed: 0, shortDed: 0, otPay: 0, base: 0 };
  if (from > to) return o;
  o.days = diffDays(to, from) + 1; const unit = o.days === n ? 30 / n : 1, k = S.otOn ? (+S.otRate || 0) : 0;
  for (let i = 0; i < o.days; i++) {
    const d = addDays(from, i), a = attDay(e, d), r = rateAt(e, d), sh = shiftOf(e).min;
    o[a.code]++; o.worked += a.worked || 0; o.late += a.late; o.ot += a.ot; if (a.open && d < TODAY) o.open++;
    if (r.payType === 'monthly') {
      const day = r.rate / 30; o.wage += day * unit;
      if (a.code === 'A') o.absDed += day; else if (a.code === 'P') { o.shortDed += day * a.short; o.otPay += a.ot / sh * day * k; }
    } else if (r.payType === 'daily' && a.code === 'P') {
      o.wage += r.rate;
      if (a.off) { if (a.worked != null && sh - a.worked > (+S.grace || 0)) o.shortDed += r.rate * (sh - a.worked) / sh; else if (a.worked > sh) o.otPay += (a.worked - sh) / sh * r.rate * k; }
      else { o.shortDed += r.rate * a.short; o.otPay += a.ot / sh * r.rate * k; }
    } else if (r.payType === 'hourly' && a.code === 'P' && a.worked != null) {
      o.wage += a.worked / 60 * r.rate; if (k > 1) o.otPay += a.ot / 60 * r.rate * (k - 1);
    }
  }
  o.base = Math.max(0, Math.round(o.wage - o.absDed - o.shortDed + o.otPay));
  ['wage', 'absDed', 'shortDed', 'otPay'].forEach(x => o[x] = r2(o[x]));
  return o;
}
const advLeft = a => r2(a.amount - sum(DB.payroll.flatMap(p => p.advs.filter(x => x.id === a.id)), x => x.amount));
const payRecs = (eid, ym) => DB.payroll.filter(p => p.empId === eid && p.ym === ym);
const recSettles = p => r2(p.amount - p.bonus + p.pen + p.ded);
/* المستحق قبل السلف = أساس + أجر زيارات محوّل للمرتب − ما تمت محاسبته */
function payLeft(eid, ym) {
  const e = by(DB.employees, eid), b = payBase(e, ym), recs = payRecs(eid, ym);
  const vjobs = DB.jobs.filter(j => ymOf(j.date) === ym && jobCounts(j) && j.pay[eid] && j.pay[eid].mode === 'salary');
  const visits = sum(vjobs, j => j.pay[eid].amount), gross = r2(b.base + visits), settled = sum(recs, recSettles);
  return { b, recs, visits, vjobs, gross, settled, left: r2(gross - settled) };
}
/* السلفة الواحدة تتخصم مرة واحدة: اللي هيتخصم من شهور أقدم لسه متصرفتش بيتشال من نصيب الشهر ده */
function payrollCalc(eid, ym) {
  const c = payLeft(eid, ym), all = DB.advances.filter(a => a.empId === eid && advLeft(a) > 0), advs = all.filter(a => a.deductMonth <= ym); let pool = 0;
  if (advs.length) { const first = advs.reduce((x, a) => a.deductMonth < x ? a.deductMonth : x, ym); for (let q = first; q < ym; q = addYm(q, 1)) { pool = r2(pool + sum(all.filter(a => a.deductMonth === q), advLeft)); if (pool > 0) pool = r2(pool - Math.min(pool, Math.max(0, payLeft(eid, q).left))); } pool = r2(pool + sum(all.filter(a => a.deductMonth === ym), advLeft)); }
  const ded = Math.min(Math.max(c.left, 0), pool);
  return { ...c, paid: sum(c.recs, p => p.amount), bonus: sum(c.recs, p => p.bonus), pen: sum(c.recs, p => p.pen), advs, advOut: pool, ded, net: r2(c.left - ded) };
}
/* صرف: يخصم السلف الأقدم أولًا، والباقي من السلفة يترحّل للشهر التالي تلقائيًا */
function paySalary(eid, ym, { bonus = 0, pen = 0, amount = null, date = TODAY, method }) {
  const c = payrollCalc(eid, ym), room = Math.max(0, r2(c.left - pen)); let ded = Math.min(room, c.advOut), rest = ded; const advs = [];
  c.advs.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(a => { const x = Math.min(rest, advLeft(a)); if (x > 0) { advs.push({ id: a.id, amount: r2(x) }); rest = r2(rest - x); } });
  const net = r2(room - ded + bonus);
  DB.payroll.push({ id: 'pr' + nid('pr'), empId: eid, ym, amount: amount == null ? net : amount, bonus, pen, ded: r2(ded), advs, date, method: method || DB.lists.payMethod[0] });
}

/* ===================== الفواتير والمشتريات ===================== */
const lineSum = L => sum(L, l => l.qty * l.price);
const invTotal = i => r2(lineSum(i.lines) - (i.discount || 0));
const invPaid = i => sum(i.payments, p => p.amount);
const invDue = i => r2(invTotal(i) - invPaid(i));
const invCost = i => sum(i.lines, l => l.qty * l.cost);
const poTotal = p => sum(p.lines, l => l.qty * l.price);
const poPaid = p => sum(p.payments, x => x.amount);
const poDue = p => r2(poTotal(p) - poPaid(p));
const stockOf = p => p.track === 'service' ? 0 : p.track === 'serial' ? DB.serials.filter(s => s.pid === p.id && s.status === 'in_stock').length : r2(p.stock);
const newSn = p => { let s; do { s = p.code + '-' + pad(nid('sn', 1000)); } while (DB.serials.some(x => x.sn === s)); return s; };

/* ===================== أوامر الشغل: حساب الزيارة ===================== */
const DONE = ['مكتمل', 'مُسلَّم'], CANCEL = 'ملغي';
const jobCounts = j => j.status !== CANCEL && (j.date <= TODAY || DONE.includes(j.status));
const jobGot = j => sum(j.receipts, x => x.amount);
const jobInv = j => j.invoiceId ? by(DB.invoices, j.invoiceId) : null;
const jobPays = j => Object.keys(j.pay).filter(e => j.pay[e].amount > 0 && (j.status !== CANCEL || j.pay[e].mode === 'cash')).map(e => ({ empId: e, ...j.pay[e] }));
const jobExps = j => DB.expenses.filter(x => x.jobId === j.id);
/* الباقي ربحك = المطلوب من العميل − أجر الموظفين − مصاريف الزيارة − تكلفة البضاعة والخامات */
function jobMoney(j) {
  const inv = jobInv(j), fee = j.status === CANCEL ? jobGot(j) : r2(j.fee || 0), got = jobGot(j);
  const rev = r2(fee + (inv ? invTotal(inv) : 0)), paid = r2(got + (inv ? invPaid(inv) : 0));
  const pay = sum(jobPays(j), x => x.amount), exp = sum(jobExps(j), x => x.amount), mat = r2(sum(j.materials, x => x.qty * x.cost) + (inv ? invCost(inv) : 0));
  return { inv, fee, got, feeDue: r2(fee - got), rev, paid, due: r2(rev - paid), pay, exp, mat, net: r2(rev - pay - exp - mat) };
}
/* المعترف به في التقارير: الزيارات القادمة لا تُحسب إيرادًا قبل موعدها */
const feeRec = j => j.status === CANCEL || !jobCounts(j) ? jobGot(j) : r2(j.fee || 0);
const payRec = j => sum(jobPays(j).filter(x => jobCounts(j) || x.mode === 'cash'), x => x.amount);

/* ===================== أرصدة العملاء والموردين ===================== */
const conPaid = k => sum(k.payments, p => p.amount), conDue = k => r2(k.value - conPaid(k));
/* تغيير عميل الأمر أو فاتورته لازم يتطبق على الاتنين وعلى الأجهزة */
function moveCust(j, cid, sid) { const inv = jobInv(j); j.customerId = cid; j.siteId = sid; if (inv) { inv.customerId = cid; inv.siteId = sid; } DB.devices.forEach(x => { if (x.jobId === j.id || (inv && x.invoiceId === inv.id)) { x.customerId = cid; x.siteId = sid; } }); }
function custStats(cid) {
  const iv = DB.invoices.filter(i => i.customerId === cid), jb = DB.jobs.filter(j => j.customerId === cid), ks = DB.contracts.filter(k => k.customerId === cid);
  const total = r2(sum(iv, invTotal) + sum(jb, feeRec) + sum(ks, conRec)), paid = r2(sum(iv, invPaid) + sum(jb, jobGot) + sum(ks, conPaid));
  return { count: iv.length, total, paid, due: r2(total - paid) };
}
function supStats(id) { const po = DB.purchases.filter(p => p.supplierId === id), t = sum(po, poTotal), pd = sum(po, poPaid); return { count: po.length, total: t, paid: pd, due: r2(t - pd) }; }

/* ===================== الإيجارات ===================== */
const rentAmt = (r, ym) => { let a = r.rates[0].amount; r.rates.forEach(x => { if (x.from <= ym) a = x.amount; }); return a; };
function rentStatus(r, ym) {
  if (ym < r.start) return { none: true, paid: true, left: 0, late: 0 };
  const recs = DB.expenses.filter(x => x.rentId === r.id && x.period === ym), got = sum(recs, x => x.amount), amt = rentAmt(r, ym), left = Math.max(0, r2(amt - got));
  const due = ym + '-' + pad(Math.min(r.dueDay, dim(ym)));
  return { recs, got, amt, left, due, paid: left <= 0, late: left > 0 ? Math.max(0, diffDays(TODAY, due)) : 0 };
}
const rentMonths = r => { const o = []; for (let m = r.start; m <= curYm(); m = addYm(m, 1)) o.push(m); return o; };

/* ===================== عقود وعروض وتخزين ===================== */
function visitDates(k) { const out = [], span = diffDays(k.end, k.start); for (let i = 0; i < k.visits; i++) out.push(addDays(k.start, Math.round(span * (i + 0.5) / k.visits))); return out; }
const conStatus = k => k.end < TODAY ? 'منتهي' : k.start > TODAY ? 'لم يبدأ' : 'ساري';
/* العقد اللي لسه مبدأش ميتحسبش دين على العميل */
const conRec = k => k.start > TODAY ? conPaid(k) : k.value;
const quoteTotal = q => r2(lineSum(q.lines) - (q.discount || 0));
const storageNeed = (cams, mbps, days) => cams * mbps * 10.8 * days;

/* ===================== الأرباح والخسائر ===================== */
function monthStats(ym) {
  const inv = DB.invoices.filter(i => ymOf(i.date) === ym), jb = DB.jobs.filter(j => ymOf(j.date) === ym), ks = DB.contracts.filter(k => ymOf(k.start) === ym);
  const invS = sum(inv, invTotal), fees = sum(jb, feeRec), cons = sum(ks, k => k.value), sales = r2(invS + fees + cons);
  const loss = sum(DB.moves.filter(x => ymOf(x.date) === ym && x.qty < 0), x => -x.qty * x.cost);
  const cogs = r2(sum(inv, invCost) + sum(jb, j => sum(j.materials, x => x.qty * x.cost)) + loss);
  const ex = DB.expenses.filter(x => (x.period || ymOf(x.date)) === ym), rent = sum(ex.filter(x => x.rentId), x => x.amount), other = sum(ex.filter(x => !x.rentId), x => x.amount);
  const visit = sum(jb, payRec), sal = sum(DB.employees, e => { const c = payrollCalc(e.id, ym); return c.b.base + c.bonus - c.pen; });
  const collected = sum(cashTxns().filter(t => t.kind === 'تحصيل' && ymOf(t.date) === ym), t => t.amount);
  return { ym, invS, fees, cons, sales, cogs, gp: r2(sales - cogs), rent, other, visit, sal, net: r2(sales - cogs - rent - other - visit - sal), collected, count: inv.length };
}

/* ===================== الخزينة: سجل واحد لكل حركة فلوس ===================== */
function cashTxns() {
  const D = DB, t = [], nm = (a, id) => (by(a, id) || {}).name || '';
  const add = (date, dir, amount, kind, text, method, href) => t.push({ date, dir, amount: r2(amount), kind, text, method, href });
  D.invoices.forEach(i => i.payments.forEach(p => { if (p.cleared) add(p.date, 'in', p.amount, 'تحصيل', 'فاتورة ' + i.id + ' — ' + nm(D.customers, i.customerId), p.method, 'invoices/' + i.id); }));
  D.jobs.forEach(j => {
    j.receipts.forEach(p => add(p.date, 'in', p.amount, 'تحصيل', 'زيارة ' + j.id + ' — ' + nm(D.customers, j.customerId), p.method, 'jobs/' + j.id));
    Object.keys(j.pay).forEach(e => { const p = j.pay[e]; if (p.mode === 'cash' && p.amount > 0) add(p.date, 'out', p.amount, 'أجر زيارة', nm(D.employees, e) + ' — ' + j.id, p.method, 'jobs/' + j.id); });
  });
  D.contracts.forEach(k => k.payments.forEach(p => add(p.date, 'in', p.amount, 'تحصيل', 'عقد صيانة — ' + nm(D.customers, k.customerId), p.method, 'contracts/' + k.id)));
  D.purchases.forEach(o => o.payments.forEach(p => add(p.date, 'out', p.amount, 'مورد', o.id + ' — ' + nm(D.suppliers, o.supplierId), p.method, 'purchases/' + o.id)));
  D.expenses.forEach(x => add(x.date, 'out', x.amount, x.rentId ? 'إيجار' : 'مصروف', [x.cat, x.payee, x.notes].filter(Boolean).join(' — '), x.method, x.rentId ? 'rent' : x.jobId ? 'jobs/' + x.jobId : 'expenses'));
  D.payroll.forEach(p => { if (p.amount) add(p.date, 'out', p.amount, 'مرتب', nm(D.employees, p.empId) + ' — ' + ymLabel(p.ym), p.method, 'payroll?m=' + p.ym); });
  D.advances.forEach(a => add(a.date, 'out', a.amount, 'سلفة', nm(D.employees, a.empId), a.method, 'advances'));
  D.manual.forEach(m => t.push({ date: m.date, dir: m.dir, amount: m.amount, kind: 'يدوي', text: m.text, method: m.method, href: '', mid: m.id }));
  return t.map((x, i) => [x, i]).sort((a, b) => a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1]).map(x => x[0]);
}
const treasuryBalance = () => r2(+DB.settings.opening + sum(cashTxns(), t => t.dir === 'in' ? t.amount : -t.amount));
function methodBalances() { const o = {}; o[DB.lists.payMethod[0]] = +DB.settings.opening || 0; cashTxns().forEach(t => o[t.method] = r2((o[t.method] || 0) + (t.dir === 'in' ? t.amount : -t.amount))); return o; }
