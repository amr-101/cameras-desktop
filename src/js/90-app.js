'use strict';
/* ===================== تعديل وحذف أي سجل ===================== */
ACT.edit = ds => { const r = DELS[ds.type].get(ds.id); if (r) FORMS[ds.type](r, null, ds.type === 'site' ? { ctx: siteCust(ds.id).id } : {}); };
ACT.del = (ds, el) => {
  const D = DELS[ds.type], r = D.get(ds.id), host = el.closest('.modal-bg'); if (!r) return; const why = D.check ? D.check(ds.id) : ''; if (why) return openModal('مينفعش الحذف', `<p style="margin:0;line-height:1.9">${why}</p>`, false);
  confirmBox(`حذف <b>${esc(D.name(r))}</b>؟ ${D.note || ''}`, () => { const cb = host && host._onDel; D.run(ds.id); save(); if (host) closeModal(host); toast('تم الحذف'); if (location.hash.split('?')[0] === `#/${D.href}/${ds.id}`) return go(D.href); rerender(); if (cb) cb(); }, D.title || 'حذف', true, D.title || 'تأكيد الحذف');
};
ACT.theme = () => { const r = document.documentElement, dk = r.dataset.theme === 'dark'; if (dk) delete r.dataset.theme; else r.dataset.theme = 'dark'; try { localStorage.setItem(KEY + '-theme', dk ? 'light' : 'dark'); } catch (e) { } };
const QUICK = [['أمر شغل أو زيارة', 'newJob', 'tool'], ['فاتورة', 'newInvoice', 'file'], ['تحصيل من عميل', 'collect', 'cash'], ['مصروف', 'newExpense', 'receipt'], ['سلفة لموظف', 'newAdvance', 'wallet'], ['عميل', 'newCustomer', 'users'], ['صنف', 'newProduct', 'box'], ['أمر شراء', 'newPO', 'cart'], ['عرض سعر', 'newQuote', 'quote'], ['تذكرة', 'newTicket', 'life'], ['موظف', 'newEmployee', 'user']];
/* الفلتر والبحث بيتحفظوا في العنوان، فالرجوع للخلف بيرجّعهم زي ما كانوا */
function keepUrl(o) { const [p, qs] = (location.hash || '#/dashboard').split('?'), u = new URLSearchParams(qs || ''); Object.keys(o).forEach(k => { if (o[k]) u.set(k, o[k]); else u.delete(k); }); const s = u.toString(); history.replaceState(null, '', p + (s ? '?' + s : '')); }
document.addEventListener('click', e => {
  const menu = $('#quickmenu'); if (e.target.closest('#quickbtn')) { menu.classList.toggle('open'); return; } menu.classList.remove('open');
  if (!e.target.closest('.gsearch') || e.target.closest('#sres a')) $('#sres').classList.remove('open');
  if (e.target === document.body) return document.body.classList.remove('nav-open');
  if (e.target.closest('.side a')) document.body.classList.remove('nav-open');
  const a = e.target.closest('[data-act]');
  if (a) { e.preventDefault(); const f = ACT[a.dataset.act]; try { f(a.dataset, a); } catch (er) { console.error(er); toast('حدث خطأ: ' + er.message, true); } return; }
  const pill = e.target.closest('.pill'); if (pill) { const g = pill.closest('[data-pills]'); $$('.pill', g).forEach(p => p.classList.remove('on')); pill.classList.add('on'); keepUrl({ f: pill.dataset.st }); return applyFilter(g.dataset.pills); }
  if (e.target.closest('a,button,input,select,textarea,label')) return;
  const tr = e.target.closest('tr[data-href]'); if (tr && !String(getSelection())) location.hash = tr.dataset.href;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('select[data-sel]')) { if (t.value === NEW) { e.stopImmediatePropagation(); return pickNew(t); } t.dataset.prev = t.value; }
  if (t.name === 'emp') t.closest('.tp').classList.toggle('on', t.checked);
  if (t.name === 'pid' && t.closest('.le-r')) { const r = t.closest('.le-r'), le = r.closest('.le'), p = by(DB.products, t.value), sn = $('[name=sns]', r); $('[name=price]', r).value = p ? (le.dataset.mode === 'buy' ? p.cost : p.price) : ''; if (p && !$('[name=qty]', r).value) $('[name=qty]', r).value = 1; if (sn) { sn.hidden = !(p && p.track === 'serial'); sn.value = ''; } leCalc(le); }
  if (t.dataset.chg) { try { CHG[t.dataset.chg](t); } catch (er) { console.error(er); toast('حدث خطأ: ' + er.message, true); } }
}, true);
document.addEventListener('input', e => { const t = e.target; if (t.dataset.q) { applyFilter(t.dataset.q); keepUrl({ q: t.value }); } if (t.id === 'gsearch') doSearch(t.value); if (t.closest('.le-r')) leCalc(t.closest('.le')); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (topModal()) return topModal()._shut(); $('#sres').classList.remove('open'); $('#quickmenu').classList.remove('open'); document.body.classList.remove('nav-open'); }
  if (e.key === 'Tab' && topModal()) { const f = $$('button:not([hidden]),input:not([type=hidden]),select,textarea,a[href]', topModal()).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (!topModal().contains(document.activeElement) || (e.shiftKey && document.activeElement === a)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  if (e.key === 'Enter' && e.target.matches('.le input,.vx input')) e.preventDefault();
  if (e.key === '/' && !topModal() && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#gsearch').focus(); }
  if (e.key === 'Enter' && e.target.id === 'gsearch') { const f = $('#sres a'); if (f) location.hash = f.getAttribute('href'); }
});
window.addEventListener('hashchange', () => { closeAll(); render(); $('#gsearch').value = ''; $('#sres').classList.remove('open'); });
/* لو النظام مفتوح في أكتر من تاب، كل تاب ياخد آخر تعديل */
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { DB = normalize(JSON.parse(e.newValue)); } catch (_) { return; } if (topModal()) { closeAll(); toast('البيانات اتعدلت من تاب تاني، فقفلنا النموذج. افتحه تاني عشان تشتغل على آخر نسخة', true); } render._keep = true; render(); } });
window.addEventListener('beforeunload', e => { if ($$('.modal-bg').some(x => x._dirty)) { e.preventDefault(); e.returnValue = ''; } });
/* لوحة المفاتيح العربي بتكتب ٢٥٠ والخانة الرقمية بترفضها، فبنحوّلها 250 */
document.addEventListener('beforeinput', e => { const t = e.target; if (t.type === 'number' && e.data && /[٠-٩۰-۹٫]/.test(e.data)) { e.preventDefault(); document.execCommand('insertText', false, toEn(e.data)); } });
document.addEventListener('paste', e => { const t = e.target; if (t.type !== 'number') return; const s = (e.clipboardData || { getData: () => '' }).getData('text'); if (/[٠-٩۰-۹٫,٬]/.test(s)) { e.preventDefault(); document.execCommand('insertText', false, toEn(s).replace(/[,٬\s]/g, '')); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && isoOf(new Date()) !== TODAY && !topModal()) { render._keep = true; render(); } });
document.addEventListener('DOMContentLoaded', () => {
  try { if (localStorage.getItem(KEY + '-theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch (e) { }
  load(); $('#quickmenu').innerHTML = QUICK.map(x => `<button data-act="${x[1]}">${ic(x[2])}${x[0]}</button>`).join('');
  $('#burger').onclick = () => document.body.classList.toggle('nav-open'); render();
});
