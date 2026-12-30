'use strict';
/* =====================================================================
   مكوّنات الواجهة: أيقونات، جداول، نماذج، رسوم، مسارات، بحث
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => { n = r2(Number(n) || 0); return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
const m = n => `<span class="mny"><span class="num">${n < 0 ? '−' : ''}${fmt(Math.abs(n))}</span> ج.م</span>`;
const mc = n => n < 0 ? `<span class="bad">${m(n)}</span>` : m(n);
const d = x => x ? `<span class="num">${x}</span>` : '—';
const n_ = x => `<span class="num">${x}</span>`;
const ini = s => (s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');

/* ---------- أيقونات (24×24) ---------- */
const ICO = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.1 4.5 1.7 5 4.4"/>',
  quote: '<path d="M5 3h14v18H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 12.6 12.6 21a2.1 2.1 0 0 1-3-3L18 9.6"/><path d="M14.7 6.3a4 4 0 0 1 5-3.6l-2.4 2.4.6 2.2 2.2.6 2.4-2.4"/>',
  camera: '<path d="M3 7h12v10H3z"/><path d="M15 11l6-3.5v9L15 13z"/>',
  life: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h5l3 3v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  cart: '<path d="M3 4h2l2.5 11h10L20 8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  coins: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9c-.5-1-1.5-1.5-2.7-1.5-1.5 0-2.6.8-2.6 2 0 3 5.6 1.6 5.6 4.5 0 1.2-1.2 2-2.8 2-1.3 0-2.4-.6-2.9-1.6M12 6v1.5M12 16.5V18"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  down: '<path d="M7 10l5 5 5-5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.2"/><rect x="10" y="4" width="5" height="10" rx="1.2"/><rect x="17" y="4" width="4" height="13" rx="1.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  dl: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
};
const ic = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n] || ''}</svg>`;

/* ---------- حالات وألوان ---------- */
const TONE = {
  'مُسلَّم': 'ok', 'مكتمل': 'ok', 'جاري التنفيذ': 'inf', 'مجدول': 'sig', 'جديد': '', 'بانتظار قطع': 'warn',
  'مغلقة': 'ok', 'قيد التنفيذ': 'inf', 'جديدة': 'warn', 'بانتظار المورد': 'warn', 'مقبول': 'ok', 'مُرسل': 'inf', 'مسودة': '', 'مرفوض': 'bad',
  'ساري': 'ok', 'عالية': 'bad', 'عادية': '', 'منخفضة': '', 'مدفوعة': 'ok', 'مدفوعة جزئيًا': 'warn', 'غير مدفوعة': 'bad', 'متأخرة': 'bad',
  'يومي': 'sig', 'شهري': 'pur', 'تحصيل': 'ok', 'مورد': 'warn', 'مصروف': '', 'إيجار': 'pur', 'مرتب': 'inf', 'سلفة': 'warn', 'يدوي': '',
  'متوفر': 'ok', 'منخفض': 'warn', 'نفد': 'bad', 'سارٍ': 'ok', 'ينتهي قريبًا': 'warn', 'منتهٍ': 'bad', 'في المخزن': 'ok', 'مباع': 'inf', 'مرتجع': 'warn',
  'تركيب': 'inf', 'صيانة': 'warn', 'معاينة': 'pur', 'منتهي': 'bad', 'لم يبدأ': 'inf', 'ملغي': 'bad', 'بالساعة': 'inf', 'بالزيارة': 'warn', 'أجر زيارة': 'inf', 'مدفوع': 'ok', 'غير مصروف': 'warn', 'شيك معلّق': 'warn',
};
const chip = (t, tone, dot) => `<span class="chip ${tone != null ? tone : (TONE[t] || '')} ${dot ? 'dot' : ''}">${esc(t)}</span>`;
const invStatus = i => { const due = invDue(i); return due <= 0 ? 'مدفوعة' : invPaid(i) > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة'; };

/* ---------- روابط الكيانات (كل اسم قابل للضغط) ---------- */
const L = (href, text, cls = '') => `<a class="lnk ${cls}" href="#/${href}">${esc(text)}</a>`;
const cL = id => { const x = by(DB.customers, id); return x ? L('customers/' + id, x.name) : '—'; };
const vL = id => { const x = by(DB.suppliers, id); return x ? L('suppliers/' + id, x.name) : '—'; };
const eL = id => { const x = by(DB.employees, id); return x ? L('employees/' + id, x.name) : '—'; };
const pL = id => { const x = by(DB.products, id); return x ? L('products/' + id, x.name) : '—'; };
const jL = id => id ? L('jobs/' + id, id, 'nw') : '—';
const iL = id => id ? L('invoices/' + id, id, 'nw') : '—';
const poL = id => id ? L('purchases/' + id, id, 'nw') : '—';
const qL = id => id ? L('quotes/' + id, id, 'nw') : '—';
const kL = id => id ? L('contracts/' + id, 'عقد ' + id) : '—';
const tN = id => 'T-' + String(id).replace(/\D/g, '');
const tL = id => id ? L('tickets/' + id, tN(id)) : '—';
const dL = id => { const x = by(DB.devices, id); return x ? `<a class="lnk mono" href="#/devices/${id}">${esc(x.sn)}</a>` : '—'; };
const eListL = ids => ids.length ? ids.map(eL).join('، ') : '<span class="mut">لم يُحدد</span>';
const siteName = (cid, sid) => { const c = by(DB.customers, cid); const s = c && c.sites.find(x => x.id === sid); return s ? s.name : '—'; };

/* ---------- بناء الصفحة ---------- */
const kv = rows => `<dl class="kv">${rows.filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const card = (title, body, sp = '', np = false) => `<section class="card"><div class="ch">${title}<div class="sp">${sp}</div></div><div class="cb ${np ? 'np' : ''}">${body}</div></section>`;
const btn = (label, act, data = {}, cls = '', icon = '') => `<button class="btn ${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${icon ? ic(icon) : ''}${label}</button>`;
const ib = (icon, act, data, title, cls = '') => `<button class="ib ${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} title="${title}" aria-label="${title}">${ic(icon)}</button>`;
const edDel = (type, id) => `<span class="ibs noprint">${ib('edit', 'edit', { type, id }, 'تعديل')}${ib('trash', 'del', { type, id }, 'حذف', 'd')}</span>`;
const btnL = (label, href, cls = '', icon = '') => `<a class="btn ${cls}" href="#/${href}">${icon ? ic(icon) : ''}${label}</a>`;
const kpi = (icon, label, value, sub, href, cls = '') => `<a class="kpi ${cls}" href="#/${href}"><div class="l">${ic(icon)}${label}</div><div class="v">${value}</div>${sub ? `<div class="s">${sub}</div>` : ''}</a>`;
const pgh = (title, sub, acts) => `<div class="pgh"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="acts">${acts || ''}</div></div>`;
const notFound = what => ({ crumb: [], html: `<div class="card"><div class="empty">${what || 'العنصر'} غير موجود. <a class="lnk" href="#/dashboard">العودة للوحة التحكم</a></div></div>` });
const bar = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;

let QP = {};
function table(id, heads, rows, o = {}) {
  const pills = o.pills ? `<div class="pills" data-pills="${id}">${o.pills.map(p => `<button class="pill ${(QP.f || '') === p[0] ? 'on' : ''}" data-st="${esc(p[0])}">${p[1]}</button>`).join('')}</div>` : '';
  const search = o.search === false ? '' : `<div class="sr">${ic('search')}<input type="search" data-q="${id}" placeholder="${o.ph || 'ابحث...'}" aria-label="بحث" value="${esc(QP.q || '')}"></div>`;
  const tools = (pills || search || o.tools) ? `<div class="tools" data-tbl="${id}">${search}${pills}${o.tools || ''}<span class="mut cntinfo" style="margin-inline-start:auto"></span></div>` : '';
  const th = heads.map(h => typeof h === 'string' ? `<th>${h}</th>` : `<th class="${h.c || ''}">${h.t}</th>`).join('');
  const body = rows.length ? rows.map(r => `<tr ${r.href ? `data-href="#/${r.href}"` : ''} data-st="${esc(r.st || '')}">${r.c.map((c, i) => `<td class="${(heads[i] && heads[i].c) || ''}">${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}"><div class="empty">${o.empty || 'لا توجد بيانات'}</div></td></tr>`;
  return `${tools}<section class="card"><div class="tw"><table class="t" id="${id}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody>${o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div></section>`;
}
function applyFilter(id) {
  const t = $('#' + id); if (!t) return; const bar_ = $(`.tools[data-tbl="${id}"]`);
  const q = ($(`[data-q="${id}"]`) || {}).value || ''; const on = $(`[data-pills="${id}"] .pill.on`); const st = on ? on.dataset.st : '';
  let shown = 0, total = 0;
  $$('tbody tr', t).forEach(tr => {
    if (!tr.dataset.st && !tr.dataset.href && tr.children.length === 1) return;
    total++; const ok = (!st || (tr.dataset.st || '').split('|').includes(st)) && (!q || normAr(tr.textContent).includes(normAr(q)));
    tr.style.display = ok ? '' : 'none'; if (ok) shown++;
  });
  const ci = bar_ && $('.cntinfo', bar_); if (ci) ci.textContent = (q || st) ? `عرض ${shown} من ${total}` : `${total} سجل`;
}

/* ---------- رسوم بيانية SVG ---------- */
function barChart(labels, series, colors, names) {
  const W = 620, H = 230, pl = 48, pb = 28, pt = 12, max = Math.max(1, ...series.flat()) * 1.12;
  const gw = (W - pl - 10) / labels.length, bw = Math.min(26, gw / (series.length + 1));
  let g = '';
  for (let i = 0; i <= 4; i++) { const y = pt + (H - pt - pb) * (1 - i / 4); g += `<line x1="${pl}" x2="${W - 8}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end">${max >= 4000 ? fmt(Math.round(max * i / 4 / 1000)) + 'k' : fmt(Math.round(max * i / 4))}</text>`; }
  labels.forEach((lb, i) => {
    const cx = pl + gw * i + gw / 2; g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${lb}</text>`;
    series.forEach((s, k) => { const h = (H - pt - pb) * s[i] / max, x = cx + (k - (series.length - 1) / 2) * (bw + 4) - bw / 2; g += `<rect x="${x}" y="${H - pb - h}" width="${bw}" height="${Math.max(0, h)}" rx="3" fill="${colors[k]}"><title>${names[k]}: ${fmt(s[i])}</title></rect>`; });
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="رسم بياني">${g}</svg><div class="legend" style="margin-top:6px">${names.map((n, i) => `<span><i style="background:${colors[i]}"></i>${n}</span>`).join('')}</div>`;
}
const PAL = ['#0891b2', '#1d4ed8', '#b45309', '#6d28d9', '#15803d', '#be185d', '#64748b', '#0f766e'];
function donut(items) {
  if (!items.some(i => i.v > 0)) return '<div class="empty">لا توجد بيانات بعد</div>'; const tot = items.reduce((a, i) => a + i.v, 0) || 1, R = 52, C = 2 * Math.PI * R; let off = 0;
  const arcs = items.map((it, i) => { const len = C * it.v / tot; const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${PAL[i % PAL.length]}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${esc(it.l)}: ${fmt(it.v)}</title></circle>`; off += len; return s; }).join('');
  return `<div class="donutw"><svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label="توزيع">${arcs}<text x="70" y="66" text-anchor="middle" style="font-size:11px;fill:var(--mut)">الإجمالي</text><text x="70" y="84" text-anchor="middle" style="font-size:15px;font-weight:700;fill:var(--ink)">${fmt(items.reduce((a, i) => a + i.v, 0))}</text></svg><div class="lg">${items.map((it, i) => `<div><i style="background:${PAL[i % PAL.length]}"></i>${esc(it.l)}<b class="num">${fmt(it.v)}</b></div>`).join('')}</div></div>`;
}


/* ===================== أدوات مشتركة ===================== */
const ACT = {}, CHG = {};
const mini = (heads, rows, empty = 'لا توجد بيانات') => rows.length ? `<div class="tw"><table class="t"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="empty">${empty}</div>`;
/* نهاية أي حفظ: يرجّع للقائمة اللي فتحته، أو يفتح صفحة السجل */
function fin(rec, done, href, msg) { save(); toast(msg); if (done) { rerender(); done(rec); } else if (href) go(href); else rerender(); }
const delFoot = (type, rec) => rec ? `<button type="button" class="btn d" style="margin-inline-start:auto" data-act="del" data-type="${type}" data-id="${esc(rec.id)}">${ic('trash')}حذف</button>` : '';
const fo = (type, rec, o = {}, x = {}) => ({ foot: delFoot(type, rec), ...x, onOpen: bg => { bg._onDel = o.onDel; if (x.onOpen) x.onOpen(bg); } });
const monthOf = () => /^\d{4}-\d\d$/.test(QP.m || '') ? QP.m : curYm();
const monthSw = (page, cur) => `<div class="mnav"><a class="ib" href="#/${page}?m=${addYm(cur, -1)}" title="الشهر السابق" aria-label="الشهر السابق">${ic('right')}</a><label><span>${ymLabel(cur)}</span><input type="month" value="${cur}" data-chg="month" data-page="${page}" aria-label="اختر الشهر"></label><a class="ib" href="#/${page}?m=${addYm(cur, 1)}" title="الشهر التالي" aria-label="الشهر التالي">${ic('left')}</a></div>`;
CHG.month = el => { if (el.value) location.hash = `#/${el.dataset.page}?m=${el.value}`; };
const emptyBox = (icon, title, sub, b) => `<section class="card ebox">${ic(icon)}<h3>${title}</h3><p>${sub}</p>${b || ''}</section>`;
