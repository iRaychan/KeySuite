'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require(process.env.BHI_PLAYWRIGHT||'playwright');

async function run(){
 const browser=await webkit.launch();
 try{
  const page=await browser.newPage();
  page.on('pageerror',error=>console.error(error.message));
  await page.route('https://stock-fixture.invalid/',route=>route.fulfill({body:'<nav></nav><main></main>',contentType:'text/html'}));
  await page.goto('https://stock-fixture.invalid/');
  await page.evaluate(()=>{
   const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(new Date()).map(p=>[p.type,p.value]));
   const day=parts.year+'-'+parts.month+'-'+parts.day;
   const model={key:'BFI:demo',family:'BFI',model:'BFI 1-2T',brand:'B.G.Reich',choices:[]};
   const event={id:'original',kind:'issue',item_key:model.key,model:model.model,quantity:1,serials:[],
    customer:'Test Customer',recorded_at:new Date().toISOString(),effective_on:day,configuration_snapshot:'SS304',edit_revision:0};
   const state={config_version:'v105',permissions:{view_stock:true},ledger_permissions:{view_stock:true,confirm_stock_out:true},
    catalog:[model],items:[],locations:[],suppliers:[],groups:[],options:[],configurations:[],opening_balances:[],
    critical_quantities:[],mappings:[],series_mappings:[],ledger:{events:[event],positions:[],lots:[],reservations:[]}};
   window.allowed=false;
   window.voidCalls=[];
   window.KeySuitePermissions={level:key=>key==='delete_stock_movement'&&!window.allowed?'none':'full'};
   window.KeySuiteAuth={getClient:()=>({rpc:async(name,payload)=>{
    if(name==='keysuite_void_stock_movement_v50215'){
     window.voidCalls.push(payload);
     event.voided_at=event.recorded_at;
     event.void_reversal_id='reversal';
     state.ledger.events.push({...event,id:'reversal',kind:'return',voided_at:null,reverses_void_id:event.id});
     return {data:{event_id:event.id,reversal_id:'reversal'}};
    }
    return {data:name==='keysuite_stock_v100'?structuredClone(state):{}};
   }})};
  });
  await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'../keystock-v100.js'),'utf8')});
  await page.evaluate(()=>window.KeyStock.refresh());
  await page.getByRole('button',{name:'Stock History',exact:true}).click();
  await page.getByRole('button',{name:'Edit',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Hold 3s to Delete'}).count(),0);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.evaluate(()=>window.allowed=true);
  await page.getByRole('button',{name:'Edit',exact:true}).click();
  const button=page.getByRole('button',{name:'Hold 3s to Delete'});
  await button.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('Space');
  assert.equal(await page.evaluate(()=>window.voidCalls.length),0);
  let confirmations=0;
  page.on('dialog',async dialog=>{
   assert.match(dialog.message(),/Stock Out[\s\S]*BFI 1-2T[\s\S]*SS304[\s\S]*Quantity: 1[\s\S]*Test Customer[\s\S]*Date:/i);
   if(++confirmations===1)await dialog.dismiss();else await dialog.accept();
  });
  const hold=async()=>{
   await button.focus();
   await page.keyboard.down('Space');
   await page.waitForTimeout(3350);
   await page.keyboard.up('Space');
  };
  await hold();
  assert.equal(confirmations,1);
  assert.equal(await page.evaluate(()=>window.voidCalls.length),0);
  await hold();
  await page.waitForFunction(()=>window.voidCalls.length===1);
  assert.equal(confirmations,2);
  assert.match(await page.locator('#stockHistoryResults').textContent(),/Voided.*Original quantity 1/i);
  assert.equal(await page.getByRole('button',{name:'Edit',exact:true}).count(),0);
  await page.getByText('Filter',{exact:true}).click();
  await page.locator('#stockHistorySelection').selectOption('BFI:demo');
  assert.match(await page.locator('.stock-history-metrics').innerText(),/Total Delivered\s*0/);
  await page.getByRole('button',{name:'Stock Movement',exact:true}).click();
  assert.equal(await page.locator('#stockMovementTime [data-period]').inputValue(),'1');
  assert.match(await page.locator('#stockMovementResults').textContent(),/No .*movements/i);
  console.log('PASS WebKit: authorized three-second hold, short release, canceled confirmation, one accepted RPC, void history, lifetime totals and Today movement filter.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});
