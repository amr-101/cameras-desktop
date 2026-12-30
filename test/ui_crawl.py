from h import *
async def main():
    t=T(); db=open(DBF,encoding='utf8').read(); W=int(sys.argv[1]) if len(sys.argv)>1 else 1440
    async with async_playwright() as p:
        b,c,pg=await boot(p,t,w=W,h=900 if W>900 else 844)
        async def reset(): await pg.evaluate("s=>{document.querySelectorAll('.modal-bg,.toast').forEach(x=>x.remove());DB=normalize(JSON.parse(s));save()}",db)
        await pg.evaluate("()=>{window.print=()=>{window.__p=(window.__p||0)+1}}"); await reset()
        seen,q,bad,wide,acts,nosel=set(),list(await js(pg,"Object.keys(PAGES)")),[],[],{},[]
        q+=['attendance?v=month','attendance?v=month&m=2026-11','payroll?m=2026-11','treasury?m=2026-11']
        while q:
            r=q.pop(0)
            if r in seen: continue
            seen.add(r); await nav(pg,r)
            tx=await pg.inner_text('#view')
            if any(x in tx for x in ['حدث خطأ','غير موجود','undefined','NaN','null','[object']): bad.append((r,[x for x in ['حدث خطأ','غير موجود','undefined','NaN','null','[object'] if x in tx]))
            o=await js(pg,"document.documentElement.scrollWidth-innerWidth"); 
            if o>1: wide.append((r,o))
            hs=await js(pg,"[...document.querySelectorAll('#view a[href^=\"#/\"],#view tr[data-href],#nav a')].map(e=>(e.getAttribute('href')||e.dataset.href).slice(2))")
            for h in hs:
                h2=re.sub(r'\?m=\d{4}-\d\d$','',h) if not h.startswith('employees/') else h.split('?')[0]
                if re.match(r'(attendance|treasury|payroll|reports|expenses)\?',h2) and ('d=' in h2 or 'm=' in h2): h2=h2.split('?')[0]
                if h2 not in seen: q.append(h2)
            for a in await js(pg,"[...document.querySelectorAll('#view [data-act]:not([hidden])')].map(e=>JSON.stringify({...e.dataset}))"): 
                d=json.loads(a); acts.setdefault((r.split('/')[0].split('?')[0],'/' in r,d['act'],d.get('type',''),d.get('s','')),(r,a))
        print('pages',len(seen),'bad',bad,'overflow',wide[:8]); print('distinct buttons',len(acts),flush=True)
        dead=[]; mo=0; badm=[]
        import time; t0=time.time()
        for ix,(k,(r,a)) in enumerate(acts.items()):
            await reset(); await nav(pg,r); d=json.loads(a)
            i=await pg.evaluate("a=>[...document.querySelectorAll('#view [data-act]:not([hidden])')].findIndex(e=>JSON.stringify({...e.dataset})===a)",a)
            s0=await js(pg,"JSON.stringify(DB)+location.hash+document.querySelector('#view').innerHTML+(window.__p||0)+document.documentElement.dataset.theme"); f=False
            pg.once('filechooser',lambda x:None)
            try: await pg.evaluate("i=>[...document.querySelectorAll('#view [data-act]:not([hidden])')][i].scrollIntoView({block:'center'})",i); await pg.locator('#view [data-act]:not([hidden])').nth(i).click(timeout=2500)
            except Exception as e: dead.append((k,'noclick',str(e)[:200])); continue
            await pg.wait_for_timeout(25); n=await pg.locator('.modal-bg').count(); s1=await js(pg,"JSON.stringify(DB)+location.hash+document.querySelector('#view').innerHTML+(window.__p||0)+document.documentElement.dataset.theme"); ts=await pg.locator('.toast').count()
            if n==0 and s0==s1 and ts==0 and d['act']!='importDB': dead.append(k)
            if n:
                mo+=1
                x=await js(pg,"(()=>{const m=[...document.querySelectorAll('.modal-bg')].pop();return {sel:[...m.querySelectorAll('select')].filter(s=>s.options[s.options.length-1].value!=='__new'||!s.parentElement.querySelector('[data-act=selEdit]')).map(s=>s.name),lab:[...m.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e=>!e.closest('label')&&!e.getAttribute('aria-label')).map(e=>e.name),ov:[...m.querySelectorAll('.mb')].map(e=>e.scrollWidth-e.clientWidth)[0],cut:(()=>{const r=m.querySelector('.modal').getBoundingClientRect();return r.bottom>innerHeight+1||r.right>innerWidth+1||r.left<-1})(),tx:/undefined|NaN|null/.test(m.innerText)}})()")
                if x['sel'] or x['lab'] or x['ov']>1 or x['cut'] or x['tx']: badm.append((k,x))
        print('modals',mo,'dead',dead); print('modal problems',badm)
        # quick menu
        for a in await js(pg,"QUICK.map(x=>x[1])"):
            await reset(); await nav(pg,'dashboard'); await pg.click('#quickbtn'); await pg.locator(f'#quickmenu [data-act={a}]').click(); await pg.wait_for_timeout(20)
            if not await pg.locator('.modal-bg').count(): print('quick dead',a)
        # selects outside
        await reset(); print('raw selects on pages', await js(pg,"document.querySelectorAll('#view select').length")); print('JSERR',t.errs[:6]); await b.close(); sys.exit(1 if bad or wide or badm or t.errs or [d for d in dead if 'jobView' not in str(d)] else 0)
asyncio.run(main())
