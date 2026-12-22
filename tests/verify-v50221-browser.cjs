'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require(process.env.BHI_PLAYWRIGHT||'playwright');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

(async()=>{
  const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('https://keysuite.invalid/',route=>route.fulfill({contentType:'text/html',body:read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')}));
    await page.goto('https://keysuite.invalid/');
    await page.evaluate(()=>{
      const customer={id:'buyer',pricingCategoryId:'category'};
      window.KEYSUITE_SECURE_DATA={categories:[{id:'category',productRules:{'BFI-A':{
        currencies:['USD','RMB','MYR','STOCK'],margin:0,normal:0,rare:0,trimming:0,transport:0,
        useCommission:false,useSetDiscount:false,useFinalDiscount:false,useFuelCharge:false}}}]};
      window.KEYSUITE_ACCESS={role:'owner'};
      window.KeySuiteV391={state:{brands:[{id:'master',brand_name:'B.G.Reich'}]},customerBrandMargin:()=>0};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteApp={getPricingCustomer:()=>customer,ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>window.allow!==false};
      window.KeySuiteManualPrice={quote:async item=>{window.testQuote=item;}};
      window.KeySuiteAssembly={addItem:async item=>{window.testAssembly=item;}};
      window.testRecords={ks_bfia_models:[
        [.34,.50,.75,.75,1].map((hp,i)=>['bfia-2-'+(i+2)+'a','BFI 2-'+(i+2)+'A',hp])
      ].flat().map(([id,model,hp])=>({id,model,hp,inlet:'G1',outlet:'G1'})),ks_bfia_prices:[],ks_bfia_rates:[]};
      window.KeySuiteAuth={getClient:()=>({rpc:async()=>({data:[
        {family:'BFI-A',key:'BFI-A:bfia-2-3a',model:'BFI 2-3A',configurations:[{id:'configured',variant:'BFI-A:1Ph',on_hand:2}]},
        {family:'BFI-A',key:'BFI-A:bfia-2-4a',model:'BFI 2-4A',configurations:[{id:'zero',variant:'BFI-A:1Ph',on_hand:0}]},
        {family:'BFI',key:'BFI:ordinary',model:'BFI 2-3',configurations:[{id:'ordinary',variant:'BFI:1Ph',on_hand:19}]},
        {family:'GWS',key:'GWS:pwb',model:'PWB 8LX · PWB · 10 Bar',configurations:[{id:'tank',variant:'SKU',on_hand:7}]}
      ]}),from:relation=>({
        select:async()=>({data:structuredClone(testRecords[relation])}),
        upsert:async record=>{testRecords[relation].push(record);return {error:null};}
      })})};
      document.getElementById('appView').hidden=false;
      document.getElementById('appView').classList.remove('hidden');
      document.getElementById('authScreen')?.classList.add('hidden');
      document.querySelectorAll('.page.active').forEach(node=>node.classList.remove('active'));
      document.getElementById('productBfia').classList.add('active');
    });
    for(const file of ['product-family-registry-v50047.js','pricing.js','pricelist.js','bfia-v50221.js','stock-phase-display.js','phase01-stock.js']){
      await page.addScriptTag({content:read(file)});
    }
    await page.evaluate(async()=>{await KeySuiteBFIA.pageShown('productBfia');});

    const product=page.locator('#productBfia');
    assert.equal(await product.locator('.product-model-row').count(),5);
    assert.equal(await product.getByRole('button',{name:'Curve',exact:true}).count(),5);
    assert.equal(await product.locator('button[disabled]').count(),5);
    const badge=model=>product.locator(`[data-stock-model="${model}"] .phase-stock-badge`);
    await page.waitForFunction(()=>document.querySelector('[data-stock-model="BFI 2-3A"] .phase-stock-badge')?.textContent==='2');
    assert.equal(await badge('BFI 2-4A').textContent(),'0');
    assert.equal(await badge('BFI 2-5A').textContent(),'—');
    await product.locator('#bfiaModelSearch').fill('2-3A');
    assert.equal(await product.locator('.product-model-row').count(),1);
    await page.evaluate(()=>{
      document.getElementById('productBfia').classList.remove('active');
      document.getElementById('bfiaPriceList').classList.add('active');
    });
    await page.evaluate(async()=>await KeySuiteBFIA.pageShown('bfiaPriceList'));
    const prices=page.locator('#bfiaPriceRows');
    assert.equal(await prices.locator('[name=price]').count(),5);
    const priceRow=prices.locator('[data-bfia-model="bfia-2-3a"]');
    assert.equal(await priceRow.locator('[name=price]').inputValue(),'');
    assert.equal(await priceRow.locator('[name=rarity]').inputValue(),'many');
    await priceRow.locator('[name=price]').fill('250');
    await priceRow.locator('[name=rarity]').selectOption('fixed');
    await priceRow.getByRole('button',{name:'Save'}).click();
    await page.waitForFunction(()=>testRecords.ks_bfia_prices.length===1);
    await page.evaluate(async()=>{
      await KeySuiteBFIA.saveRate('USD',5.5);
      await KeySuiteBFIA.saveRate('RMB',0.68);
      window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_CLEARED'));
      window.KEYSUITE_SECURE_DATA={...window.KEYSUITE_SECURE_DATA};
      await KeySuiteBFIA.pageShown('bfiaPriceList');
    });
    assert.equal(await priceRow.locator('[name=price]').inputValue(),'250');
    assert.deepEqual(await page.evaluate(()=>KeySuiteBFIA.rates()),{MYR:1,USD:5.5,RMB:.68});
    await page.evaluate(async()=>{
      document.getElementById('bfiaPriceList').classList.remove('active');
      document.getElementById('productBfia').classList.add('active');
      await KeySuiteBFIA.pageShown('productBfia');
    });
    const model=product.locator('[data-stock-model="BFI 2-3A"]');
    await model.getByRole('button',{name:'Quote',exact:true}).click();
    await page.waitForFunction(()=>window.testQuote);
    assert.match(await page.evaluate(()=>testQuote.description),/0\.5HP 2Pole Motor \(240V \/ 1Ph \/ 50Hz\)[\s\S]*G1 x G1[\s\S]*Stainless Steel 304 \/ Mechanical Seal[\s\S]*Built-in pressure switch/);
    assert.equal(await page.evaluate(()=>testQuote.unitPrice),250);
    await model.getByRole('button',{name:'Assembly',exact:true}).click();
    await page.waitForFunction(()=>window.testAssembly);
    assert.equal(await page.evaluate(()=>testAssembly.assemblyLevel),'COMPLETE_PUMPSET');
    assert.equal(await page.evaluate(()=>testAssembly.motorData),undefined);
    await page.evaluate(()=>{window.allow=false;window.testQuote=null;});
    await model.getByRole('button',{name:'Quote',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('bfiaProductStatus').textContent.includes('unavailable for this customer'));
    assert.equal(await page.evaluate(()=>window.testQuote),null);
    await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
    await product.getByRole('button',{name:'Quick Stock Check'}).click();
    const quick=page.locator('#quickStockSearch');
    await page.locator('#quickStockRows tr').first().waitFor();
    await quick.fill('BFI 2-3A');
    assert.deepEqual(await page.locator('#quickStockRows tr td').allTextContents(),
      ['BFI 2-3A','BFI-A:1Ph','—','—','—','2']);
    await quick.fill('8LX');
    assert.deepEqual(await page.locator('#quickStockRows tr td').allTextContents(),
      ['PWB 8LX · PWB · 10 Bar','SKU','—','—','—','7']);
    await page.locator('#quickStockClose').click();
    assert.deepEqual(errors,[]);
    const stock=await browser.newPage();
    await stock.route('https://stock-fixture.invalid/',route=>route.fulfill({
      body:'<main id="stockContent"></main>',contentType:'text/html'
    }));
    await stock.goto('https://stock-fixture.invalid/');
    await stock.evaluate(()=>{
      const models=[
        {key:'GWS:pwb',model:'PWB 8LX · PWB · 10 Bar',family:'GWS',brand:'GWS',choices:[{code:'SKU',label:'PWB · 10 Bar'}]},
        {key:'GWS:mxb',model:'MXB 8LX · MXB · 16 Bar',family:'GWS',brand:'GWS',choices:[{code:'SKU',label:'MXB · 16 Bar'}]},
        {key:'BFI-A:bfia-2-3a',model:'BFI 2-3A',family:'BFI-A',brand:'B.G.Reich',choices:[{code:'BFI-A:1Ph',label:'BFI-A:1Ph'}]}
      ];
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteCatalogueOrder={sort:(_scope,rows)=>rows,modelName:(_family,model)=>model,canReceive:()=>true};
      window.stockFixture={config_version:'v105',stock_workflows_version:'v50118',catalog:models,items:[],
        groups:[],options:[],mappings:[],series_mappings:[],can_cost:false,
        configurations:[],opening_balances:[],critical_quantities:[],
        suppliers:[{id:'supplier',label:'Supplier'}],locations:[{id:'location',label:'Location'}],
        ledger:{events:[],positions:[],lots:[],reservations:[]}};
    });
    await stock.addScriptTag({content:read('stock-phase-display.js')});
    const entry="  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();";
    assert.ok(read('keystock-v100.js').includes(entry));
    await stock.addScriptTag({content:read('keystock-v100.js').replace(entry,`
      state=window.stockFixture;
      $('stockContent').innerHTML=receiveView();
      bindReceive();`)});
    const series=stock.locator('#stockReceiveSeries');
    const row=stock.locator('[data-receipt-row]');
    await series.selectOption('GWS');
    await stock.waitForFunction(()=>!document.getElementById('stockAddReceiptRow').disabled);
    await row.locator('[name=model]').fill('8LX');
    assert.deepEqual(await row.locator('.stock-dispatch-results button').allTextContents(),
      ['MXB 8LX · MXB · 16 Bar','PWB 8LX · PWB · 10 Bar']);
    await row.getByRole('button',{name:'PWB 8LX · PWB · 10 Bar'}).click();
    assert.deepEqual((await row.locator('[name=configuration] option').allTextContents()).slice(1),['SKU']);
    assert.equal(await row.locator('[name=cost]').isDisabled(),true);
    await series.selectOption('BFI-A');
    await stock.waitForFunction(()=>!document.getElementById('stockAddReceiptRow').disabled);
    await row.locator('[name=model]').fill('BFI');
    await row.getByRole('button',{name:'BFI 2-3A',exact:true}).click();
    assert.deepEqual((await row.locator('[name=configuration] option').allTextContents()).slice(1),['BFI-A:1Ph']);
    await stock.close();
    console.log('PASS isolated Add Stock: valid GWS models, exact pressure/name, SKU link, cost permission and independent BFI-A configuration.');
    console.log('PASS BFI-A isolated Product, stock badges, price and rate persistence across session reload, quote description, Assembly handoff and customer gate.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
