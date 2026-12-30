from h import *
async def main():
    t=T()
    async with async_playwright() as p:
        b,c,pg=await boot(p,t,when='2027-03-02T23:58:00')
        X='<img src=x onerror="window.__xss=1">\'"&'
        await nav(pg,'employees'); await act(pg,'newEmployee'); await fill(pg,name=X,payType='monthly',rate=6200,hire='2026-01-10'); await ok(pg); E='e1'
        for ym,w in (('2027-01',6200),('2027-02',6200),('2026-01',round(6200/30*22)),('2026-04',6200),('2027-03',round(6200/30*2)),('2027-05',0),('2025-12',0)): t.eq('monthly '+ym,await js(pg,f"payrollCalc('e1','{ym}').gross"),w)
        # mid-month raise
        await act(pg,'edit',type='employee'); await fill(pg,rate=9300,**{'from':'2027-01-16'}); await ok(pg); t.eq('mid raise jan',await js(pg,"payrollCalc('e1','2027-01').gross"),round((15*6200+16*9300)/31))
        # daily working Friday, short friday
        await nav(pg,'employees'); await act(pg,'newEmployee'); await fill(pg,name='يومي',payType='daily',rate=300,hire='2027-02-01'); await ok(pg)
        await js(pg,"setAtt('e2','2027-02-05',{st:'P',in:'09:00',out:'17:00'});setAtt('e2','2027-02-12',{st:'P',in:'09:00',out:'13:00'});setAtt('e2','2027-02-13',{st:'P'});save()"); t.eq('fridays paid',await js(pg,"payrollCalc('e2','2027-02').gross"),300+150+300)
        # stop & reactivate
        await nav(pg,'employees/e1'); await act(pg,'toggleEmp'); await fill(pg,left='2027-02-14'); await ok(pg); t.eq('stopped feb half',await js(pg,"payrollCalc('e1','2027-02').gross"),round(9300/30*14)); t.eq('stopped mar 0',await js(pg,"payrollCalc('e1','2027-03').gross"),0)
        await nav(pg,'jobs'); await act(pg,'newJob'); t.eq('hidden in team',await pg.locator('.modal-bg [name=emp][value=e1]').count(),0); await esc(pg)
        await nav(pg,'employees/e1'); await act(pg,'toggleEmp'); t.eq('gap unpaid',await js(pg,"payrollCalc('e1','2027-02').gross"),round(9300*14/28)); t.eq('back mar',await js(pg,"payrollCalc('e1','2027-03').gross"),310)
        # customer with xss + list xss + list manager add
        await nav(pg,'customers'); await act(pg,'newCustomer'); await fill(pg,name=X); await (await top(pg)).locator('[name=type]').select_option('__new'); await pg.wait_for_timeout(20); await fill(pg,x=X); await ok(pg); await ok(pg); t.eq('type xss kept',await js(pg,'DB.customers[0].type'),X)
        # cancel adding new restores previous
        await act(pg,'edit',type='customer'); m=await top(pg); await m.locator('[name=src]').select_option('__new'); await pg.wait_for_timeout(20); await esc(pg); t.eq('cancel new keeps',await m.locator('[name=src]').input_value(),'زيارة المحل'); await esc(pg)
        # duplicates in list
        await nav(pg,'settings'); await act(pg,'lists',k='payMethod'); m=await top(pg); await m.locator('.nw').fill('نقدي'); await m.locator('[data-ad]').click(); t.eq('no dup',await js(pg,"DB.lists.payMethod.filter(x=>x==='نقدي').length"),1); await m.locator('.nw').fill('محفظة'); await m.locator('.nw').press('Enter'); t.eq('added',await js(pg,"DB.lists.payMethod.includes('محفظة')"),True); await m.locator('input[data-i="0"]').fill('كاش'); await m.locator('input[data-i="0"]').dispatch_event('change'); await esc(pg)
        t.eq('rename pay',await js(pg,'DB.lists.payMethod[0]'),'كاش')
        await act(pg,'lists',k='expCat'); m=await top(pg); t.eq('rent locked',await m.locator('input[disabled]').count(),1); await esc(pg)
        # job type custom and checklist
        await act(pg,'lists',k='jobType'); m=await top(pg); await m.locator('.nw').fill('برمجة'); await m.locator('[data-ad]').click(); await esc(pg); await act(pg,'editCk',t='برمجة'); await fill(pg,x='بند ١\nبند ٢'); await ok(pg)
        cid=await js(pg,'DB.customers[0].id'); await nav(pg,'customers/'+cid); await act(pg,'newJob'); await fill(pg,type='برمجة',fee=500); m=await top(pg); await m.locator('[name=emp][value=e2]').check(); await m.locator('[name=pay_e2]').fill('120'); await ok(pg); t.eq('ck',await js(pg,'DB.jobs[0].checklist.length'),2)
        # collect flow
        await nav(pg,'customers/'+cid); await act(pg,'collect'); t.eq('collect amt',await (await top(pg)).locator('[name=amount]').input_value(),'500'); await fill(pg,amount=200); await ok(pg); t.eq('collected',await js(pg,'jobGot(DB.jobs[0])'),200)
        # cash paid protection when removing from team, then edit to less
        await nav(pg,'jobs/J-1001'); await act(pg,'visitAcc'); await fill(pg,m_e2='cash'); await ok(pg); t.eq('bal 80',await js(pg,'treasuryBalance()'),80)
        await act(pg,'editTeam'); await (await top(pg)).locator('[name=emp][value=e2]').uncheck(); await ok(pg,False); await esc(pg)
        await act(pg,'visitAcc'); await fill(pg,p_e2=100); await ok(pg); t.eq('bal 100',await js(pg,'treasuryBalance()'),100)
        # cancel job
        await act(pg,'jobCancel'); await ok(pg); t.eq('cancel due',await js(pg,'custStats(DB.customers[0].id).due'),0); t.eq('cancel bal',await js(pg,'treasuryBalance()'),100); await act(pg,'jobCancel'); t.eq('revive due',await js(pg,'custStats(DB.customers[0].id).due'),300)
        # negative treasury warning
        await nav(pg,'expenses'); await act(pg,'newExpense'); await fill(pg,amount=1000); await ok(pg); t.eq('neg warn','بالسالب' in await pg.inner_text('.toast'),True)
        await nav(pg,'expenses'); await act(pg,'newExpense'); await fill(pg,amount=-5); await ok(pg,False); await fill(pg,amount=0); await ok(pg,False); await esc(pg)
        # product, PO, sell, protection
        await nav(pg,'products'); await act(pg,'newProduct'); await fill(pg,name='كام',cost=100,price=150,qty=0); await ok(pg); await act(pg,'newPO'); await (await top(pg)).locator('[name=supplierId]').select_option('__new'); await pg.wait_for_timeout(20); await fill(pg,name='م'); await ok(pg); m=await top(pg); await m.locator('[name=qty]').fill('3'); await ok(pg)
        await nav(pg,'products/p1'); await act(pg,'stockAdj'); await fill(pg,dir='-1',qty=1,reason='تالف'); await ok(pg); t.eq('adj',await js(pg,'stockOf(DB.products[0])'),2); t.eq('loss in PL',await js(pg,"monthStats('2027-03').cogs"),100)
        await nav(pg,'purchases/PO-1001'); await act(pg,'del',type='purchase'); t.eq('po protected',await js(pg,'DB.purchases.length'),1); await esc(pg); await act(pg,'edit',type='purchase'); await (await top(pg)).locator('[name=qty]').fill('0.5'); await ok(pg,False); await (await top(pg)).locator('[name=qty]').fill('1'); await ok(pg); t.eq('po down',await js(pg,'stockOf(DB.products[0])'),0)
        await act(pg,'collect',scope='#view ',dir='out') if False else None
        await nav(pg,'suppliers'); await act(pg,'collect',dir='out'); await fill(pg,who='v1'); await ok(pg); t.eq('sup paid',await js(pg,"supStats('v1').due"),0)
        # renew contract, delete job with materials
        await nav(pg,'contracts'); await act(pg,'newContract'); await fill(pg,customerId=cid,value=1200,start='2026-03-10',end='2027-03-09'); await ok(pg); await act(pg,'renew'); await ok(pg); t.eq('renew',await js(pg,'DB.contracts[1].start+DB.contracts[1].end'),'2027-03-102028-03-09')
        for r in await js(pg,'Object.keys(PAGES)'): await nav(pg,r)
        await nav(pg,'customers/'+cid); await nav(pg,'employees/e1'); await pg.fill('#gsearch','img'); await pg.wait_for_timeout(50); t.eq('no xss',await js(pg,'window.__xss||0'),0); t.eq('no img el',await js(pg,"document.querySelectorAll('img').length"),0)
        # midnight
        await pg.clock.run_for(5*60*1000); await nav(pg,'dashboard'); t.eq('new day',await js(pg,'TODAY'),'2027-03-03')
        # corrupted storage
        await js(pg,"localStorage.setItem(KEY,'{bad')"); await pg.reload(); await pg.wait_for_selector('#view h1'); t.eq('corrupt recovers',await js(pg,"DB.customers.length+(localStorage.getItem(KEY+'-damaged')||'')"),'0{bad')
        # mobile menu
        await b.close(); b,c,pg=await boot(p,t,w=390,h=844,has_touch=True); await pg.click('#burger'); await pg.wait_for_timeout(300); await pg.click('#nav a[href="#/jobs"]'); await pg.wait_for_timeout(50); t.eq('mobile nav',await js(pg,"location.hash+document.body.classList.contains('nav-open')"),'#/jobsfalse'); await b.close()
        # print + dark
        b,c,pg=await boot(p,t); await pg.evaluate("s=>{DB=normalize(JSON.parse(s));save();render()}",open(DBF,encoding='utf8').read()); await nav(pg,'invoices/INV-1001'); await pg.emulate_media(media='print'); await pg.set_viewport_size({'width':794,'height':700}); await pg.screenshot(path=str(TMP)+'/print.png'); await nav(pg,'jobs/J-1001'); await pg.wait_for_timeout(50); t.eq('no profit on print',await pg.locator('.money').is_visible(),False); await pg.screenshot(path=str(TMP)+'/printj.png'); await pg.emulate_media(media='screen'); await pg.set_viewport_size({'width':1366,'height':800}); await act(pg,'theme',scope='.top '); await act(pg,'visitAcc'); await pg.clock.run_for(500); await pg.wait_for_timeout(300); await pg.screenshot(path=str(TMP)+'/dark.png'); await esc(pg); await nav(pg,'attendance?v=month'); await act(pg,'theme',scope='.top '); await pg.screenshot(path=str(TMP)+'/mon.png'); await pg.set_viewport_size({'width':390,'height':844}); await nav(pg,'employees/e1'); await pg.screenshot(path=str(TMP)+'/memp.png'); await b.close()
    print('PASS',t.ok,'FAIL',len(t.bad),'JSERR',t.errs[:5]); sys.exit(1 if t.bad or t.errs else 0)
asyncio.run(main())
