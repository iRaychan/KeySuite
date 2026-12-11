'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://phase002-stock.invalid',out=process.env.KEYSUITE_TEST_OUTPUT;
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  await context.route('**/*',r=>{const u=new URL(r.request().url()),p=path.resolve(root,'.'+u.pathname);if(u.origin!==origin||!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return r.abort();return u.pathname==='/index.html'?r.fulfill({contentType:'text/html',body:fs.readFileSync(p,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')}):r.fulfill({path:p})});
  const s=require('./fixtures/v50115-browser-state.json'),position=s.ledger.positions.find(p=>p.quantity===19&&!p.reserved&&!p.incomplete),key=s.configurations.find(c=>c.id===position.configuration_id).item_key;
  const rows=s.ledger.positions.filter(p=>s.configurations.find(c=>c.id===p.configuration_id)?.item_key===key);
  const totals=rows.reduce((a,p)=>({total:a.total+p.quantity+p.incomplete,reserve:a.reserve+p.reserved,incomplete:a.incomplete+p.incomplete,hand:a.hand+p.quantity-p.reserved}),{total:0,reserve:0,incomplete:0,hand:0});
  const page=await context.newPage();await page.goto(origin+'/index.html');
  await page.evaluate(({s,position,totals})=>{
   document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');window.KEYSUITE_ACCESS={company_id:'fixture'};window.KeySuitePermissions={level:()=> 'full'};window.qaCalls=[];
   window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async(_,{p_action,p_payload})=>{
    if(p_action==='state')return {data:s,error:null};
    qaCalls.push({p_action,p_payload});
    if(p_action==='cancel_batch_preview')return {data:{eligible:true,total:totals.total,quantity:position.quantity,reserved:totals.reserve,incomplete:totals.incomplete,on_hand:totals.hand}};
    if(p_action==='cancel_batch'){const p=s.ledger.positions.find(p=>p.id===p_payload.position);p.quantity=0;p.edit_revision++;return {data:{cancelled:true}}}
    return {error:{message:'Unexpected fixture action'}};
   }})};
  },{s,position,totals});
  await page.addScriptTag({url:origin+'/keystock-v100.js'});
  await page.evaluate(()=>{document.dispatchEvent(new Event('DOMContentLoaded'));document.querySelectorAll('.page.active').forEach(x=>x.classList.remove('active'));document.getElementById('keyStock').classList.add('active');return KeyStock.refresh()});
  await page.locator('[data-stock-detail="'+key+'"]').click();
  const edit=page.locator('#stockEdit');await edit.scrollIntoViewIfNeeded();const rect=await edit.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.waitForTimeout(3100);await page.mouse.up();
  const button=page.locator('[data-cancel-position="'+position.id+'"]');
  if(!await button.isVisible()){for(const b of await page.locator('[data-bucket]').all()){if(await b.getAttribute('aria-expanded')==='false')await b.click();if(await button.isVisible())break}}
  assert(await button.isVisible());
  let allow=false,prompts=[];
  page.on('dialog',async d=>{prompts.push({type:d.type(),text:d.message()});if(d.type()==='prompt')await d.accept('Fixture reason');else if(allow)await d.accept();else await d.dismiss()});
  await button.click();await page.waitForFunction(()=>qaCalls.length===1);await page.waitForTimeout(200);
  assert.deepEqual((await page.evaluate(()=>qaCalls)).map(c=>c.p_action),['cancel_batch_preview']);
  const confirmation=prompts.find(p=>p.type==='confirm').text;
  for(const needle of ['Fixture reason','Label:','Date:','Location:','Unit cost:','Quantity removed: 19','Total: '+totals.total+' → '+(totals.total-19),'Reserve: '+totals.reserve+' → '+totals.reserve,'Not Complete: '+totals.incomplete+' → '+totals.incomplete,'On Hand: '+totals.hand+' → '+(totals.hand-19)])assert(confirmation.includes(needle),'missing '+needle);
  allow=true;await button.click();await page.waitForFunction(()=>qaCalls.length===3);await page.waitForTimeout(200);
  const calls=await page.evaluate(()=>qaCalls);assert.deepEqual(calls.map(x=>x.p_action),['cancel_batch_preview','cancel_batch_preview','cancel_batch']);
  assert.equal(calls[2].p_payload.expected_quantity,19);assert.equal(calls[2].p_payload.expected_model_total,totals.total);assert.equal(calls[2].p_payload.reason,'Fixture reason');assert.equal(calls[2].p_payload.request_id,calls[1].p_payload.request_id);
  assert(await page.getByText('Saved successfully.',{exact:true}).isVisible());
  if(out)await page.screenshot({path:path.join(out,'stock-cancel-fixture-result.png')});
  console.log('PASS actual red Delete UI: hold to edit, read-only preflight, reason, precise balances, dismiss without mutation, confirm sends exactly one request and refreshes',JSON.stringify(totals));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
