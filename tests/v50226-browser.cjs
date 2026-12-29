'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const input=[
  ['BGH','Bgh','bgh','bgh-8-50','BGH 8-50',2.2,3,'G2','G2',[1,3]],
  ['BGCH','Bgch','bgch','bgsh-2-5','BGCH 2-5',0.55,0.75,'G1','G1',[1]],
  ['BSW-G','Bswg','bswg','bsw-40g15','BSW 40G15',1.1,1.5,null,'G1½',[11,1,3]],
  ['BWO','Bwo','bwo','bwo-400','BWO 400',3,4,'G2½','G2',[3]],
  ['DIVERTRON','Divertron','divertron','divertron-4ma','Divertron 4Ma',0.75,1,null,'G1',[1]],
  ['SLJ','Slj','slj','slj-400','SLJ 400',0.4,0.55,'G1½','G2',[1]],
  ['DRAINAGE','Drainage','drainage','drainage-100ma','Drainage 100Ma',0.75,1,null,'G1½',[1]]
];
const product=(id,model,kw,hp,inlet,outlet)=>({id,model,kw,hp,inlet,outlet});
const chc=['CHC 64-1-1','CHC 64-1','CHC 64-2-2','CHC 64-2-1','CHC 64-2','CHC 64-3-2',
  'CHC 64-3-1','CHC 64-3','CHC 64-4-2','CHC 64-4-1','CHC 64-4','CHC 64-10'];

async function main(){
 const browser=await webkit.launch();
 try{
  const page=await browser.newPage();
  const mainHtml=read('index.html');
  const sections=[...input.flatMap(([,name,prefix])=>['product'+name,prefix+'PriceList']),'productSlk','slkPriceList']
    .map(id=>mainHtml.match(new RegExp('<section id="'+id+'"[\\s\\S]*?</section>'))[0]);
  await page.route('http://keysuite.test/',route=>route.fulfill({contentType:'text/html',
    body:'<main id="appView">'+sections.join('')+'</main><div id="quotationHistoryNotice"></div>'+
    '<dialog id="quickStockDialog"><button id="quickStockClose">Close</button><input id="quickStockSearch">'+
    '<p id="quickStockStatus"></p><table><tbody id="quickStockRows"></tbody></table></dialog>'}));
  await page.goto('http://keysuite.test/');
  await page.evaluate(({input,chc})=>{
   const series=new Map(input.map(([family,,,id,model,kw,hp,inlet,outlet,slots])=>[family,{
    models:[{id,model,kw,hp,inlet,outlet}],configurations:slots.map(phase=>({model_id:id,phase}))
   }]));
   window.fixturePrices=[];window.quotes=[];window.assemblies=[];window.allowed=true;
   window.KEYSUITE_SECURE_DATA={categories:[{id:'CAT'}]};
   window.KeySuiteAuthority={isBrandSeriesAllowed:()=>window.allowed};
   window.KeySuiteV391={state:{brands:[{id:'B',brand_name:'B.G.Reich'}]}};
   window.KeySuitePermissions={level:()=>window.allowed?'full':'none',canViewQuotation:()=>true};
   window.KeySuiteAuth={getClient:()=>({
    from(table){
     const type=table.replace('ks_horizontal_pump_','');
     return {
      select(){return {eq:(_,family)=>Promise.resolve({data:series.get(family)[type]||[]})}},
      upsert:async records=>{window.fixturePrices.push(records);return {}}
     };
    },
    async rpc(){return {data:[
     {key:'BSW-G:bsw-40g15',family:'BSW-G',model:'BSW 40G15',catalogue_variants:['BSW-G:MA','BSW-G:M','BSW-G:T'],
      configurations:[{id:'MA',variant:'BSW-G:MA',total:7,reserve:1,incomplete:1,on_hand:5},{id:'M',variant:'BSW-G:M',total:2,reserve:0,incomplete:0,on_hand:2}]},
     ...chc.slice().reverse().map(model=>({key:model,family:'CHC_G1',model}))
    ]}}
   })};
   window.KeySuiteApp={canEditQuotation:()=>true,ensureQuotationPricingContext:()=>true,
    getPricingCustomer:()=>({id:'C',pricingCategoryId:'CAT'})};
   window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>window.allowed};
   window.KeySuitePricing={calculatePrice:()=>({finalPrice:99}),sourceSnapshot:()=>({}),quoteBlockReason:()=>''};
   window.KeySuiteManualPrice={quote:item=>window.quotes.push(item)};
   window.KeySuiteAssembly={addItem:(item,config)=>window.assemblies.push({item,config})};
   window.KeySuitePriceList={renderBrhSettings:prefix=>window.KeySuiteHorizontalPumps[
    input.find(row=>row[2]===prefix)[0]].renderPrices()};
  },{input,chc});
  for(const file of ['pump-catalogue-v50226.js','stock-phase-display.js','stock-model-search-v50227.js','phase01-stock.js','horizontal-pumps-v50225.js'])
    await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
  const select=async(family,id)=>page.evaluate(async({family,id})=>{
   document.querySelectorAll('.page').forEach(node=>{node.hidden=node.id!==id;node.classList.toggle('active',node.id===id);});
   await window.KeySuiteHorizontalPumps[family].pageShown(id);
  },{family,id});
  for(const [family,pageName,prefix,,,,,,,slots] of input){
   await select(family,'product'+pageName);
   await page.locator('#'+prefix+'Supply').selectOption(slots[0]===3?'3':'1');
   const grid=page.locator('#'+prefix+'ProductGrid');
   assert.equal(await grid.locator('.product-model-row').count(),1);
   assert.equal(await grid.getByRole('button',{name:'Curve'}).count(),0);
   const pos=await grid.locator('.product-model-row').evaluate(row=>({
    model:row.dataset.stockModel,variant:row.dataset.stockVariant
   }));
   await grid.getByRole('button',{name:'Quote',exact:true}).click();
   await page.waitForFunction(variant=>window.quotes.at(-1)?.pricingSource.variant===variant,pos.variant);
   const quote=await page.evaluate(()=>window.quotes.at(-1));
   assert.equal(quote.model,pos.model);
   assert.equal(quote.productFamily,family);
   assert.match(quote.description,/c\/w\t.+2Pole Motor/);
   assert.doesNotMatch(quote.description,/B3/);
   await grid.getByRole('button',{name:'Assembly',exact:true}).click();
   await page.waitForFunction(variant=>window.assemblies.at(-1)?.item.pricingSource.variant===variant,pos.variant);
   assert.equal(await page.evaluate(()=>window.assemblies.at(-1).config.completePump),true);
   if(family==='BSW-G'){
    assert.match(quote.description,/Float switch/);
    await page.locator('#bswgSupply').selectOption('3');
    assert.equal(await page.locator('#bswgAutomatic').isDisabled(),true);
    assert.equal(await grid.locator('h3').textContent(),'BSW 40G15T');
   }
   if(family==='SLJ')assert.match(quote.description,/\nDischarge: G2\n/);
   await select(family,prefix+'PriceList');
   const prices=page.locator('#'+prefix+'PriceRows input[data-horizontal-pump-price]');
   assert.equal(await prices.count(),slots.length);
   assert.equal(await prices.first().inputValue(),'');
  }
  await select('BSW-G','bswgPriceList');
  const autoPrice=page.locator('#bswgPriceRows input[data-horizontal-pump-price="11"]');
  await autoPrice.fill('125.50');
  await page.locator('#bswgPriceRows select[data-horizontal-pump-rarity="11"]').selectOption('fixed');
  await page.locator('#bswgPriceRows button[data-horizontal-pump-save]').click();
  await page.waitForFunction(()=>window.fixturePrices.length>0);
  const written=await page.evaluate(()=>window.fixturePrices.at(-1));
  assert.deepEqual(written,[{family:'BSW-G',model_id:'bsw-40g15',phase:11,currency:'MYR',price:125.5,rarity:'fixed'}]);
  assert.equal(await page.locator('#bswgPriceRows input[data-horizontal-pump-price="1"]').inputValue(),'');
  await page.evaluate(async()=>{
   await window.KeySuiteHorizontalPumps['BSW-G'].saveRate('USD',4.25);
   await window.KeySuiteHorizontalPumps.BWO.saveRate('USD',4.55);
  });
  assert.deepEqual(await page.evaluate(()=>[
   window.KeySuiteHorizontalPumps['BSW-G'].rates(),
   window.KeySuiteHorizontalPumps.BWO.rates()
  ]),[{MYR:1,STOCK:1,USD:4.25},{MYR:1,STOCK:1,USD:4.55}]);
  await select('BSW-G','productBswg');
  await page.locator('#productBswg').getByRole('button',{name:'Quick Stock Check'}).click();
  await page.waitForFunction(()=>document.querySelector('#quickStockRows').children.length>0);
  const quick=page.locator('#quickStockSearch'), rows=page.locator('#quickStockRows tr');
  await quick.fill('BSW 40G15');
  assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(row=>[row.cells[0].textContent,row.cells[5].textContent])),
    [['BSW 40G15MA','5'],['BSW 40G15M','2'],['BSW 40G15T','0']]);
  await quick.fill('BSW 40G15M');
  assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(row=>row.cells[0].textContent)),['BSW 40G15M']);
  await quick.fill('CHC 64-');
  assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(row=>row.cells[0].textContent)),chc);
  await page.locator('#quickStockClose').click();
  await page.evaluate(()=>{window.allowed=false;window.dispatchEvent(new Event('KEYSUITE_AUTHORITY_CHANGED'));});
  assert.equal(await page.locator('#bswgProductGrid .product-model-row').count(),0);
  console.log('PASS automated WebKit Product, phase filters, unavailable curve, independent Pricelist prices and rates, quote and complete-pump Assembly handoffs, exact Quick Stock, CHC order and authority clearing');

  const app=read('app.js');
  const snippet=app.slice(app.indexOf('const QUOTATION_BACKUP_MAX_CHARS'),app.indexOf('function cacheSecureQuotes'));
  const cacheResult=await page.evaluate(code=>new Function(code)(window),`
    const currentCompanyId=()=>window.fixtureCompany,currentEmail=()=>window.fixtureEmail;
    window.fixtureCompany='C1';window.fixtureEmail='a@example.test';
    const store={get:(key,fallback)=>JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback)),
      set:(key,row)=>localStorage.setItem(key,JSON.stringify(row))};
    ${snippet}
    localStorage.setItem('ks_history_summary_v50087:C1|a@example.test','[]');
    localStorage.setItem('ks_draft','draft');
    localStorage.setItem('ks_preferences','preferences');
    const summary=compactQuotationBackup(Array.from({length:4000},(_,id)=>({id,text:'a'.repeat(5000)})));
    const success=writeHistoryCache(historyScope(),{summary});
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new DOMException('Fixture quota','QuotaExceededError')};
    const failed=!writeHistoryCache(historyScope(),{summary:[]});
    Storage.prototype.setItem=set;
    const retained=readHistoryCache().summary.length===summary.length;
    window.fixtureCompany='C2';const isolated=!readHistoryCache().summary;
    window.fixtureCompany='C1';window.fixtureEmail='b@example.test';const usersIsolated=!readHistoryCache().summary;
    const recovered=writeHistoryCache(historyScope(),{summary});
    return {success,failed,retained,isolated,usersIsolated,recovered,
      cap:summary.length<=100&&JSON.stringify(summary).length<=200000,
      cleaned:!localStorage.getItem('ks_history_summary_v50087:C1|a@example.test'),
      preserved:localStorage.getItem('ks_draft')==='draft'&&localStorage.getItem('ks_preferences')==='preferences'};
  `);
  assert.ok(Object.values(cacheResult).every(Boolean),JSON.stringify(cacheResult));
  console.log('PASS automated WebKit large history cache bound, quota failure and recovery, legacy summary cleanup, draft/preferences and tenant/user isolation');
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
