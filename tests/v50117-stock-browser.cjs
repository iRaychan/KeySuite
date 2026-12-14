'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..'),origin='https://phase003-stock.invalid';
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),p=path.resolve(root,'.'+u.pathname);if(u.origin!==origin||!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return r.abort();return u.pathname==='/index.html'?r.fulfill({contentType:'text/html',body:fs.readFileSync(p,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')}):r.fulfill({path:p})});
  const s=require('./fixtures/v50115-browser-state.json');const part=s.parts.find(p=>p.label==='Critical Cover'),pos=s.ledger.positions.find(p=>p.quantity===19&&!p.incomplete);
  const cfg=s.configurations.find(c=>c.id===pos.configuration_id),key=cfg.item_key,id=randomUUID(),missingId=randomUUID(),unitId=randomUUID();
  const receipt=s.ledger.events.find(e=>e.kind==='receive'&&s.ledger.positions.some(p=>p.id===e.destination_id));
  receipt.remark='Fixture original remark';
  s.spare_stock_version='v50117';s.spare_batches=[];s.spare_movements=[];
  const activeId=randomUUID(),closedId=randomUUID(),cancelledId=randomUUID();
  const spareEditId=randomUUID();
  if(process.env.KEYSUITE_TEST_V50203){
    const reservation={configuration_id:cfg.id,customer:'Fixture Industry',customer_id:'fixture-customer',quantity:3,
      fulfilled:0,reserved_on:'2026-12-10'};
    s.ledger.reservations=[{...reservation,id:activeId},{...reservation,id:closedId,customer:'Former Customer',fulfilled:3},
      {...reservation,id:cancelledId,customer:'Other Customer',released_at:'2026-12-11'}];
    receipt.customer_id='fixture-customer';
    receipt.customer='Fixture Industry';
    s.spare_batches.push({id,item_key:key,part_id:part.id,part_label:part.label,batch_no:'261211-001',
      specifications:{},quantity:2,original_quantity:2,received_on:'2026-12-11',location_id:pos.location_id,
      unit_cost_myr:25,supplier_id:s.suppliers[0].id,supplier:s.suppliers[0].label,created_at:'2026-12-11T01:00:00Z'});
    s.spare_movements.push({id:spareEditId,batch_id:id,item_key:key,part_id:part.id,part_label:part.label,
      source_batch_no:'261211-001',movement_type:'receive',specifications:{},specification_labels:{},
      location_id:pos.location_id,quantity:2,quantity_before:0,quantity_after:2,unit_cost_myr:25,
      supplier:s.suppliers[0].label,effective_on:'2026-12-11',recorded_at:'2026-12-11T01:00:00Z',
      reason:'Fixture purchase',remark:'',edit_revision:0});
  }
  s.ledger.lots.forEach((l,i)=>l.batch_no='261209-'+String(i+1).padStart(3,'0'));
  if(process.env.KEYSUITE_TEST_V50204){
    const original=s.ledger.lots.find(l=>l.id===pos.lot_id);
    original.remarks='First batch <QA>\nLine two';original.received_on='2026-12-01';
    for(const [day,remarks] of [[2,'Second batch remark'],[3,' \t ']]){
      const lot={...original,id:randomUUID(),received_on:'2026-12-0'+day,remarks};
      s.ledger.lots.push(lot);s.ledger.positions.push({...pos,id:randomUUID(),lot_id:lot.id});
    }
  }
  if(process.env.KEYSUITE_TEST_V50202){
    const existing=new Set(s.incomplete_units.filter(unit=>s.configurations.find(c=>c.id===unit.configuration_id)?.item_key===key).map(unit=>unit.id));
    s.incomplete_units=s.incomplete_units.filter(unit=>!existing.has(unit.id));
    s.missing_components=s.missing_components.filter(row=>!existing.has(row.unit_id));
  }
  pos.quantity-=1;pos.incomplete+=1;
  s.incomplete_units.push({id:unitId,position_id:pos.id,configuration_id:cfg.id,location_id:pos.location_id,lot_id:pos.lot_id,closed_at:null});
  s.missing_components.push({id:missingId,part_id:part.id,part_label:part.label,unit_id:unitId,purpose:'customer',quantity:1,specifications:{},specification_labels:{},spare_available:0,restored_event:null});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/index.html');
  await page.evaluate(({s,part,key,id,missingId,unitId,pos})=>{
   document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');window.KEYSUITE_ACCESS={company_id:'fixture'};window.KeySuitePermissions={level:()=> 'full'};
   window.qaCalls=[];
   window.KeySuiteCustomerStore={assignedSaveName:id=>id==='fixture-customer'?'Assigned Fixture Name':''};
   window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async(_,{p_action,p_payload:p})=>{
    if(p_action==='state')return {data:s,error:null};
    qaCalls.push({p_action,p_payload:p});
    if(p_action==='spare_receive')s.spare_batches.push({id,item_key:key,part_id:part.id,part_label:part.label,batch_no:'261211-001',specifications:p.specifications,quantity:Number(p.quantity),original_quantity:Number(p.quantity),received_on:p.date,location_id:p.location_id,unit_cost_myr:p.unit_cost_myr,supplier_id:p.supplier_id,supplier:'Test Supplier',created_at:'2026-12-11T01:00:00Z'});
    else if(p_action==='spare_remove')s.spare_batches.find(b=>b.id===p.batch_id).quantity-=Number(p.quantity);
    else if(p_action==='spare_repair'){s.spare_batches.find(b=>b.id===p.batch_id).quantity-=1;s.missing_components.find(m=>m.id===missingId).restored_event='fixture';s.incomplete_units.find(u=>u.id===unitId).closed_at='2026-12-11';const x=s.ledger.positions.find(x=>x.id===pos.id);x.quantity+=1;x.incomplete-=1}
    else if(p_action==='ledger_cannibalise')return {data:{saved:true},error:null};
    else if(p_action==='edit_movement'){const event=s.ledger.events.find(e=>e.id===p.event_id);event.remark=p.remark;event.edit_revision=1;}
    else if(p_action==='ledger_fulfill'){s.ledger.reservations.find(r=>r.id===p.reservation_id).fulfilled+=Number(p.quantity);}
    else if(p_action==='ledger_release'){s.ledger.reservations.find(r=>r.id===p.reservation_id).released_at='2026-12-12';}
    else if(p_action==='edit_spare_movement'){Object.assign(s.spare_movements.find(r=>r.id===p.event_id),{quantity:Number(p.quantity),remark:p.remark,edit_revision:1});}
    else return {error:{message:'Unexpected fixture action'}};
    return {data:{saved:true},error:null}
   }})};
  },{s,part,key,id,missingId,unitId,pos});
  await page.addStyleTag({url:origin+'/keystock-v100.css'});await page.addScriptTag({url:origin+'/keystock-v100.js'});
  await page.evaluate(()=>{document.dispatchEvent(new Event('DOMContentLoaded'));document.querySelectorAll('.page.active').forEach(x=>x.classList.remove('active'));document.getElementById('keyStock').classList.add('active');return KeyStock.refresh()});
  if(process.env.KEYSUITE_TEST_V50204){
    await page.locator('[data-stock-detail="'+key+'"]').click();
    const table=page.getByRole('table',{name:'Configuration stock'});
    const group=table.locator('tbody.stock-configuration-batches').filter({hasText:'01 Dec 2026'});
    const bucket=table.locator('[data-bucket][aria-controls="'+await group.getAttribute('id')+'"]');
    await bucket.click();
    assert.deepEqual(await group.locator('th').allTextContents(),['Date','Label','Location','Cost (RM)','Total','Reserve','Not Complete','On Hand','Actions']);
    const row=group.locator('tr').filter({has:page.locator(`[data-position="${pos.id}"]`)});
    const first=row.getByRole('button',{name:'01 Dec 2026 — view batch remark'});
    assert.deepEqual(await row.locator('[data-row-action]').allTextContents(),['+','R','−','C']);
    const plainDate=group.getByText('03 Dec 2026',{exact:true});
    assert.equal(await plainDate.evaluate(el=>el.tagName),'TD');
    assert.equal(await first.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 241, 191)');
    assert.equal((await row.boundingBox()).height,await plainDate.evaluate(el=>el.parentElement.getBoundingClientRect().height));
    const originalLot=s.ledger.lots.find(l=>l.id===pos.lot_id);
    assert.equal(await row.locator('td').nth(3).textContent(),Number(originalLot.unit_cost_myr).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2}));
    assert.equal(await row.locator('td').nth(4).textContent(),String(pos.quantity+pos.incomplete));
    const snapshot=await group.locator('tr').allTextContents();
    const dialog=page.getByRole('dialog',{name:'Batch remark'});
    if(process.env.KEYSUITE_TEST_OUTPUT)await group.screenshot({path:path.join(process.env.KEYSUITE_TEST_OUTPUT,'stock-dates-after.png')});
    await first.click();
    assert.equal(await dialog.locator('p').textContent(),'First batch <QA>\nLine two');
    if(process.env.KEYSUITE_TEST_OUTPUT)await page.screenshot({path:path.join(process.env.KEYSUITE_TEST_OUTPUT,'stock-remark-after.png')});
    await page.keyboard.press('Escape');
    assert(await first.evaluate(el=>el===document.activeElement));
    await group.getByRole('button',{name:'02 Dec 2026 — view batch remark'}).click();
    assert.equal(await dialog.locator('p').textContent(),'Second batch remark');
    await dialog.getByRole('button',{name:'Close'}).click();
    assert.deepEqual(await group.locator('tr').allTextContents(),snapshot);
    await page.locator('#stockDateOrder').selectOption('newest');
    assert.deepEqual((await group.locator('tr').allTextContents()).slice(1),snapshot.slice(1).reverse());
    assert.deepEqual(await page.evaluate(()=>qaCalls),[]);
    await row.getByRole('button',{name:'Deduct stock'}).click();
    assert.equal(await page.locator('#stockMovementAction').inputValue(),'issue');
    await page.locator('#stockMovementForm [name="batch_method"]').selectOption('manual');
    assert.equal(await page.locator('#stockMovementForm [name="position_id"]').inputValue(),pos.id);
    assert.deepEqual(await page.evaluate(()=>qaCalls),[]);
    console.log('PASS batch remark dates, exact remarks, plain date, keyboard close, focus, columns, row heights, quantities, costs, action labels, Stock Out navigation, sorting and read-only behavior');
    return;
  }
  if(!process.env.KEYSUITE_TEST_V50202){
  await page.locator('[data-stock-detail="'+key+'"]').click();
  const critical=page.locator('[data-detail-section="critical"]'),component=page.locator('[data-component-availability="'+part.id+'"]');
  if(!await critical.evaluate(e=>e.open))await critical.locator('summary').first().click();
  await component.locator('summary').first().click();
  const panel=component.locator('[data-spare-panel]'),form=panel.locator('form');
  await component.locator('[data-stock-spare="receive"]').first().click();
  await form.locator('[name="quantity"]').fill('5');await form.locator('[name="unit_cost_myr"]').fill('25');
  await form.locator('[name="supplier_id"]').selectOption(s.suppliers[0].id);await form.getByRole('textbox',{name:'Search location'}).click();
  await form.getByRole('button',{name:s.locations[0].label,exact:true}).click();
  await form.locator('[type="checkbox"]').check();await form.locator('button[type="submit"],button.btn:not([type])').first().click();
  await page.waitForFunction(()=>qaCalls.length===1);await page.getByText('Saved successfully.',{exact:true}).waitFor();
  assert.match(await component.locator('summary').first().innerText(),/Separate spares: 5/);
  await component.locator('[data-stock-spare="remove"]').first().click();
  assert.equal(await form.locator('[name="spare_batch"] option:checked').textContent(),'261211-001');
  assert.equal(await form.locator('[name="spare_available"]').inputValue(),'5');
  await form.locator('[name="quantity"]').fill('1');await form.locator('[name="reason"]').fill('Fixture spare sale');await form.locator('[type="checkbox"]').check();await form.locator('button.btn:not([type])').first().click();
  await page.waitForFunction(()=>qaCalls.length===2);await page.getByText('Saved successfully.',{exact:true}).waitFor();
  assert.match(await component.locator('summary').first().innerText(),/Separate spares: 4/);
  await component.locator('[data-stock-spare="repair"]').first().click();
  await form.locator('[name="missing_id"]').selectOption(missingId);
  assert.equal(await form.locator('[name="quantity"]').inputValue(),'1');
  await form.locator('[name="reason"]').fill('Fixture repair');await form.locator('[type="checkbox"]').check();await form.locator('button.btn:not([type])').first().click();
  await page.waitForFunction(()=>qaCalls.length===3);await page.getByText('Saved successfully.',{exact:true}).waitFor();
  assert.match(await component.locator('summary').first().innerText(),/Separate spares: 3/);
  const calls=await page.evaluate(()=>qaCalls);
  assert.deepEqual(calls.map(c=>c.p_action),['spare_receive','spare_remove','spare_repair']);
  assert.equal(calls[0].p_payload.item_key,key);assert.equal(calls[0].p_payload.part_id,part.id);assert.equal(calls[1].p_payload.batch_id,id);assert.equal(calls[2].p_payload.missing_id,missingId);
  console.log('PASS actual Critical Group purchase/removal/repair forms, exact IDs, independent spare metrics, batch-only label and automatic details',JSON.stringify(calls.map(c=>c.p_action)));
  const move=page.locator('[data-row-action="issue"][data-position="'+pos.id+'"]');
  if(!await move.isVisible())for(const b of await page.locator('[data-bucket]').all()){if(await b.getAttribute('aria-expanded')==='false')await b.click();if(await move.isVisible())break}
  await move.click();
  const movement=page.locator('#stockMovementForm'),selectedBatch=movement.locator('[name="position_id"]');
  const labels=await selectedBatch.locator('option:not([value=""])').allTextContents();
  assert(labels.length&&labels.every(l=>/^\d{6}-\d{3}$/.test(l)),JSON.stringify(labels));
  assert.equal(await selectedBatch.inputValue(),pos.id);
  assert.equal(await selectedBatch.locator('option:checked').textContent(),s.ledger.lots.find(l=>l.id===pos.lot_id).batch_no);
  assert.equal(await movement.locator('[name="batch_date"]').inputValue(),s.ledger.lots.find(l=>l.id===pos.lot_id).received_on);
  assert.equal(await movement.locator('[name="available"]').inputValue(),String(pos.quantity+1-Number(pos.reserved)));
  console.log('PASS pump Selected Batch displays permanent number only; internal position UUID remains value; date and available fields populate');
  } else {
  await page.locator('#keyStock [data-tab="history"]').click();
  await page.locator('#stockEdit').click({delay:3150});
  assert.equal(await page.locator('#stockEdit').textContent(),'Done Editing');
  assert.equal(await page.locator('[data-tab="history"]').getAttribute('aria-current'),'page');
  const target=page.locator('tr').filter({has:page.locator('[data-edit-movement="'+receipt.id+'"]')});
  assert.deepEqual(await page.locator('#stockHistoryTable thead th').allTextContents(),
    ['Date','Model','Customer Name','Movement Type','Qty','Location','Status','Remark','Action']);
  if(process.env.KEYSUITE_TEST_V50203)assert.equal(await target.locator('td').nth(2).textContent(),'Assigned Fixture Name');
  await target.getByText('Remark',{exact:true}).click();
  await target.getByText('Fixture original remark',{exact:true}).waitFor();
  await target.getByRole('button',{name:'Edit'}).click();
  const editor=page.locator('#stockMovementEditPanel');
  await editor.getByRole('heading',{name:'Edit Stock In'}).waitFor();
  assert.equal(await editor.locator('[name="quantity"]').inputValue(),String(receipt.quantity));
  assert.equal(await editor.locator('[name="remark"]').inputValue(),'Fixture original remark');
  await editor.locator('[name="remark"]').fill('Corrected fixture remark');
  await editor.getByRole('button',{name:'Save Changes'}).click();
  await page.waitForFunction(()=>qaCalls.length===1);
  const edit=await page.evaluate(()=>qaCalls.at(-1));
  assert.equal(edit.p_action,'edit_movement');
  assert.equal(edit.p_payload.event_id,receipt.id);
  assert.equal(edit.p_payload.remark,'Corrected fixture remark');
  assert(!('quantity' in edit.p_payload));
  console.log('PASS Stock History columns, expandable remark, Stock In form and original-event remark save.');
  await page.locator('#keyStock [data-tab="check"]').click();
  await page.locator('[data-stock-detail="'+key+'"]').click();
  const donorPart=s.parts.find(p=>p.label==='Impeller');
  const group=page.locator('[data-detail-section="critical"]');
  if(!await group.evaluate(e=>e.open))await group.locator('summary').first().click();
  const impeller=page.locator('[data-component-availability="'+donorPart.id+'"]');
  await impeller.locator('summary').first().click();
  const donorControl=impeller.locator('[data-unit="'+unitId+'"]');
  assert(await donorControl.count(),JSON.stringify(await impeller.locator('[data-stock-cannibalise]').evaluateAll(buttons=>buttons.map(b=>b.dataset))));
  await donorControl.first().click();
  const removal=page.locator('#stockMovementForm');
  assert.equal(await removal.locator('[name="unit_id"]').inputValue(),unitId);
  assert(await removal.locator('[data-component-id="'+donorPart.id+'"]').isChecked());
  const casing=s.parts.find(p=>p.label==='Pump Casing');
  await removal.locator('[data-component-id="'+casing.id+'"]').check();
  assert.equal(await removal.locator('[data-component-id="'+part.id+'"]').count(),0);
  await removal.locator('[name="purpose"]').selectOption('customer');
  await removal.getByRole('button',{name:'Save Cannibalise Stock'}).click();
  await page.waitForFunction(()=>qaCalls.length===2);
  const remove=await page.evaluate(()=>qaCalls.at(-1));
  assert.equal(remove.p_action,'ledger_cannibalise');
  assert.equal(remove.p_payload.unit_id,unitId);
  assert.deepEqual(remove.p_payload.parts.map(x=>x.part_id).sort(),[donorPart.id,casing.id].sort());
  console.log('PASS component shortcut preselects the incomplete pump and submits two available parts together.');
  if(process.env.KEYSUITE_TEST_V50203){
   await page.locator('[data-tab="reservations"]').click();
   assert.equal(await page.locator('#stockEdit').textContent(),'Done Editing');
   const active=page.locator('section.stock-reservations-group'),history=page.locator('details.stock-reservations-group');
   assert.equal(await history.evaluate(el=>el.open),false);
   await active.locator('input[type=search]').fill('signed fixture');
   const reservation=active.locator('[data-reservation="'+activeId+'"]');
   assert(await reservation.isVisible());
   await reservation.locator('summary').click();
   const fulfill=reservation.locator('[data-fulfill]');
   const metrics=await fulfill.evaluate(form=>[...form.querySelectorAll(':scope > label')].map(el=>[
     el.firstChild.textContent.trim(),el.querySelector('input:not([type=hidden])').getBoundingClientRect().height]));
   assert.deepEqual(metrics.map(x=>x[0]),['Quantity','Date','Invoice No.','Delivery Reference','Serial No.']);
   assert.equal(new Set(metrics.map(x=>x[1])).size,1);
   const buttons=await fulfill.locator('.stock-inline-footer button').evaluateAll(items=>items.map(el=>{
     const box=el.getBoundingClientRect();
     return [box.y,box.height,getComputedStyle(el).backgroundColor];
   }));
   assert.deepEqual(buttons[0].slice(0,2),buttons[1].slice(0,2));
   assert.deepEqual(buttons.map(b=>b[2]),['rgb(21, 128, 61)','rgb(180, 35, 24)']);
   if(process.env.KEYSUITE_V50203_EVIDENCE)await page.screenshot({path:path.join(process.env.KEYSUITE_V50203_EVIDENCE,'reservation-action.png')});
   await fulfill.locator('[name=quantity]').fill('2');
   await fulfill.getByText('Confirm Stock Out',{exact:true}).click();
   await page.getByText('Saved successfully.',{exact:true}).waitFor();
   assert.match(await reservation.locator('summary').textContent(),/1 open/);
   await reservation.locator('summary').click();
   page.once('dialog',d=>d.accept());
   await reservation.getByText('Return to Available',{exact:true}).click();
   await page.getByText('Saved successfully.',{exact:true}).waitFor();
   assert.equal(await active.locator('[data-reservation="'+activeId+'"]').count(),0);
   await history.locator(':scope > summary').click();
   await history.getByRole('combobox',{name:'Reservation status'}).selectOption('Cancelled');
   assert(await history.locator('[data-reservation="'+activeId+'"]').isVisible());
   assert(!await history.locator('[data-reservation="'+closedId+'"]').isVisible());
   await history.locator('input[type=search]').fill('fixture industry');
   assert(!await history.locator('[data-reservation="'+cancelledId+'"]').isVisible());
   await page.locator('#stockReservationFormPanel > summary').click();
   const create=page.locator('#stockReservationForm');
   const heights=await create.locator('label :is(input:not([type=hidden]),select)').evaluateAll(fields=>
     fields.filter(el=>el.getBoundingClientRect().width>0).map(el=>el.getBoundingClientRect().height));
   assert.deepEqual([...new Set(heights)],[40]);
   await page.locator('[data-tab="history"]').click();
   await page.locator('[data-edit-spare="'+spareEditId+'"]').click();
   await editor.getByRole('heading',{name:'Edit Spare Stock In'}).waitFor();
   await editor.locator('[name=quantity]').fill('3');
   await editor.getByRole('button',{name:'Save Changes'}).click();
   await page.getByText('Saved successfully.',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>qaCalls.at(-1).p_payload.event_id),spareEditId);
   if(process.env.KEYSUITE_V50203_EVIDENCE)await page.screenshot({path:path.join(process.env.KEYSUITE_V50203_EVIDENCE,'stock-history.png')});
   await page.locator('#stockEdit').click();
   assert.equal(await page.locator('#stockEdit').textContent(),'Hold 3s to Edit');
   console.log('PASS reservation form layout, independent filters, active-to-history transfer, and edit mode navigation.');
  }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
