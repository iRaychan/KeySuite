'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {execFileSync}=require('node:child_process');
const browserLabel=process.env.KEYSUITE_BROWSER_LABEL||'Chromium';
const candidate=path.resolve(__dirname,'..');
const baseline=process.env.KEYSUITE_BASELINE;
const origin='https://keysuite-fixture.invalid';
const selectedCustomer={id:'c1',company:'Fixture Customer',pricingCategoryId:'test'};
const modelFixtures=[
  {id:'es20',model:'ES 65-20',variants:[{material:'SS316',priceUsd:914.55,priceRmb:7000,priceMyr:6000,rarity:'many'},{material:'SS304',priceUsd:735.81}]},
  {id:'es20g',model:'ES 65-20G',variants:[{material:'SS316',priceUsd:1006}]}
];
const stockFixtures=[
  {key:'ES:ES 40-20',family:'ES',model:'ES 40-20',configurations:[
    {id:'es4020-a',variant:'CI / SS / SS / MS',dimensions:{housing:{label:'Normal Group',values:['Round Housing']}},
      total:9,reserve:0,incomplete:1,on_hand:8},
    {id:'es4020-b',variant:'CI / SS / SS / MS',dimensions:{housing:{label:'Normal Group',values:['Square Housing']}},
      total:5,reserve:0,incomplete:0,on_hand:5}]},
  {key:'ES:es20',family:'ES',model:'ES 65-20',configurations:[
    {id:'st316',variant:'SS316',dimensions:{},total:17,reserve:3,incomplete:2,on_hand:12},
    {id:'st304',variant:'SS304',dimensions:{},total:0,reserve:0,incomplete:0,on_hand:0}]},
  {key:'ES:es20g',family:'ES',model:'ES 65-20G',configurations:[
    {id:'stg',variant:'SS316',dimensions:{},total:5,reserve:0,incomplete:0,on_hand:5}]},
  {key:'ISO:iso-65-50-160',family:'ISO',model:'65-50-160',configurations:[
    {id:'iso-a',variant:'CI / SS / SS / MS',dimensions:{},total:8,reserve:2,incomplete:1,on_hand:5}]},
  {key:'ISO:iso-100-80-160',family:'ISO',model:'ISO 100-80-160',configurations:[
    {id:'iso-b',variant:'CI / SS / SS / MS',dimensions:{},total:0,reserve:0,incomplete:0,on_hand:0}]},
  {key:'ISO:iso-50-32-200',family:'ISO',model:'ISO 50-32-200',configurations:[
    {id:'iso-zero',variant:'CI / SS / SS / MS',dimensions:{},total:0,reserve:0,incomplete:0,on_hand:0}]},
  {key:'ISO:iso-80-50-315',family:'ISO',model:'ISO 80-50-315',configurations:[
    {id:'iso-c',variant:'SS304',dimensions:{},total:10,reserve:0,incomplete:0,on_hand:10}]}
];
const common=['release-version.js','velocity-envelope.js','commercial-duty-v50116.js','customer-selection.js','quotation-description.js',
  'commercial-identity.js','es-configuration-order.js','product-family-registry-v50047.js','app.js','pricing.js','configuration-price-grid.js','pricelist.js','bfi-v42302.js','product.js'];

async function fixture(browser,root,{failure=false,phase=true}={}){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}});
  const markup=fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname);
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/fixture')return route.fulfill({body:markup,contentType:'text/html'});
    if(failure&&url.pathname==='/selector-es/index.html')return route.fulfill({body:'<script>addEventListener("message",()=>{throw Error("fixture selector failure")})</script>',contentType:'text/html'});
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
    return route.fulfill({path:file});
  });
  const page=await context.newPage();
  page.on('dialog',dialog=>dialog.dismiss());
  page.on('pageerror',e=>console.log('Fixture page error:',e.message));
  await page.goto(origin+'/fixture');
  await page.evaluate(({models,stock,customer})=>{
    window.KEYSUITE_ACCESS={role:'owner',company_id:'fixture'};
    window.KEYSUITE_PROFILE={email:'owner@keysuite-fixture.invalid',company_id:'fixture',quotation_prefix:'TEST'};
    window.KeySuitePermissions={level:()=> 'full',can:()=>true,canViewQuotation:()=>true};
    window.KeySuiteAuthority={state:{loaded:true,access:{role:'owner'}},can:()=>true,isBrandSeriesAllowed:()=>true,scopeKeys:()=>['house|ISO','house|ES']};
    window.KeySuiteV391={state:{coreReady:true,brands:[{id:'house',brand_name:'B.G.Reich',brand_key:'b.g.reich',brand_type:'master'}],mappings:[]},displayModelAlias:m=>m};
    window.compareBrandPriority=()=>0;
    window.KeySuiteHydraulicRegistry={forBrand:()=>[{group:'ISO',family:'ISO',label:'ISO'},{group:'ES',family:'ES',label:'ES'}]};
    window.KeySuiteV40001CustomerBrandSettings={selectionPriceScope:entries=>entries,checkPriceAccess:async()=>true,loadPreference:async()=>({})};
    window.KeySuiteComponents={pumpOptions:o=>o,apply:calc=>calc};
    window.stockCalls=[];
    window.KeySuiteAuth={getClient:()=>({auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},
      rpc:async(name,args)=>{
        window.stockCalls.push([name,args]);
        if(name==='keysuite_quick_stock_v50210')return {data:stock.filter(row=>!args.p_families||args.p_families.includes(row.family))};
        if(name==='keysuite_stock_reporting_v50205')return {data:stock.map(row=>({
          ...row,variants:Object.fromEntries(row.configurations.filter(config=>config.total>0).map(config=>[config.variant,config.on_hand]))
        }))};
        return {data:[]};
      }})};
    window.KeySuiteStockCost={lookup:()=>null,notice:()=>{}};
    window.KEYSUITE_SECURE_DATA={esProducts:models,products:[{model:'CHC 20-50'}],chcG1Products:[{model:'CHC 20-50'}],
      categories:[{id:'test',productRules:{ES:{currencies:['USD'],margin:.38,transport:0}}}],
      productMultipliers:{ES:{USD:5.5,RMB:.65,MYR:1}}};
    localStorage.setItem('keysuite-v39442-quick-pref-fixture',JSON.stringify({keys:['house|ISO','house|ES']}));
    const phasePrices=amount=>Object.fromEntries(['USD','RMB','MYR'].map(currency=>[currency,{'1Ph':amount,'3Ph':amount+50}]));
    const rarity=Object.fromEntries(['USD','RMB','MYR'].map(currency=>[currency,{'1Ph':'many','3Ph':'rare'}]));
    window.KEYSUITE_SECURE_DATA.bfiProducts=[{id:'bfi-one',model:'BFI 1-2',series:'BFI 1',phases:['1Ph','3Ph'],
      pricesByCurrency:phasePrices(100),bfinPricesByCurrency:phasePrices(200),rarityByCurrency:rarity,bfinRarityByCurrency:rarity}];
    window.fixtureCustomer=customer;
  },{models:modelFixtures,stock:stockFixtures,customer:selectedCustomer});
  const scripts=phase?['phase01-delivery.js','phase01-stock.js',...common]:common;
  for(const script of scripts)await page.addScriptTag({content:fs.readFileSync(path.join(root,script),'utf8')});
  await page.evaluate(()=>{
    document.dispatchEvent(new Event('DOMContentLoaded'));
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('appView').classList.remove('hidden');
    KeySuiteApp.getPricingCustomer=()=>window.fixtureCustomer;
    KeySuiteApp.getSelectedCustomer=()=>window.fixtureCustomer;
    KeySuiteApp.ensureQuotationPricingContext=()=>true;
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuitePriceList.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteBFI.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    showPage('dashboard');
  });
  return {page,context};
}

async function selector(page,root){
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'v388-dashboard-keycore.js'),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'v40201-quick-selection.js'),'utf8')});
  await page.waitForFunction(()=>document.querySelector('[data-pref-key="house|ISO"]')?.checked);
  const result=[];
  for(const [flow,head,headUnit,returnFrom] of [[2.8,20,'m'],[2.8,20,'m','quotation'],[37,554,'kpa','selectorIso'],[37,554,'kpa']]){
    if(returnFrom)await page.evaluate(returnFrom=>{showPage(returnFrom); showPage('dashboard')},returnFrom);
    await page.evaluate(({flow,head,headUnit})=>{
      document.getElementById('ksDashFlow').value=flow;
      document.getElementById('ksDashHead').value=head;
      document.getElementById('ksDashFlowUnit').value='lps';
      document.getElementById('ksDashHeadUnit').value=headUnit;
      KeySuiteV40201Dashboard.runSelected();
    },{flow,head,headUnit});
    await page.waitForFunction(()=>!/^Checking|^Loading/.test(document.getElementById('ksDutyStatus').textContent),{},{timeout:24000});
    result.push(await page.evaluate(()=>({status:document.getElementById('ksDutyStatus').textContent,
      models:[...document.querySelectorAll('.ks39442-rec .ks39442-model-name b')].map(el=>el.textContent)})));
  }
  assert.deepEqual(result[0],result[1]);
  assert.deepEqual(result[2],result[3]);
  return result;
}

async function isoStockDuty(page){
  await page.evaluate(()=>{
    document.getElementById('ksDashFlow').value=30;
    document.getElementById('ksDashFlowUnit').value='m3h';
    document.getElementById('ksDashHead').value=30;
    document.getElementById('ksDashHeadUnit').value='m';
    KeySuiteV40201Dashboard.runSelected();
  });
  await page.waitForFunction(()=>/results? available/.test(document.getElementById('ksDutyStatus').textContent));
  return page.locator('#ksV39442Results button.ks39442-model').evaluateAll(rows=>
    Object.fromEntries(rows.map(row=>[row.querySelector('b').textContent,row.querySelector('.ks39442-stock').textContent])));
}

async function run(type){
  const browser=await type.launch(type===chromium?{executablePath:process.env.KEYSUITE_CHROMIUM||'/usr/bin/chromium'}:{executablePath:process.env.KEYSUITE_WEBKIT});
  try{
    if(baseline&&type===chromium){
      const run=await fixture(browser,baseline);
      console.log('Baseline',await timings(run.page));
      if(process.env.KEYSUITE_UI_EVIDENCE){
        await run.page.evaluate(()=>showPage('dashboard'));
        await selector(run.page,baseline);
        const quantities=await isoStockDuty(run.page);
        assert.equal(quantities['ISO 65-50-160'],'');
        assert.equal(quantities['ISO 80-50-315'],'10');
        await run.page.locator('#ksV39442Results').screenshot({path:path.join(process.env.KEYSUITE_UI_EVIDENCE,'dashboard-stock-before.png')});
        console.log('Baseline dashboard stock',JSON.stringify(quantities));
      }
      await run.context.close();
    }
    const {page,context}=await fixture(browser,candidate);
    console.log(type===chromium?browserLabel:type.name(),'candidate',await timings(page));
    await verifyBfi(page);
    const sources=await page.evaluate(()=>{
      const api=KeySuitePricing, dataset=KEYSUITE_SECURE_DATA,category=dataset.categories[0],product=dataset.esProducts[0];
      const result={};
      for(const currency of ['USD','RMB','MYR','STOCK']){
        category.productRules.ES.currencies=[currency];
        window.KeySuiteStockCost.lookup=()=>({cost:4200,available:12});
        const found=api.findEsPrice(product.id,'SS316 / MS',{customer:fixtureCustomer});
        result[currency]=[found?.calc?.sourceCurrency,found?.calc?.baseMyr,found?.material];
      }
      category.productRules.ES.currencies=['USD'];
      result.variant=api.findEsPrice('ES 65-20G','SS316',{customer:fixtureCustomer})?.calc?.sourcePrice;
      for(const route of ['assembly','quotation']){
        result[route]=api.findEsPrice('ES 65-20','SS316',{customer:fixtureCustomer,pricingMode:route})?.calc?.baseMyr;
      }
      category.productRules.ES.currencies=[];
      result.disabled=api.findEsPrice(product.id,'SS316',{customer:fixtureCustomer});
      category.productRules.ES.currencies=['USD'];
      return result;
    });
    assert.equal(sources.disabled,null);
    assert.deepEqual(sources.USD,['USD',914.55*5.5,'SS316']);
    assert.deepEqual(sources.RMB,['RMB',4550,'SS316']);
    assert.deepEqual(sources.MYR,['MYR',6000,'SS316']);
    assert.deepEqual(sources.STOCK,['STOCK',4200,'SS316']);
    assert.equal(sources.variant,1006);
    assert.equal(sources.assembly,sources.quotation);
    console.log(type.name(),'costing',JSON.stringify(sources));

    await page.evaluate(()=>showPage('productEs'));
    await page.locator('#esProductSeriesList [data-es-product-series="ES 65"]').click();
    await page.locator('#esProductMaterial').selectOption('SS316');
    const es=page.locator('[data-es-product-row="es20"] .phase-stock-badge');
    await es.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-es-product-row="es20"] .phase-stock-badge')?.textContent==='12');
    await page.locator('#esProductMaterial').selectOption('SS304');
    await page.waitForFunction(()=>document.querySelector('[data-es-product-row="es20"] .phase-stock-badge')?.textContent==='0');
    await page.locator('#esProductSearch').fill('65-20');
    await page.locator('#productEs .phase-quick-stock-button').click();
    await page.locator('#quickStockSearch').fill('ES 65-20 SS316');
    await page.locator('#quickStockRows tr').first().waitFor();
    assert.deepEqual((await page.locator('#quickStockRows tr').first().locator('td').allTextContents()).slice(-4),['17','3','2','12']);
    await page.locator('#quickStockClose').click();
    assert.equal(await page.locator('#esProductSearch').inputValue(),'65-20');
    await page.locator('#esProductMaterial').selectOption('SS316');
    await page.locator('[data-es-product-row="es20"] [data-es-quote]').click();
    await page.locator('#quotation.active').waitFor();
    assert.equal(await page.evaluate(()=>getQuoteItems().at(-1).pricingSource.material),'SS316');
    assert.equal(await page.evaluate(()=>getQuoteItems().at(-1).pricingSource.base_myr),914.55*5.5);

    await page.evaluate(()=>{
      newQuote();
      showPage('quotation');
      document.getElementById('quoteItems').replaceChildren();
      const item=quoteItemRow({model:'ES 65-20',description:'End Suction Pump',qty:15,unit:'set',unitPrice:100,pricingSource:{product_family:'ES',product_id:'es20',material:'SS316'}});
      item.querySelector('.collapse-item').click();
    });
    const delivery=page.locator('[data-delivery-field="option"]');
    await page.waitForFunction(()=>document.querySelector('[data-delivery-field="option"]')?.value==='partial');
    assert.equal(await page.locator('[data-delivery-field="balanceQuantity"]').inputValue(),'3');
    await page.locator('[data-delivery-field="balance"]').selectOption('tentative');
    await page.locator('[data-delivery-field="fabrication"]').check();
    await page.locator('[data-delivery-field="duration"]').fill('1');
    await page.locator('[data-delivery-field="duration"]').blur();
    assert.match(await page.locator('.phase-description-delivery').textContent(),/Delivery: Ex-stock 12 sets subject to prior sales, balance tentatively in .*\nFabrication: Additional 1 week\./);
    const controls=await page.evaluate(()=>{const row=document.querySelector('.phase-partial').getBoundingClientRect(),year=document.querySelector('[data-delivery-field="balanceYear"]').getBoundingClientRect();return year.right<=row.right;});
    assert.ok(controls);
    await delivery.selectOption('stock');
    await page.locator('[data-delivery-field="show"]').uncheck();
    const persisted=await page.evaluate(()=>getQuoteItemData(document.querySelector('.quote-item')));
    assert.equal(persisted.deliverySettings.show,false);
    assert.equal(persisted.deliverySettings.manual,true);
    assert.equal(persisted.deliverySettings.option,'stock');
    assert.equal(persisted.description,'End Suction Pump');
    const held=await page.evaluate(item=>{
      document.getElementById('quoteItems').replaceChildren();
      const row=quoteItemRow(item,{restored:true});
      KeySuiteItemDelivery.setStock(row,0);
      const data=getQuoteItemData(row);
      copyQuoteItemToClipboard(data);
      const pasted=pasteQuoteItem();
      const clone=quoteItemRow({...data},{restored:true});
      return [data.deliverySettings,quotePrintDescription(data),pasted,getQuoteItems().at(-2)?.deliverySettings,getQuoteItemData(clone).deliverySettings];
    },persisted);
    assert.deepEqual(held[0],persisted.deliverySettings);
    assert.equal(held[2],true);
    assert.deepEqual(held[3],persisted.deliverySettings);
    assert.deepEqual(held[4],persisted.deliverySettings);
    assert.doesNotMatch(held[1],/Delivery:/);
    assert.match(held[1],/Fabrication: Additional 1 week/);
    assert.match(await page.locator('#delivery').inputValue(),/prior sales\.\nWhere specified/);
    if(type===chromium&&process.env.KEYSUITE_EVIDENCE)await verifyPdf(page,context,persisted);
    const references=await page.evaluate(()=>{
      const pump={model:'ES 65-20',pricingSource:{product_family:'ES',product_id:'es20',material:'SS316'}};
      const motor={model:'Fixture Motor',pricingSource:{product_family:'MOTOR',product_id:'motor'}};
      const assembly=(family,items)=>({pricingSource:{product_family:family,assembly_items:items}});
      const stock=KeySuitePhaseStock;
      return [stock.quotationReference(assembly('ASSEMBLY',[pump,motor]))?.family,
        stock.quotationReference(motor)?.family,stock.quotationReference(assembly('SYSTEM',[pump,{...pump,pricingSource:{...pump.pricingSource,product_id:'es20g'}}]))];
    });
    assert.deepEqual(references,['ES','MOTOR',null]);
    console.log(type.name(),'stock and quotation checks passed');

    await page.evaluate(()=>showPage('dashboard'));
    const duties=await selector(page,candidate);
    console.log(type.name(),'duties',JSON.stringify(duties));
    assert.ok(duties.every(row=>!row.status.includes('Incomplete')));
    assert.ok(duties[2].models.length);
    await page.evaluate(()=>{
      const select=document.getElementById('startCustomer');
      if(select instanceof HTMLSelectElement)select.append(new Option('Alternate fixture customer','alternate'));
      select.value='alternate';
      window.dispatchEvent(new CustomEvent('KEYSUITE_DASHBOARD_CUSTOMER_CHANGED',{detail:{customerId:'alternate'}}));
      KeySuiteV40201Dashboard.runSelected();
    });
    await page.waitForFunction(()=>/results? available/.test(document.getElementById('ksDutyStatus').textContent));
    assert.deepEqual(await page.locator('.ks39442-rec .ks39442-model-name b').allTextContents(),duties[2].models);
    if(process.env.KEYSUITE_CHECK_50211_STOCK==='1'){
      const dashboard=await isoStockDuty(page);
      assert.equal(dashboard['ISO 65-50-160'],'5');
      assert.equal(dashboard['ISO 50-32-200'],'0');
      if(process.env.KEYSUITE_EXPECT_50212_CURVE_WINDOW==='1')assert.ok(!('ISO 100-80-160' in dashboard));
      assert.equal(dashboard['ISO 80-50-315'],'—');
      if(process.env.KEYSUITE_EXPECT_50212_CURVE_WINDOW==='1'){
        await page.evaluate(()=>{
          document.getElementById('ksDashFlow').value=10;
          document.getElementById('ksDashHead').value=15;
          KeySuiteV40201Dashboard.runSelected();
        });
        const row=page.locator('#ksV39442Results button.ks39442-model').filter({hasText:'ES 40-20'}).first();
        await row.locator('.ks39442-stock').filter({hasText:'13'}).waitFor();
      }
      if(type===chromium&&process.env.KEYSUITE_UI_EVIDENCE)
        await page.locator('#ksV39442Results').screenshot({path:path.join(process.env.KEYSUITE_UI_EVIDENCE,'dashboard-stock-after.png')});
      console.log(type.name(),'Dashboard ISO exact, zero and mismatched configuration',JSON.stringify(dashboard));
    }
    await context.close();

    if(type===chromium){
      const failed=await fixture(browser,candidate,{failure:true});
      const results=await selector(failed.page,candidate);
      console.log('Partial failure',JSON.stringify(results[2]));
      assert.match(results[2].status,/Incomplete results.*ES/);
      assert.ok(results[2].models.length);
      await failed.context.close();
    }
  }finally{await browser.close()}
}

async function verifyBfi(page){
  await page.evaluate(()=>{showPage('bfiPriceList');document.querySelector('#bfiPriceList details').open=true});
  const row=page.locator('#bfiPriceRows tr').first();
  for(const [material,amount] of [['SS304',100],['SS316',200]]){
    await page.locator('#bfiPriceMaterial').selectOption(material);
    for(const currency of ['USD','RMB','MYR']){
      await page.locator('#bfiPriceCurrency').selectOption(currency);
      assert.equal(await row.locator('td').count(),6);
      assert.equal(await row.locator('[data-bfi-price="1Ph"]').inputValue(),String(amount));
      assert.equal(await row.locator('[data-bfi-price="3Ph"]').inputValue(),String(amount+50));
      assert.equal(await row.locator('[data-bfi-rarity="3Ph"]').inputValue(),'rare');
    }
  }
  console.log(browserLabel,'BFI single row, two phases, two materials and three currencies verified');
}
async function verifyPdf(page,context,item){
  const content=await page.evaluate(item=>{
    document.getElementById('quoteItems').replaceChildren();
    quoteItemRow({...item,deliverySettings:{...item.deliverySettings,show:true,option:'stock'}},{restored:true});
    buildPrintQuotation();
    const root=document.getElementById('printQuotationDocument');
    return {css:quotationPrintCss(),markup:root.outerHTML,delivery:document.getElementById('pDelivery').textContent,
      anyStock:!!root.querySelector('.phase-stock-badge')};
  },item);
  assert.equal(content.anyStock,false);
  assert.equal(content.delivery,'Ex-stock subject to prior sales.\nWhere specified, delivery shall be as stated in the respective item descriptions.');
  const pdf=await context.newPage();
  const out=path.join(process.env.KEYSUITE_EVIDENCE,browserLabel+'-quotation.pdf');
  await pdf.goto(origin+'/fixture');
  await pdf.setContent('<style>'+content.css+'#printQuotationDocument,.print-page{display:block!important}</style>'+content.markup);
  await pdf.pdf({path:out,format:'A4',printBackground:true});
  await pdf.close();
  const extracted=execFileSync('pdftotext',['-layout',out,'-'],{encoding:'utf8'});
  assert.match(extracted,/Ex-stock subject to prior sales\.\s*Where specified, delivery shall be as stated in the respective item descriptions\./);
  assert.match(extracted,/Fabrication: Additional 1 week\./);
  assert.doesNotMatch(extracted,/On Hand|Quick Stock Check/);
  console.log(browserLabel,'PDF cover line break, item fabrication and stock omission verified');
}

async function timings(page){
  return page.evaluate(()=>{
    const timings={};
    const time=(label,operation)=>{
      timings[label]=Array.from({length:5},()=>{const start=performance.now();operation();return +(performance.now()-start).toFixed(2)});
    };
    time('Product open/reopen (ms)',()=>{showPage('productChc');document.querySelector('#productChc').getBoundingClientRect();showPage('dashboard')});
    time('Product ES switch (ms)',()=>{showPage('productChc');showPage('productEs');document.querySelector('#productEs').getBoundingClientRect()});
    time('Pricelist open (ms)',()=>{showPage('priceListDashboard');document.querySelector('#priceListDashboard').getBoundingClientRect();showPage('dashboard')});
    time('Pricelist ES switch (ms)',()=>{showPage('chcPriceList');showPage('esPriceList');document.querySelector('#esPriceList').getBoundingClientRect()});
    return timings;
  });
}

(async()=>{
  await run(chromium);
  if(process.env.KEYSUITE_TEST_WEBKIT==='1')await run(webkit);
})().catch(error=>{console.error(error);process.exitCode=1});
