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
  s.spare_stock_version='v50117';s.spare_batches=[];s.spare_movements=[];
  s.ledger.lots.forEach((l,i)=>l.batch_no='261209-'+String(i+1).padStart(3,'0'));
  pos.quantity-=1;pos.incomplete+=1;
  s.incomplete_units.push({id:unitId,position_id:pos.id,configuration_id:cfg.id,location_id:pos.location_id,lot_id:pos.lot_id,closed_at:null});
  s.missing_components.push({id:missingId,part_id:part.id,part_label:part.label,unit_id:unitId,purpose:'customer',quantity:1,specifications:{},specification_labels:{},spare_available:0,restored_event:null});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/index.html');
  await page.evaluate(({s,part,key,id,missingId,unitId,pos})=>{
   document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');window.KEYSUITE_ACCESS={company_id:'fixture'};window.KeySuitePermissions={level:()=> 'full'};
   window.qaCalls=[];
   window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async(_,{p_action,p_payload:p})=>{
    if(p_action==='state')return {data:s,error:null};
    qaCalls.push({p_action,p_payload:p});
    if(p_action==='spare_receive')s.spare_batches.push({id,item_key:key,part_id:part.id,part_label:part.label,batch_no:'261211-001',specifications:p.specifications,quantity:Number(p.quantity),original_quantity:Number(p.quantity),received_on:p.date,location_id:p.location_id,unit_cost_myr:p.unit_cost_myr,supplier_id:p.supplier_id,supplier:'Test Supplier',created_at:'2026-12-11T01:00:00Z'});
    else if(p_action==='spare_remove')s.spare_batches.find(b=>b.id===p.batch_id).quantity-=Number(p.quantity);
    else if(p_action==='spare_repair'){s.spare_batches.find(b=>b.id===p.batch_id).quantity-=1;s.missing_components.find(m=>m.id===missingId).restored_event='fixture';s.incomplete_units.find(u=>u.id===unitId).closed_at='2026-12-11';const x=s.ledger.positions.find(x=>x.id===pos.id);x.quantity+=1;x.incomplete-=1}
    else return {error:{message:'Unexpected fixture action'}};
    return {data:{saved:true},error:null}
   }})};
  },{s,part,key,id,missingId,unitId,pos});
  await page.addStyleTag({url:origin+'/keystock-v100.css'});await page.addScriptTag({url:origin+'/keystock-v100.js'});
  await page.evaluate(()=>{document.dispatchEvent(new Event('DOMContentLoaded'));document.querySelectorAll('.page.active').forEach(x=>x.classList.remove('active'));document.getElementById('keyStock').classList.add('active');return KeyStock.refresh()});
  await page.locator('[data-stock-detail="'+key+'"]').click();
  const critical=page.locator('[data-detail-section="critical"]'),component=page.locator('[data-component-availability="'+part.id+'"]');
  if(!await critical.evaluate(e=>e.open))await critical.locator('summary').first().click();
  await component.locator('summary').first().click();
  const panel=component.locator('[data-spare-panel]'),form=panel.locator('form');
  await component.locator('[data-stock-spare="receive"]').first().click();
  await form.locator('[name="quantity"]').fill('5');await form.locator('[name="unit_cost_myr"]').fill('25');
  await form.locator('[name="supplier_id"]').selectOption(s.suppliers[0].id);await form.locator('[name="location_id"]').selectOption(s.locations[0].id);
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
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
