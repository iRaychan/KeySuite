'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), origin='https://keysuite-fixture.invalid';
const output=process.env.KEYSUITE_TEST_OUTPUT;
const scriptOnly=/<script\b[^>]*>[\s\S]*?<\/script>/gi;

async function selectorTests(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/selector-es/index.html');
  await page.evaluate(()=>{
    $('flow').value='30';$('head').value='30';$('flowUnit').value='m3h';$('headUnit').value='m';run();
  });
  const before=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current())}));
  assert.equal(before.payload.speed_rpm,2900);
  assert(before.report.includes('tech-page'));
  await page.locator('#engineDriven').check();
  const air=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current())}));
  assert.equal(air.payload.driver_type,'engine');
  assert.equal(air.payload.speed_rpm,2900);
  assert.equal(air.payload.engine_id,'engine-bac-75');
  await page.getByLabel('Engine model',{exact:true}).selectOption('engine-bwc-3n25g');
  const water=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current()),head:current().performance.headM}));
  assert.equal(water.payload.speed_rpm,3000);
  assert.notEqual(water.head,before.payload.head_m);
  assert.equal(water.payload.motor_hp,undefined);
  await page.getByLabel('Engine model',{exact:true}).selectOption('engine-bac-40');
  assert(await page.getByText(/Selected Engine 4.7 HP is below/).isVisible());
  await page.locator('#bareShaft').check();
  assert.equal(await page.locator('#engineDriven').isChecked(),false);
  assert.equal(await page.evaluate(()=>currentSelection().keysuite_bare_shaft),true);
  const bare=await page.evaluate(()=>buildReport(current()));
  await page.locator('#bareShaft').uncheck();
  const restored=await page.evaluate(()=>currentSelection());
  assert.equal(restored.speed_rpm,2900);
  assert(!restored.driver_type);
  const low=await page.evaluate(()=>{
    const pump=ES_SELECTOR_DB.pumps.find(row=>row.pole===4);
    const q=pump.flow_lps.find(value=>value>0), perf=ESCore.performance(pump,ESCore.dmax(pump),q,1);
    const result=ESCore.buildMultiResult(pump,'trim',[{label:'D1',totalFlowLps:q,headM:perf.headM*.85,pumps:1}],{});
    if(!result)throw Error('4-pole fixture is outside the duty envelope');
    state={...state,results:[result],selectedIndex:0,duties:result.dutyPoints,rawFlow:q*3.6,rawHead:perf.headM*.85};
    $('engineDriven').checked=true;renderAll();
    return {payload:currentSelection(),report:buildReport(current())};
  });
  assert.equal(low.payload.speed_rpm,1500);
  for(const [name,r,header] of [['air',air,'2900rpm'],['water-3000',water,'3000rpm'],['water-1500',low,'1500rpm']]){
    assert.equal((r.report.match(/<section /g)||[]).length,1);
    assert(r.report.includes('<div>'+header+'</div>'));
    assert(!r.report.includes('<section class="tech-page">'));
    assert.equal((r.report.match(/<div class="chart chart-/g)||[]).length,4);
    if(output)await print(page,r.report,'Engine-Performance-'+name+'.pdf');
  }
  if(output){
    await print(page,before.report,'Motor-Performance-regression.pdf');
    await print(page,bare,'Bare-Shaft-Performance-regression.pdf');
  }
  await page.goto(origin+'/selector-iso/index.html');
  const iso=await page.evaluate(()=>{
    const pump=ISO_SELECTOR_DB.pumps.find(row=>row.pole===2&&row.flow_lps.some(value=>value>0));
    const q=pump.flow_lps.find(value=>value>0), perf=ESCore.performance(pump,ESCore.dmax(pump),q,1);
    const result=ESCore.buildMultiResult(pump,'trim',[{label:'D1',totalFlowLps:q,headM:perf.headM*.85,pumps:1}],{});
    if(!result)throw Error('ISO fixture is outside the duty envelope');
    state={...state,results:[result],selectedIndex:0,duties:result.dutyPoints,rawFlow:q*3.6,rawHead:perf.headM*.85};
    $('engineDriven').checked=true;renderAll();
    return {payload:currentSelection(),report:buildReport(current())};
  });
  assert.equal(iso.payload.driver_type,'engine');
  assert.equal((iso.report.match(/<section /g)||[]).length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS ES and ISO selectors. Real solved duties, 2900/3000/1500 RPM, bare-shaft exclusivity, undersizing, and one-page Engine report HTML.');
}

async function print(page,html,name) {
  const report=await page.context().newPage();
  try{
    await report.goto(origin+'/selector-es/index.html');
    await report.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));
    await report.pdf({path:path.join(output,name),preferCSSPageSize:true,printBackground:true});
  }finally{await report.close();}
}

async function productTests(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.goto(origin+'/index.html');
  await page.evaluate(()=>{
    window.KEYSUITE_ACCESS={email:'owner@fixture.invalid',role:'owner',company_id:'fixture',quotation_prefix:'QA'};
    window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS};
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    window.KEYSUITE_SECURE_DATA={categories:[],users:[]};
  });
  for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','motor.js','coupling.js','baseplate.js','assembly.js','engine-catalogue.js','engine.js','quotation-templates.js'])
    await page.addScriptTag({url:origin+'/'+file});
  await page.evaluate(async()=>{
    const category={id:'category',productRules:{ENGINE:{currencies:['USD','RMB','MYR','STOCK'],margin:.2,useFuelCharge:false},
      BASEPLATE:{currencies:['MYR'],margin:.2,useFuelCharge:false}}};
    const c={id:'fixture-customer',company:'Engine test customer',pricingCategoryId:category.id,contacts:[{name:'Test contact'}]};
    store.set('ks_customers',[c]);
    refreshCustomers();applyQuotationCustomerSelection(c.id,{refreshPrices:false});
    Object.assign(KEYSUITE_SECURE_DATA,{categories:[category],productMultipliers:{ENGINE:{USD:5,RMB:.5,MYR:1}}});
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    window.enginePriceFixture={
      ks_engine_catalogue:[],ks_baseplate_tank_prices:[{tank_size:'S',price:null}],
      ks_engine_prices:[{product_id:'engine-bwc-3n25g',currency:'USD',price:1170,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'RMB',price:9000,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'MYR',price:6150,rarity:'common'}]
    };
    window.assemblyFixture=[];
    window.KeySuiteAuth={getClient:()=>({rpc:async(name,args)=>{
      if(name==='keysuite_list_assemblies_v218')return {data:assemblyFixture};
      if(name==='keysuite_save_assembly_v218'){assemblyFixture=[args.p_assembly];return {data:assemblyFixture};}
      return {data:null};
    },from:table=>({
      select:async()=>({data:window.enginePriceFixture[table]||[]}),
      upsert:async row=>{const rows=enginePriceFixture[table], i=rows.findIndex(existing=>
        row.tank_size?existing.tank_size===row.tank_size:existing.product_id===row.product_id&&existing.currency===row.currency);
        if(i<0)rows.push(row);else rows[i]=row;return {};}})})};
    await KeySuiteEngine.load();
    window.priceCustomer=c;
  });
  assert.equal(await page.evaluate(()=>KeySuiteEngine.findPrice('BAC 40',{customer:priceCustomer})),null);
  assert.deepEqual(await page.evaluate(()=>{
    const options={customer:priceCustomer,category:KEYSUITE_SECURE_DATA.categories[0]};
    const item=KeySuiteEngine.makeItem('BWC 3N25G',{...options,standalone:true});
    const found=KeySuiteEngine.findPrice('BWC 3N25G',options);
    return [item.model,item.description,found.calc.sourceCurrency,found.calc.baseMyr,found.calc.brandMargin];
  }),['BWC 3N25G','B.G.Reich 25HP 3000rpm Water Cooled Engine','MYR',6150,0]);
  await page.evaluate(()=>KeySuiteApp.showPage('enginePriceList'));
  await page.locator('#enginePriceCooling').selectOption('Air Cooled');
  assert.equal(await page.locator('#enginePriceRows tr').count(),6);
  const price=page.locator('#enginePriceRows tr').first().locator('input');
  await price.fill('1,250.00');
  await page.getByRole('button',{name:'Save BAC 40',exact:true}).click();
  await page.evaluate(()=>KeySuiteEngine.load());
  assert.equal(await price.inputValue(),'1,250.00');
  assert.equal(await page.evaluate(()=>KeySuiteEngine.findPrice('BAC 40',{customer:priceCustomer})?.calc.baseMyr),6250);
  await page.evaluate(()=>KeySuiteApp.showPage('baseplatePriceList'));
  await page.getByText('Tank Size Prices',{exact:true}).click();
  for(const size of ['S','M','L','XL','XXL']){
    await page.getByLabel('Tank '+size,{exact:true}).fill('350.00');
    await page.getByRole('button',{name:'Save Tank '+size,exact:true}).click();
  }
  await page.evaluate(()=>KeySuiteEngine.load());
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getTankPrice('BWC 3N25G')),350);
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getTankPrice('BAC 40')),null);
  await page.evaluate(async()=>{
    if(!KeySuiteEngineCatalogue.recommend(2,()=>25)?.model.includes('3N25'))throw Error('25 HP water priority');
    for(const pole of [3,5,6])if(KeySuiteEngineCatalogue.compatible(pole).length)throw Error('Unsupported pole accepted');
    const row=KeySuiteEngineCatalogue.find('BWC 3N30G');
    const geom=KeySuiteEngineCatalogue.baseplate(row,{A:80,F:280,M1:240,N1:240,h1:132,h2:160,shaft:32,kg:40});
    if(geom.frame!==100||geom.lengthMm!==1316||geom.L3!==1356||geom.W1!==700||
      geom.shaftHeightDifferenceMm!==0||geom.weightKg!==null)throw Error(JSON.stringify(geom));
    const base={family:'ES',...geom}, priceOpts={customer:priceCustomer,category:KEYSUITE_SECURE_DATA.categories[0]};
    const regular=KeySuitePricing.findBaseplatePrice(base,priceOpts);
    const withTank=KeySuitePricing.findBaseplatePrice({...base,engineProductId:row.id},priceOpts);
    if(!(regular&&withTank)||withTank.calc.baseMyr-regular.calc.baseMyr!==350)throw Error('Tank charge was not added exactly once.');
    if(KeySuitePricing.findBaseplatePrice({...base,engineProductId:'engine-bac-40'},priceOpts))throw Error('Missing tank mapping accepted.');
    window.confirm=()=>true;
    const engine=KeySuiteEngine.makeItem('BWC 3N25G',{customer:priceCustomer});
    if(!await KeySuiteAssembly.addItem(engine,{type:'pumpset',section:'motor'}))throw Error('Add Engine failed');
    const copy=()=>KeySuiteAssembly.getCurrentDraft().items.filter(row=>row.section==='motor');
    if(copy().length!==1||copy()[0].engineData?.id!==engine.engineData.id)throw Error('Engine did not occupy the Motor position');
    const motor={model:'3BM7.5-2',description:'c/w\t7.5HP 2Pole IE3 Motor',motorData:{hp:7.5,pole:2,efficiencyClass:'IE3'},
      section:'motor',qty:1,unitPrice:100,pricingSource:{product_family:'MOTOR'}};
    window.confirm=()=>false;
    if(await KeySuiteAssembly.addItem(motor,{type:'pumpset',section:'motor'})||!copy()[0].engineData)throw Error('Cancel did not preserve Engine');
    window.confirm=()=>true;
    await KeySuiteAssembly.addItem(motor,{type:'pumpset',section:'motor'});
    if(copy().length!==1||!copy()[0].motorData||copy()[0].engineData)throw Error('Motor did not replace Engine');
    await KeySuiteAssembly.addItem(engine,{type:'pumpset',section:'motor'});
    if(copy().length!==1||copy()[0].motorData||!copy()[0].engineData)throw Error('Engine did not replace Motor');
    await KeySuiteAssembly.addItem(KeySuiteEngine.makeItem('BAC 40',{customer:priceCustomer}),{type:'pumpset',section:'motor'});
    if(copy().length!==1||copy()[0].engineData.model!=='BAC 40')throw Error('Engine did not replace prior Engine');
  });
  await page.waitForFunction(()=>assemblyFixture.some(draft=>draft.items.some(item=>item.engineData?.model==='BAC 40')));
  await page.evaluate(async()=>{
    const engine=KeySuiteEngine.makeItem('BWC 3N25G',{customer:priceCustomer,standalone:true});
    setQuoteItems([]);
    KeySuiteApp.addExternalQuoteItem(engine);
    KeySuiteApp.addExternalQuoteItem(KeySuiteEngine.makeItem('BAC 40',{customer:priceCustomer,standalone:true}));
    setQuoteItems(JSON.parse(JSON.stringify(getQuoteItems())));
    const logo=document.createElement('canvas');logo.width=220;logo.height=64;
    const g=logo.getContext('2d');g.font='bold 28px Arial';g.fillText('TESK TEST',10,43);
    localStorage.setItem('ks_v218_quotation_templates_fixture',JSON.stringify([{
      id:'tesk-test',company_id:'fixture',template_name:'TESK Engine fixture',template_scope:'company',
      status:'active',settings:{companyName:'TESK Pump (test fixture)',priceColumns:'amount-only',logoData:logo.toDataURL()}
    }]));
    await KeySuiteTemplates.init(KEYSUITE_ACCESS);
    setQuoteNoValue('QA-2612-0001');
    $('qPrintedCompany').value='Engine test customer';
    buildPrintQuotation();
  });
  const doc=await page.locator('#printQuotationDocument').textContent();
  assert(doc.includes('B.G.Reich 25HP 3000rpm Water Cooled Engine'));
  assert(doc.includes('B.G.Reich 4.7HP 2900rpm Air Cooled Engine'));
  assert.equal(await page.locator('#printQuotationDocument .print-cover').count(),1);
  if(output){
    await page.emulateMedia({media:'print'});
    await page.evaluate(()=>document.body.classList.add('print-complete'));
    await page.pdf({path:path.join(output,'Engine-Quotation-Keylargo.pdf'),preferCSSPageSize:true,printBackground:true});
    await page.evaluate(()=>{KeySuiteTemplates.selectForCustomer('tesk-test',{applyDefaults:true});buildPrintQuotation();});
    assert((await page.locator('#printQuotationDocument').textContent()).includes('TESK Pump (test fixture)'));
    await page.pdf({path:path.join(output,'Engine-Quotation-TESK.pdf'),preferCSSPageSize:true,printBackground:true});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS standalone Engine descriptions, currency comparison, price save/reload, all tank writes, one Motor-position driver with confirm/cancel, draft persistence, and Keylargo/TESK quotation layouts in local fixture.');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try {
    const context=await browser.newContext({serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const uri=new URL(route.request().url()), file=path.resolve(root,'.'+uri.pathname);
      if(uri.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      if(/^\/selector-(es|iso)\/index\.html$/.test(uri.pathname)){
        const body=fs.readFileSync(file,'utf8').replace(' window.KeySuiteInstallEngineSelector?.({',`
 Object.assign(window,{$,run,renderAll});
 for(const [name,get] of Object.entries({current:()=>current,currentSelection:()=>currentSelection,buildReport:()=>buildReport}))
   Object.defineProperty(window,name,{get,configurable:true});
 Object.defineProperty(window,'state',{get:()=>state,set:value=>{state=value;},configurable:true});
 window.KeySuiteInstallEngineSelector?.({`);
        return route.fulfill({contentType:'text/html',body});
      }
      return uri.pathname==='/index.html'?route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(scriptOnly,'')}):route.fulfill({path:file});
    });
    await selectorTests(await context.newPage());
    await productTests(await context.newPage());
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
