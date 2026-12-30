from h import *
async def main():
    t=T()
    async with async_playwright() as p:
        b,c,pg=await boot(p,t)
        for k in ['employees','customers','suppliers','products','serials','purchases','invoices','devices','jobs','tickets','contracts','quotes','rentals','expenses','payroll','advances','manual','moves']:
            t.eq('empty '+k, await js(pg,f'DB.{k}.length'),0)
        t.eq('empty balance',await js(pg,'treasuryBalance()'),0)
        for r in await js(pg,'Object.keys(PAGES)'):
            await nav(pg,r); t.eq('empty page '+r, 'حدث خطأ' in await pg.inner_text('#view'),False)
        # opening
        await nav(pg,'treasury'); await act(pg,'opening'); await fill(pg,v=20000); await ok(pg)
        # employees: daily, monthly, hourly, visit
        async def emp(name,pt,rate,hire='2026-11-01',field='1'):
            await nav(pg,'employees'); await act(pg,'newEmployee'); await fill(pg,name=name,payType=pt,hire=hire,field=field)
            if pt!='visit': await fill(pg,rate=rate)
            await ok(pg); return await js(pg,'DB.employees.at(-1).id')
        E1=await emp('أحمد يومي','daily',400); E2=await emp('سيد شهري','monthly',6000); E3=await emp('علي ساعة','hourly',50); E4=await emp('محمود زيارة','visit',0)
        # validation: missing name
        await nav(pg,'employees'); await act(pg,'newEmployee'); await ok(pg,False); t.eq('inline err',await pg.locator('.ferr').count(),1); await esc(pg); t.eq('esc closes',await pg.locator('.modal-bg').count(),0)
        # attendance in Nov through API-level matrix clicks, few through UI
        async def att(e,d,i,o,st='P'):
            await nav(pg,'attendance?d='+d); r=f'tr[data-e="{e}"] '
            if st!='P': await pg.locator(r+f'input[value="{st}"]').check(force=True); return
            for k,v in (('in',i),('out',o)):
                if v: l=pg.locator(r+f'input[data-k="{k}"]'); await l.fill(v); await l.dispatch_event('change')
        # November 2026: 2nd is Monday. shift 9:00 8h grace 15
        await att(E1,'2026-11-02','09:00','17:00')   # full 400
        await att(E1,'2026-11-03','09:10','17:05')   # within grace 400
        await att(E1,'2026-11-04','11:00','17:00')   # 6h -> 300, late 2h
        await att(E1,'2026-11-05','09:00','20:00')   # 11h -> 400, ot 3h not paid
        await att(E1,'2026-11-07','',  '',st='A')
        await att(E1,'2026-11-08','22:00','06:00')   # night 8h -> 400 (late 13h)
        t.eq('daily base nov',await js(pg,f"payrollCalc('{E1}','2026-11').gross"),1900)
        t.eq('daily ot min',await js(pg,f"payrollCalc('{E1}','2026-11').b.ot"),180)
        t.eq('daily worked',await js(pg,f"payrollCalc('{E1}','2026-11').b.worked"),480+475+360+660+480)
        t.eq('daily absent',await js(pg,f"payrollCalc('{E1}','2026-11').b.A"),1)
        await js(pg,"DB.settings.otOn=true;DB.settings.otRate=1.5;save()")
        t.eq('daily OT on',await js(pg,f"payrollCalc('{E1}','2026-11').gross"),1900+round(3*50*1.5))
        await js(pg,"DB.settings.otOn=false;save()")
        await att(E2,'2026-11-10','','',st='A'); await att(E2,'2026-11-11','09:00','13:00')
        t.eq('monthly nov: 6000-200-100',await js(pg,f"payrollCalc('{E2}','2026-11').gross"),5700)
        await att(E3,'2026-11-02','09:00','16:30'); await att(E3,'2026-11-03','10:00','')
        t.eq('hourly 7.5*50',await js(pg,f"payrollCalc('{E3}','2026-11').gross"),375)
        t.eq('open flagged',await js(pg,f"payrollCalc('{E3}','2026-11').b.open"),1)
        # current month monthly = 28 days
        t.eq('monthly dec to 28',await js(pg,f"payrollCalc('{E2}','2026-12').gross"),5600)
        # today buttons
        await nav(pg,'attendance'); await act(pg,'attNow',scope=f'tr[data-e="{E4}"] ',k='in'); t.eq('now in',await js(pg,f"attRec('{E4}',TODAY).in"),'16:00')
        await pg.clock.run_for(3600*1000); await act(pg,'attNow',scope=f'tr[data-e="{E4}"] ',k='out'); t.eq('now out',await js(pg,f"attRec('{E4}',TODAY).out"),'17:00')
        t.eq('row hours', (await pg.inner_text(f'tr[data-e="{E4}"] .x-h')).strip(),'1:00')
        await act(pg,'attAll'); await ok(pg); t.eq('all in',await js(pg,"DB.employees.filter(e=>attDay(e,TODAY).code==='P').length"),4)
        await act(pg,'attOut'); await fill(pg,t='17:00'); await ok(pg); t.eq('all out',await js(pg,"DB.employees.filter(e=>attDay(e,TODAY).open).length"),0)
        # out without in rejected
        await nav(pg,'attendance?d=2026-12-27'); l=pg.locator(f'tr[data-e="{E1}"] input[data-k="out"]'); await l.fill('17:00'); await l.dispatch_event('change'); t.eq('out w/o in',await js(pg,f"attRec('{E1}','2026-12-27')"),None)
        # month cell edit
        await nav(pg,'attendance?v=month&m=2026-12'); await act(pg,'attEdit',e=E1,d='2026-12-20'); await fill(pg,**{'in':'09:00','out':'17:00'}); await ok(pg); t.eq('month cell',await js(pg,f"attDay(by(DB.employees,'{E1}'),'2026-12-20').worked"),480)
        await act(pg,'attEdit',e=E1,d='2026-12-20'); await act(pg,'attDel',scope='.modal-bg '); t.eq('month cell clear',await js(pg,f"attRec('{E1}','2026-12-20')"),None)
        # rate change effective Dec doesn't alter Nov
        await nav(pg,'employees/'+E1); await act(pg,'edit',type='employee'); await fill(pg,rate=500); await ok(pg)
        t.eq('nov unchanged',await js(pg,f"payrollCalc('{E1}','2026-11').gross"),1900); t.eq('dec new rate',await js(pg,f"payrollCalc('{E1}','2026-12').gross"),500)
        # advance bigger than salary carries over
        await nav(pg,'employees/'+E3); await act(pg,'newAdvance'); await fill(pg,amount=1000,date='2026-11-15',deductMonth='2026-11'); await ok(pg)
        t.eq('adv ded capped',await js(pg,f"payrollCalc('{E3}','2026-11').ded"),375); t.eq('net zero',await js(pg,f"payrollCalc('{E3}','2026-11').net"),0)
        await nav(pg,'payroll?m=2026-11'); await nav(pg,f'employees/{E3}?m=2026-11'); await act(pg,'paySal'); await ok(pg)
        t.eq('adv left',await js(pg,"advLeft(DB.advances[0])"),625); t.eq('adv carried to dec',await js(pg,f"payrollCalc('{E3}','2026-12').advOut"),625)
        # bal 20000-1000
        t.eq('bal after adv',await js(pg,'treasuryBalance()'),19000)
        # pay daily partial + bonus + penalty
        await nav(pg,'payroll?m=2026-11'); await act(pg,'paySal',e=E1); await fill(pg,bonus=100,pen=50); await pg.wait_for_timeout(20)
        t.eq('net preview',await (await top(pg)).locator('[name=amount]').input_value(),'1950')
        await fill(pg,amount=5000); await ok(pg,False); await fill(pg,amount=1000); await ok(pg)
        t.eq('remaining after partial',await js(pg,f"payrollCalc('{E1}','2026-11').net"),950)
        await act(pg,'payAll'); await ok(pg); t.eq('paid all',await js(pg,"DB.employees.every(e=>payrollCalc(e.id,'2026-11').net<=0)"),True)
        t.eq('bal after payroll',await js(pg,'treasuryBalance()'),19000-1950-5700)
        # undo a pay
        rid=await js(pg,f"DB.payroll.find(p=>p.empId==='{E2}').id"); await act(pg,'del',type='payrec',id=rid); await ok(pg); t.eq('undo pay',await js(pg,'treasuryBalance()'),19000-1950); 
        await act(pg,'paySal',e=E2); await ok(pg); B=19000-1950-5700
        # products incl. dropdown "add new" for category
        await nav(pg,'products'); await act(pg,'newProduct'); await fill(pg,name='كاميرا 5MP',track='serial',cost=1000,price=1500,min=2,qty=3,sns='SN1 SN2')
        await (await top(pg)).locator('[name=cat]').select_option('__new'); await pg.wait_for_timeout(30); await fill(pg,x='كاميرات واي فاي'); await ok(pg)
        t.eq('nested added selected',await (await top(pg)).locator('[name=cat]').input_value(),'كاميرات واي فاي'); await ok(pg); P1=await js(pg,'DB.products.at(-1).id')
        t.eq('cat saved',await js(pg,'DB.products.at(-1).cat'),'كاميرات واي فاي'); t.eq('stock3',await js(pg,'stockOf(DB.products[0])'),3)
        await nav(pg,'products'); await act(pg,'newProduct'); await fill(pg,name='كابل',track='meter',cost=10,price=20,qty=100); await ok(pg); P2=await js(pg,'DB.products.at(-1).id')
        await nav(pg,'products'); await act(pg,'newProduct'); await fill(pg,name='مصنعية',track='service',price=250); await ok(pg); P3=await js(pg,'DB.products.at(-1).id')
        # PO with new supplier from dropdown
        await nav(pg,'purchases'); await act(pg,'newPO'); await (await top(pg)).locator('[name=supplierId]').select_option('__new'); await pg.wait_for_timeout(30); await fill(pg,name='مورد أ'); await ok(pg)
        m=await top(pg); await m.locator('[name=pid]').first.select_option(P1); await m.locator('[name=qty]').first.fill('3'); await m.locator('[name=price]').first.fill('1200')
        await act(pg,'leAdd',scope='.modal-bg '); await m.locator('[name=pid]').nth(1).select_option(P2); await m.locator('[name=qty]').nth(1).fill('100'); await m.locator('[name=price]').nth(1).fill('14')
        t.eq('po total', 'ج.م' in await m.locator('#itot').inner_text() and '5,000' in await m.locator('#itot').inner_text(),True)
        await fill(pg,paid=2000); await ok(pg); B-=2000
        t.eq('avg cost cam',await js(pg,'DB.products[0].cost'),1100); t.eq('avg cost cable',await js(pg,'DB.products[1].cost'),12); t.eq('stock 6',await js(pg,'stockOf(DB.products[0])'),6); t.eq('stock 200',await js(pg,'stockOf(DB.products[1])'),200)
        t.eq('sup due',await js(pg,'supStats(DB.suppliers[0].id).due'),3000)
        await nav(pg,'purchases/PO-1001'); await act(pg,'edit'); m=await top(pg); await m.locator('[name=price]').first.fill('1000'); await ok(pg); t.eq('po edit cost back',await js(pg,'DB.products[0].cost'),1000); t.eq('po edit stock',await js(pg,'stockOf(DB.products[0])'),6)
        await act(pg,'edit'); m=await top(pg); await m.locator('[name=price]').first.fill('1200'); await ok(pg); t.eq('po edit cost fwd',await js(pg,'DB.products[0].cost'),1100)
        await act(pg,'pay'); await fill(pg,amount=9999); await ok(pg,False); await fill(pg,amount=1000); await ok(pg); B-=1000; t.eq('sup due2',await js(pg,'supStats(DB.suppliers[0].id).due'),2000)
        # VISIT: new job with new customer and 2 employees
        await nav(pg,'jobs'); await act(pg,'newJob'); await (await top(pg)).locator('[name=customerId]').select_option('__new'); await pg.wait_for_timeout(30); await fill(pg,name='عميل أ',phone='0100'); await ok(pg)
        t.eq('site auto',await (await top(pg)).locator('[name=siteId]').input_value(),await js(pg,'DB.customers[0].sites[0].id'))
        m=await top(pg); await m.locator('[name=type]').select_option('صيانة'); await fill(pg,title='تصليح DVR',fee=1000)
        await m.locator(f'[name=emp][value={E1}]').check(); await m.locator(f'[name=pay_{E1}]').fill('200'); await m.locator(f'[name=emp][value={E4}]').check(); await m.locator(f'[name=pay_{E4}]').fill('150'); await ok(pg)
        J='J-1001'; t.eq('job hash',await js(pg,'location.hash'),'#/jobs/'+J); t.eq('plan net',await js(pg,f"jobMoney(by(DB.jobs,'{J}')).net"),650); t.eq('bal unaffected',await js(pg,'treasuryBalance()'),B)
        await act(pg,'visitAcc'); await fill(pg,now=700,**{f'm_{E1}':'salary',f'm_{E4}':'cash'}); await act(pg,'vxAdd',scope='.modal-bg '); m=await top(pg); await m.locator('[name=xa]').fill('80'); await m.locator('[name=xn]').fill('بنزين')
        s=await m.locator('#vsum').inner_text(); t.eq('live net 570','570' in s,True); t.eq('live due 300','300' in s,True); await ok(pg); B+=700-150-80
        t.eq('visit bal',await js(pg,'treasuryBalance()'),B); t.eq('visit net',await js(pg,f"jobMoney(by(DB.jobs,'{J}')).net"),570); t.eq('E1 dec gross +200',await js(pg,f"payrollCalc('{E1}','2026-12').gross"),700); t.eq('E4 salary none',await js(pg,f"payrollCalc('{E4}','2026-12').gross"),0)
        t.eq('cust due',await js(pg,'custStats(DB.customers[0].id).due'),300)
        # materials
        await act(pg,'addMaterial'); await fill(pg,pid=P2,qty=10); await ok(pg); t.eq('mat net',await js(pg,f"jobMoney(by(DB.jobs,'{J}')).net"),450); t.eq('cable 190',await js(pg,'stockOf(DB.products[1])'),190)
        await act(pg,'addMaterial'); await fill(pg,pid=P1,qty=1,sn='SN2'); await ok(pg); t.eq('dev made',await js(pg,"DB.devices.length+DB.devices[0].sn"),'1SN2'); t.eq('mat net2',await js(pg,f"jobMoney(by(DB.jobs,'{J}')).net"),-650)
        await act(pg,'delMaterial',k='1'); await ok(pg); t.eq('returned',await js(pg,"stockOf(DB.products[0])*10+DB.devices.length"),60)
        await act(pg,'pay',scope='#view .card '); await ok(pg); B+=300; t.eq('cust clear',await js(pg,'custStats(DB.customers[0].id).due'),0); t.eq('bal',await js(pg,'treasuryBalance()'),B)
        # over-collect rejected; auto fee
        await act(pg,'visitAcc'); await fill(pg,now=50); await ok(pg,False); await esc(pg)
        await act(pg,'jobStatus',s='مكتمل'); t.eq('done',await js(pg,f"by(DB.jobs,'{J}').status"),'مكتمل'); t.eq('no modal',await pg.locator('.modal-bg').count(),0)
        # invoice on second job + serials + partial
        await nav(pg,'customers/'+await js(pg,'DB.customers[0].id')); await act(pg,'newJob'); await fill(pg,title='تركيب 2 كاميرا'); m=await top(pg); await m.locator(f'[name=emp][value={E4}]').check(); await m.locator(f'[name=pay_{E4}]').fill('300'); await ok(pg)
        await act(pg,'newInvoice'); m=await top(pg); await m.locator('[name=pid]').first.select_option(P1); await m.locator('[name=qty]').first.fill('9'); await ok(pg,False); await m.locator('[name=qty]').first.fill('2'); await m.locator('[name=sns]').first.fill('SN1')
        await act(pg,'leAdd',scope='.modal-bg '); await m.locator('[name=pid]').nth(1).select_option(P3); await m.locator('[name=qty]').nth(1).fill('2'); await fill(pg,discount=100,paid=1400); await ok(pg); B+=1400
        t.eq('inv total',await js(pg,'invTotal(DB.invoices[0])'),3400); t.eq('inv cost',await js(pg,'invCost(DB.invoices[0])'),2200); t.eq('sn1 sold',await js(pg,"DB.invoices[0].lines[0].serials[0]"),'SN1'); t.eq('devices2',await js(pg,'DB.devices.length'),2)
        t.eq('job2 net',await js(pg,"jobMoney(DB.jobs[1]).net"),3400-2200-300); t.eq('warranty',await js(pg,'DB.devices[0].warrantyEnd'),'2027-12-28')
        await nav(pg,'jobs/J-1002'); await act(pg,'visitAcc'); await fill(pg,fee=100,now=600); await ok(pg); B+=600; t.eq('alloc fee',await js(pg,'jobGot(DB.jobs[1])'),100); t.eq('alloc inv',await js(pg,'invPaid(DB.invoices[0])'),1900)
        # invoice edit qty 2->1 returns stock
        await nav(pg,'invoices/INV-1001'); await act(pg,'edit'); m=await top(pg); await m.locator('[name=sns]').first.fill('SN1'); await m.locator('[name=qty]').first.fill('1'); await ok(pg,False) if False else await ok(pg)
        t.eq('inv edited',await js(pg,'invTotal(DB.invoices[0])'),1900); t.eq('stock back',await js(pg,'stockOf(DB.products[0])'),5); t.eq('dev1',await js(pg,'DB.devices.map(x=>x.sn).join()'),'SN1')
        # cheque
        await nav(pg,'invoices'); await act(pg,'newInvoice'); await fill(pg,customerId=await js(pg,'DB.customers[0].id')); m=await top(pg); await m.locator('[name=pid]').first.select_option(P2); await m.locator('[name=qty]').first.fill('50'); await ok(pg); await act(pg,'pay'); await fill(pg,due='2027-01-05'); await ok(pg)
        t.eq('chq not in cash',await js(pg,'treasuryBalance()'),B); await act(pg,'payClear'); B+=1000; t.eq('chq cleared',await js(pg,'treasuryBalance()'),B)
        await act(pg,'del',type='invoice'); await ok(pg); B-=1000; t.eq('inv deleted bal',await js(pg,'treasuryBalance()'),B); t.eq('cable restored',await js(pg,'stockOf(DB.products[1])'),190); t.eq('to list',await js(pg,'location.hash'),'#/invoices')
        # quote -> job -> invoice
        await nav(pg,'quotes'); await act(pg,'newQuote'); await fill(pg,customerId=await js(pg,'DB.customers[0].id')); m=await top(pg); await m.locator('[name=pid]').first.select_option(P1); await m.locator('[name=qty]').first.fill('2'); await ok(pg)
        await act(pg,'qStatus',s='مقبول'); await act(pg,'qToJob'); await ok(pg); await act(pg,'newInvoice'); await ok(pg); t.eq('quote inv',await js(pg,'invTotal(DB.invoices.at(-1))'),3000); t.eq('quote link',await js(pg,'DB.quotes[0].jobId'),'J-1003')
        # contract
        await nav(pg,'contracts'); await act(pg,'newContract'); await fill(pg,customerId=await js(pg,'DB.customers[0].id'),value=4000); await ok(pg); await act(pg,'pay'); await fill(pg,amount=1500); await ok(pg); B+=1500; t.eq('contract bal',await js(pg,'treasuryBalance()'),B); await act(pg,'visitJob',n='0'); await ok(pg); t.eq('visit linked',await js(pg,'DB.jobs.at(-1).contractId'),'K-101')
        # rent
        await nav(pg,'rent'); await act(pg,'newRental'); await fill(pg,name='المحل',amount=3000,dueDay=5,start='2026-11'); await ok(pg); t.eq('late 2',await js(pg,'lateRents().length'),2)
        await act(pg,'payRent',m='2026-11'); await fill(pg,amount=1000); await ok(pg); t.eq('partial rent',await js(pg,"rentStatus(DB.rentals[0],'2026-11').left"),2000); await act(pg,'payRent',m='2026-11'); await ok(pg); await act(pg,'payRent',m='2026-12'); await ok(pg); B-=6000; t.eq('rent done',await js(pg,'lateRents().length'),0); t.eq('rent bal',await js(pg,'treasuryBalance()'),B)
        await act(pg,'edit',type='rental'); await fill(pg,amount=3500); await ok(pg); t.eq('old rent same',await js(pg,"rentStatus(DB.rentals[0],'2026-11').paid"),True); t.eq('dec diff',await js(pg,"rentStatus(DB.rentals[0],'2026-12').left"),500)
        # expense general + new cat via dropdown
        await nav(pg,'expenses'); await act(pg,'newExpense'); await (await top(pg)).locator('[name=cat]').select_option('__new'); await pg.wait_for_timeout(30); await fill(pg,x='نثريات'); await ok(pg); await fill(pg,amount=120.5); await ok(pg); B-=120.5; t.eq('exp decimals',await js(pg,'treasuryBalance()'),B)
        # list manager rename propagates, delete with reassign
        await act(pg,'edit',type='expense',id=await js(pg,'DB.expenses.at(-1).id')); await act(pg,'selEdit',scope='.modal-bg [data-f=cat] '); m=await top(pg); i=await js(pg,"DB.lists.expCat.indexOf('نثريات')"); await m.locator(f'input[data-i="{i}"]').fill('مصاريف نثرية'); await m.locator(f'input[data-i="{i}"]').dispatch_event('change')
        t.eq('renamed',await js(pg,'DB.expenses.at(-1).cat'),'مصاريف نثرية'); await m.locator(f'[data-rm="{i}"]').click(); await pg.wait_for_timeout(30); await fill(pg,to='أخرى'); await ok(pg); t.eq('reassigned',await js(pg,'DB.expenses.at(-1).cat'),'أخرى'); await m.locator('.mf [data-close]').click(); t.eq('select follows',await (await top(pg)).locator('[name=cat]').input_value()!='',True); await esc(pg)
        # manual
        await nav(pg,'treasury'); await act(pg,'manualTx',dir='out'); await fill(pg,amount=500,text='سحب'); await ok(pg); B-=500; t.eq('manual',await js(pg,'treasuryBalance()'),B)
        # ticket->job
        await nav(pg,'tickets'); await act(pg,'newTicket'); await fill(pg,customerId=await js(pg,'DB.customers[0].id')); await fill(pg,deviceId=await js(pg,'DB.devices[0].id'),desc='مش شغالة'); await ok(pg); await act(pg,'tkToJob'); await ok(pg); await act(pg,'jobStatus',s='مُسلَّم'); t.eq('ticket closed',await js(pg,'DB.tickets[0].status'),'مغلقة')
        # delete protection
        await nav(pg,'employees/'+E1); await act(pg,'edit',type='employee'); await act(pg,'del',scope='.modal-bg '); t.eq('protected',await js(pg,f"!!by(DB.employees,'{E1}')"),True); await esc(pg); await esc(pg)
        # P&L independent recompute for December
        s=await js(pg,"monthStats('2026-12')"); D=await js(pg,'DB')
        inv=[i for i in D['invoices'] if i['date'][:7]=='2026-12']; tot=lambda i:sum(l['qty']*l['price'] for l in i['lines'])-i['discount']
        fees=sum(j['fee'] for j in D['jobs'] if j['date']<='2026-12-28'); sales=sum(map(tot,inv))+fees+4000
        cost=sum(l['qty']*l['cost'] for i in inv for l in i['lines'])+sum(x['qty']*x['cost'] for j in D['jobs'] for x in j['materials'])
        vis=sum(p['amount'] for j in D['jobs'] for p in j['pay'].values()); exp=sum(x['amount'] for x in D['expenses'] if not x.get('rentId'))
        sal=500+5600+400  # E1 one day at 500; E2 28/30; E3 today 8h*50=400
        t.eq('PL sales',s['sales'],sales); t.eq('PL cogs',s['cogs'],cost); t.eq('PL visit',s['visit'],vis); t.eq('PL rent',s['rent'],3000); t.eq('PL other',s['other'],exp); t.eq('PL sal',s['sal'],sal); t.eq('PL net',s['net'],sales-cost-vis-exp-3000-sal)
        # cash ledger independent
        cash=20000+sum(p['amount'] for i in D['invoices'] for p in i['payments'] if p['cleared'])+sum(p['amount'] for j in D['jobs'] for p in j['receipts'])+sum(p['amount'] for k in D['contracts'] for p in k['payments'])-sum(p['amount'] for o in D['purchases'] for p in o['payments'])-sum(x['amount'] for x in D['expenses'])-sum(x['amount'] for x in D['payroll'])-sum(x['amount'] for x in D['advances'])-sum(p['amount'] for j in D['jobs'] for p in j['pay'].values() if p['mode']=='cash')-500
        t.eq('ledger',await js(pg,'treasuryBalance()'),round(cash,2)); t.eq('ledger=running',B,round(cash,2)); t.eq('methods sum',await js(pg,'sum(Object.values(methodBalances()))'),B)
        t.eq('stock integrity',await js(pg,"DB.products.every(p=>{const i=sum(DB.moves.filter(x=>x.pid===p.id),x=>x.qty)+sum(DB.purchases.flatMap(o=>o.lines.filter(l=>l.pid===p.id)),l=>l.qty)-sum(DB.invoices.flatMap(o=>o.lines.filter(l=>l.pid===p.id)),l=>l.qty)-sum(DB.jobs.flatMap(o=>o.materials.filter(l=>l.pid===p.id)),l=>l.qty);return p.track==='service'||i===stockOf(p)})"),True)
        # persistence + backup roundtrip
        before=await js(pg,'JSON.stringify(DB)'); await pg.reload(); await pg.wait_for_selector('#view h1'); t.eq('persist',await js(pg,'JSON.stringify(DB)'),before)
        await nav(pg,'settings')
        async with pg.expect_download() as dl: await act(pg,'exportDB')
        f=str(TMP/'bk.json'); await (await dl.value).save_as(f); await act(pg,'wipe'); await fill(pg,x='لا'); await ok(pg,False); await fill(pg,x='مسح'); await ok(pg); t.eq('wiped',await js(pg,'DB.customers.length'),0)
        await nav(pg,'settings'); await pg.set_input_files('#impf',f); await pg.wait_for_timeout(200); await ok(pg); t.eq('restored',await js(pg,'treasuryBalance()'),B)
        open(DBF,'w',encoding='utf8').write(await js(pg,'JSON.stringify(DB)'))
        await b.close()
    print('PASS',t.ok,'FAIL',len(t.bad),'JSERR',t.errs[:5]); sys.exit(1 if t.bad or t.errs else 0)
asyncio.run(main())
