import random
import h; from h import *
SEED=int(sys.argv[1]); N=int(sys.argv[2])
INV="""()=>{const e=[],r=x=>Math.round(x*100)/100,S=(a,f)=>a.reduce((s,x)=>s+(+f(x)||0),0);
 DB.products.forEach(p=>{if(p.track==='service')return;const i=S(DB.moves.filter(x=>x.pid===p.id),x=>x.qty)+S(DB.purchases.flatMap(o=>o.lines.filter(l=>l.pid===p.id)),l=>l.qty)-S(DB.invoices.flatMap(o=>o.lines.filter(l=>l.pid===p.id)),l=>l.qty)-S(DB.jobs.flatMap(o=>o.materials.filter(l=>l.pid===p.id)),l=>l.qty);if(Math.abs(i-stockOf(p))>.01)e.push('stock '+p.name+' '+i+' vs '+stockOf(p));if(stockOf(p)<0)e.push('negative stock '+p.name)});
 const sn=DB.serials.map(s=>s.sn);if(new Set(sn).size!==sn.length)e.push('dup serial');
 DB.invoices.forEach(i=>{if(invDue(i)<-.01)e.push('overpaid '+i.id);if(i.jobId&&(by(DB.jobs,i.jobId)||{}).customerId!==i.customerId)e.push('cust mismatch '+i.id);i.lines.forEach(l=>{if(by(DB.products,l.pid).track==='serial'&&l.serials.length!==l.qty)e.push('serial count '+i.id)})});
 DB.purchases.forEach(p=>{if(poDue(p)<-.01)e.push('po overpaid '+p.id)});DB.jobs.forEach(j=>{if(jobMoney(j).feeDue<-.01)e.push('fee neg '+j.id)});DB.advances.forEach(a=>{if(advLeft(a)<-.01)e.push('adv neg')});
 DB.devices.forEach(d=>{if(!by(DB.customers,d.customerId))e.push('dev orphan')});DB.jobs.forEach(j=>{if(!by(DB.customers,j.customerId))e.push('job orphan')});DB.tickets.forEach(t=>{if(t.deviceId&&!by(DB.devices,t.deviceId))e.push('ticket dev orphan')});
 const c=+DB.settings.opening+S(DB.invoices.flatMap(i=>i.payments.filter(p=>p.cleared)),p=>p.amount)+S(DB.jobs.flatMap(j=>j.receipts),p=>p.amount)+S(DB.contracts.flatMap(k=>k.payments),p=>p.amount)-S(DB.purchases.flatMap(k=>k.payments),p=>p.amount)-S(DB.expenses,p=>p.amount)-S(DB.payroll,p=>p.amount)-S(DB.advances,p=>p.amount)-S(DB.jobs.flatMap(j=>Object.values(j.pay).filter(p=>p.mode==='cash')),p=>p.amount)+S(DB.manual,m=>m.dir==='in'?m.amount:-m.amount);if(Math.abs(c-treasuryBalance())>.02)e.push('ledger '+c+' vs '+treasuryBalance());
 if(!isFinite(treasuryBalance()))e.push('nan');DB.products.forEach(p=>{if(!isFinite(p.cost)||p.cost<0)e.push('cost '+p.name+p.cost)});
 const v=document.querySelector('#view').innerText;['حدث خطأ','undefined','NaN','null','[object'].forEach(x=>{if(v.includes(x))e.push('text '+x+' '+location.hash)});return e}"""
FILLJS="""(seed)=>{let s=seed;const R=()=>(s=(s*16807)%2147483647)/2147483647,m=[...document.querySelectorAll('.modal-bg')].pop();if(!m)return;const ev=(e,t)=>e.dispatchEvent(new Event(t,{bubbles:true}));
 m.querySelectorAll('select').forEach(x=>{const o=[...x.options].filter(o=>o.value&&o.value!=='__new');if(o.length&&(R()<.4||(!x.value&&(x.required||R()<.7)))){x.value=o[Math.floor(R()*o.length)].value;ev(x,'change')}});
 m.querySelectorAll('input,textarea').forEach(x=>{if(x.readOnly||x.disabled||x.hidden)return;if(x.type==='radio'){if(R()<.4){x.checked=true;ev(x,'change')}}else if(x.type==='checkbox'){if(R()<.4){x.checked=!x.checked;ev(x,'change')}}else if(x.type==='number'){if(!x.value||R()<.3){const mx=x.max?+x.max:({days:3,visits:6,qty:6,dueDay:28,warranty:24}[x.name]||900);x.value=x.name==='qty'||x.step==='1'?1+Math.floor(R()*mx):Math.round(R()*mx*4)/4;ev(x,'input')}}else if(x.type==='date'){if(!x.value||R()<.2){const d=new Date(Date.UTC(2026,10+Math.floor(R()*2),1+Math.floor(R()*27)));x.value=d.toISOString().slice(0,10);ev(x,'change')}}else if(x.type==='month'){if(!x.value)x.value='2026-12'}else if(x.type==='time'){if(R()<.5){x.value=String(7+Math.floor(R()*14)).padStart(2,'0')+':30'}}else if(x.name==='sns'||x.name==='sn'){if(R()<.15)x.value='ZZ'+Math.floor(R()*50);else if(x.required&&!x.value)x.value='Q'+Math.floor(R()*1e6)}else if((x.required&&!x.value)||R()<.15){x.value='نص '+Math.floor(R()*1e4);ev(x,'input')}})}"""
async def main():
    t=T(); random.seed(SEED); db=open(DBF,encoding='utf8').read(); seen={}; done=0; log=[]
    async with async_playwright() as p:
        b,c,pg=await boot(p,t,w=1366,h=900); await pg.evaluate("s=>{DB=normalize(JSON.parse(s));save();render();window.print=()=>{}}",db)
        for i in range(N):
            r=await pg.evaluate("r=>{const P=Object.keys(PAGES).filter(x=>x!=='settings');let h=P[Math.floor(r*P.length)];const M={jobs:'jobs',invoices:'invoices',customers:'customers',employees:'employees',products:'products',suppliers:'suppliers',purchases:'purchases',quotes:'quotes',contracts:'contracts',tickets:'tickets',devices:'devices'};if(M[h]&&DB[M[h]].length&&(r*1000%1)<.7){const l=DB[M[h]];h+='/'+l[Math.floor((r*7919%1)*l.length)].id}closeAll();location.hash='#/'+h;return h}",random.random()); await pg.wait_for_timeout(12)
            a=await pg.evaluate("r=>{const l=[...document.querySelectorAll('#view [data-act]')].filter(e=>e.offsetParent&&!['print','exportDB','importDB','wipe','theme'].includes(e.dataset.act));if(!l.length)return null;const e=l[Math.floor(r*l.length)];const d=JSON.stringify({...e.dataset});e.click();return d}",random.random())
            for _ in range(3):
                if not await pg.locator('.modal-bg').count(): break
                await pg.evaluate(FILLJS,random.randrange(1,2**30)); 
                if random.random()<.25: await pg.evaluate("()=>{const m=[...document.querySelectorAll('.modal-bg')].pop();const a=m&&m.querySelector('[data-act=leAdd],[data-act=vxAdd]');if(a)a.click()}"); await pg.evaluate(FILLJS,random.randrange(1,2**30))
                await pg.evaluate("()=>{const m=[...document.querySelectorAll('.modal-bg')].pop();const o=m&&(m.querySelector('[data-ok]')||m.querySelector('[data-close]'));if(o)o.click()}"); await pg.wait_for_timeout(5)
            done+=1; log.append((r,a)); e=await pg.evaluate(INV)
            for x in e+t.errs:
                k=re.sub(r'[\d.\-]+','#',x)[:60]
                if k not in seen: seen[k]=(i,x[:260],log[-1]); print('BUG',i,x[:260],log[-1],flush=True)
            t.errs.clear()
            if e and i%25==0: await pg.evaluate("s=>{DB=normalize(JSON.parse(s));save();render()}",db)
        s=await js(pg,"Object.fromEntries(['jobs','invoices','purchases','payroll','expenses','customers','products','contracts','tickets','advances'].map(k=>[k,DB[k].length]))"); print('steps',done,'bugs',len(seen),s); await b.close(); sys.exit(1 if seen else 0)
asyncio.run(main())
