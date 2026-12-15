'use strict';
const {chromium}=require('playwright');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const after=path.resolve(__dirname,'..');
const before=path.resolve(after,'../development-v50204');
const evidence=path.resolve(after,'../releases-v50205/evidence');
const fixture=require('./fixtures/v50115-browser-state.json');
const file=(root,name)=>fs.readFileSync(path.join(root,name),'utf8');

async function load(browser,root){
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block',timezoneId:'America/Los_Angeles'});
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),filename=path.resolve(root,'.'+url.pathname);
    if(url.origin!=='https://keysuite-fixture.invalid'||!filename.startsWith(root+path.sep)||!fs.existsSync(filename))return route.abort();
    if(url.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:file(root,'index.html')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')});
    return route.fulfill({path:filename});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2026-12-14T16:02:00Z'));
  await page.goto('https://keysuite-fixture.invalid/index.html');
  const data=structuredClone(fixture);
  const example=data.ledger.events.find(e=>e.kind==='receive');
  const common={...example,customer:'Fixture Customer with a deliberately long name for horizontal table testing',
    serials:[],effective_on:'2026-12-15',recorded_at:'2026-12-14T16:01:00Z',remark:'Fixture <remark>\nSecond line'};
  data.ledger.events.push(...[['receive',10],['issue',3],['reserve',2],['transfer',5]].map(([kind,quantity])=>
    ({...common,id:randomUUID(),kind,quantity})),{...common,id:randomUUID(),effective_on:'2026-12-14',customer:'Yesterday fixture'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.evaluate(data=>{
    window.qaAllowed=true;
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    window.KeySuiteApp={showPage(id){document.querySelectorAll('main .page').forEach(p=>p.classList.toggle('active',p.id===id));window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:id}}));}};
    window.KEYSUITE_ACCESS={company_id:'fixture',role:'owner'};
    window.KeySuitePermissions={level:key=>key==='view_stock_summary'&&!window.qaAllowed?'none':'full',can:()=>true};
    window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-user'}}),getClient:()=>({
      rpc:async(_name,args)=>args.p_report==='summary'?{data:{series:[{family:'ES',quantity:10,value:1200,unvalued_quantity:0},{family:'BFI',quantity:0,value:0,unvalued_quantity:0}],unvalued:[]}}:{data}
    })};
    window.KeySuiteCommercialIdentity={captureSelection:p=>({...p,commercialIdentity:{model:p.model,brandId:'test'}})};
    window.KeySuitePricing={findBfiPrice:(model,phase)=>({calc:{finalPrice:phase==='1Ph'?222:1270},model}),quoteBlockReason:()=>'',sourceSnapshot:found=>({product_id:found.model})};
    window.KeySuiteApp.ensureQuotationPricingContext=()=>true;
    window.KeySuiteApp.addExternalQuoteItem=item=>(window.qaQuote=item);
  },data);
  for(const name of ['keystock-v100.js','bfi-data-v42302.js','bfi-v42302.js'])await page.addScriptTag({content:file(root,name)});
  await page.evaluate(()=>KeySuiteApp.showPage('keyStock'));
  await page.locator('#stockTabs [data-tab=history]').click();
  await page.locator('#stockHistoryTable').waitFor();
  return {page,context,errors};
}
const shot=(page,name)=>page.screenshot({path:path.join(evidence,name+'.png')});
async function dashboard(page,root){
  await page.evaluate(()=>{
    KeySuiteApp.showPage('dashboard');
    const host=document.getElementById('dashboard');
    host.insertAdjacentHTML('beforeend','<div id="ksDutyStatus"></div><div id="ksV39442Results"></div>');
    window.fixtureDashboardEntry={key:'fixture-es',family:'ES',productGroup:'ES',brand:{id:'fixture',brand_name:'B.G.Reich'}};
    const original=KeySuiteAuth.getClient;
    KeySuiteAuth.getClient=()=>({...original(),rpc:async()=>({data:[
      {key:'ES:g',family:'ES',model:'ES 50-26G',variants:{SS304:2,SS316:6}},
      {key:'ES:standard',family:'ES',model:'ES 50-26',variants:{}}
    ]})});
  });
  const script=file(root,'v40201-quick-selection.js')
    .replace('const selectedEntries=()=>customerPriceScope().entries.filter(e=>state.savedKeys.has(e.key));','const selectedEntries=()=>[window.fixtureDashboardEntry];')
    .replace('function customerPriceScope(){','function customerPriceScope(){return {entries:[window.fixtureDashboardEntry]};')
    .replace(/let attempts=0;function boot\(\).*(?=\n\}\)\(\);)/,
      'window.fixtureDash={state,renderResults,style,refresh:typeof refreshStockAvailability==="function"?refreshStockAvailability:null};');
  await page.addScriptTag({content:script});
  await page.evaluate(async()=>{
    const {state,renderResults,style,refresh}=window.fixtureDash;
    style();
    state.results['fixture-es']={suitable:true,data:{model:'ES 50-26G',motor_kw:37,pole:2,alternatives:[
      {model:'ES 50-26',motor_kw:37,pole:2},{model:'ES 50-26H',motor_kw:37,pole:2}
    ]}};
    renderResults(true);
    await refresh?.();
  });
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const old=await load(browser,before),current=await load(browser,after),p=current.page;
    await shot(old.page,'002-before-stock-history');
    await shot(old.page,'006-before-stock-navigation');
    await shot(p,'002-after-stock-history');
    assert.match(await p.locator('#stockHistoryTime summary').innerText(),/Today/);
    const rows=p.locator('#stockHistoryTable tbody tr');
    assert.equal(await rows.count(),4);
    assert.deepEqual(await p.locator('#stockHistoryTable th').allTextContents(),['Date','Customer Name','Action','Model','In','Out','Movement Type','Status']);
    assert.equal(await rows.filter({hasText:'Stock In'}).locator('td:nth-child(5)').innerText(),'10');
    assert.equal(await rows.filter({hasText:'Stock Out'}).locator('td:nth-child(6)').innerText(),'3');
    assert.equal(await rows.filter({hasText:'Reserve'}).locator('td:nth-child(5)').innerText(),'');
    await p.locator('[data-history-remark]').first().click();
    assert.equal(await p.locator('#stockHistoryRemark p').textContent(),'Fixture <remark>\nSecond line');
    await shot(p,'002-after-remark');
    await p.locator('#stockHistoryRemark button').click();
    await p.locator('[data-edit-movement]').first().click();
    assert.match(await p.locator('#stockMovementEditPanel h3').innerText(),/Edit/);
    await p.locator('#stockHistoryTime summary').click();
    await p.locator('#stockHistoryTime select').selectOption('all');
    assert(await rows.count()>4);
    await p.locator('#stockTabs [data-tab=check]').click();
    await p.locator('#stockTabs [data-tab=history]').click();
    assert.match(await p.locator('#stockHistoryTime summary').innerText(),/Today/);
    await p.setViewportSize({width:900,height:1000});
    const top=p.locator('.stock-history-scroll'),bottom=p.locator('#stockHistoryResults .stock-scroll');
    await top.waitFor();
    await top.evaluate(node=>{node.scrollLeft=52;});
    await p.waitForFunction(()=>document.querySelector('#stockHistoryResults .stock-scroll').scrollLeft>0);
    await bottom.evaluate(node=>{node.scrollLeft=0;});
    await p.waitForFunction(()=>document.querySelector('.stock-history-scroll').scrollLeft===0);
    await p.locator('#stockTabs [data-tab=summary]').click();
    await p.locator('[data-summary-series=ES]').waitFor();
    await p.setViewportSize({width:1440,height:1000});
    await shot(p,'006-after-stock-summary');
    await p.locator('[data-summary-series=ES]').click();
    assert.equal(await p.locator('#stockFamily').inputValue(),'ES');
    const widths=[];
    for(const width of [1280,1920,2560]){
      await p.setViewportSize({width,height:1000});
      await p.locator('#stockQuery').fill('ES 32');
      const content=p.locator('#stockContent');
      const expanded=(await content.boundingBox()).width;
      await shot(p,`007-${width}-expanded`);
      await p.getByRole('button',{name:'Collapse KeyStock sidebar'}).click();
      await p.locator('.stock-sidebar-collapsed').waitFor();
      const collapsed=(await content.boundingBox()).width;
      assert(collapsed-expanded>190,JSON.stringify({width,expanded,collapsed,grid:await p.locator('.stock-workspace').evaluate(n=>getComputedStyle(n).gridTemplateColumns)}));
      assert(await p.locator('#stockTabs').evaluate(nav=>
        [...nav.querySelectorAll('button')].every(button=>button.getBoundingClientRect().right<=nav.getBoundingClientRect().right)));
      assert.equal(await p.locator('#stockQuery').inputValue(),'ES 32');
      widths.push({viewport:width,expanded,collapsed});
      await shot(p,`007-${width}-collapsed`);
      await p.getByRole('button',{name:'Expand KeyStock sidebar'}).click();
    }
    await p.evaluate(()=>{window.qaAllowed=false;window.dispatchEvent(new Event('keysuite-permissions-changed'));});
    await p.locator('#stockQuery').waitFor();
    assert.equal(await p.locator('#stockTabs [data-tab=summary]').count(),0);
    const phased=await p.evaluate(()=>['1Ph','3Ph'].map(motor_phase=>{
      KeySuiteBFI.routeSelection({model:'BFI 10-3T',motor_phase});
      return {model:qaQuote.model,description:qaQuote.description,price:qaQuote.unitPrice,identity:qaQuote.commercialIdentity.model};
    }));
    assert.deepEqual(phased.map(x=>[x.model,x.identity,x.price]),[['BFI 10-3','BFI 10-3',222],['BFI 10-3T','BFI 10-3T',1270]]);
    assert.match(phased[0].description,/240V \/ 1Ph/);
    assert.match(phased[1].description,/415V \/ 3Ph/);
    for(const [browserPage,label] of [[old.page,'before'],[p,'after']]){
      await browserPage.evaluate(()=>KeySuiteApp.showPage('bfiPriceList'));
      await browserPage.locator('#bfiPriceSearch').fill('BFI 10-3');
      await shot(browserPage,`001-${label}-bfi-pricelist`);
    }
    assert.match(await p.locator('#bfiPriceRows').innerText(),/BFI 10-3T/);
    await dashboard(old.page,before);
    await screenshotResults(old.page,'005-before-quick-stock');
    await dashboard(p,after);
    assert.deepEqual(await p.locator('#ksV39442Results button .ks39442-stock').allTextContents(),['8','0','']);
    assert.equal(await p.locator('.ks39442-columns .ks39442-stock').evaluate(n=>getComputedStyle(n).textAlign),'right');
    await screenshotResults(p,'005-after-quick-stock');
    assert.deepEqual(current.errors,[]);
    console.log('PASS Stock History period, columns, quantities, remarks, direct edit and paired scrollbars; Stock Summary permission UI and navigation; BFI quote phase identity.');
    console.log(JSON.stringify(widths));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
function screenshotResults(page,name){
  return page.locator('#ksV39442Results').screenshot({path:path.join(evidence,name+'.png')});
}
