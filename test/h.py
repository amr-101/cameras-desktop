# أدوات مشتركة لاختبارات الواجهة
import asyncio, re, json, sys, os, tempfile, pathlib
from playwright.async_api import async_playwright
import datetime
ROOT=pathlib.Path(__file__).resolve().parent.parent
URL=(ROOT/'app'/'index.html').as_uri()
TMP=pathlib.Path(tempfile.gettempdir())/'azcam-test'; TMP.mkdir(exist_ok=True)
DBF=str(TMP/'db.json')
CHROME=os.environ.get('CHROME_PATH') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
class T:
    def __init__(s): s.ok=0; s.bad=[]; s.errs=[]
    def eq(s,name,a,b):
        same = abs(a-b)<0.011 if isinstance(a,(int,float)) and isinstance(b,(int,float)) and not isinstance(a,bool) else a==b
        if same: s.ok+=1
        else: s.bad.append((name,'got',a,'want',b)); print('FAIL',name,'got',a,'want',b)
async def boot(p,t,w=1440,h=900,when='2026-12-28T16:00:00',**k):
    b=await p.chromium.launch(**({'executable_path':CHROME} if CHROME else {}),args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':w,'height':h},timezone_id='Africa/Cairo',locale='ar-EG',**k)
    pg=await c.new_page(); pg.set_default_timeout(5000)
    await pg.clock.install(time=datetime.datetime.fromisoformat(when+'+02:00'))
    pg.on('console',lambda m:t.errs.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e:t.errs.append('PE '+str(e)))
    await pg.goto(URL); await pg.wait_for_selector('#view h1'); return b,c,pg
async def nav(pg,h): await pg.evaluate("h=>{if(location.hash==='#/'+h)render();else location.hash='#/'+h}",h); await pg.wait_for_timeout(30)
M='.modal-bg:last-of-type '
async def top(pg): return pg.locator('.modal-bg').last
async def fill(pg,**kw):
    m=await top(pg)
    for n,v in kw.items():
        l=m.locator(f'[name="{n}"]')
        tag=await l.first.evaluate('e=>e.tagName+":"+e.type')
        if tag.startswith('SELECT'):
            await l.first.select_option(v)
        elif 'radio' in tag: await m.locator(f'[name="{n}"][value="{v}"]').check(force=True)
        else: await l.first.fill(str(v)); await l.first.dispatch_event('change')
async def ok(pg,expect=True):
    n=await pg.locator('.modal-bg').count(); await (await top(pg)).locator('[data-ok]').click(); await pg.wait_for_timeout(30)
    m=await pg.locator('.modal-bg').count()
    if expect and m>=n: raise Exception('modal did not close: '+str(await pg.evaluate("[...document.querySelectorAll('.ferr,.toast')].map(x=>x.textContent)")))
    if not expect: assert m>=n,'should be rejected'
async def act(pg,a,scope='#view ',**ds):
    s=f'[data-act="{a}"]'+''.join(f'[data-{k}="{v}"]' for k,v in ds.items()); await pg.locator(scope+s).first.click(); await pg.wait_for_timeout(30)
async def js(pg,e): return await pg.evaluate(e)
async def esc(pg):
    n=await pg.locator('.modal-bg').count(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(20)
    if await pg.locator('.modal-bg').count()>n: await (await top(pg)).locator('[data-ok]').click(); await pg.wait_for_timeout(15)
    await pg.clock.run_for(20); await pg.wait_for_timeout(20)
