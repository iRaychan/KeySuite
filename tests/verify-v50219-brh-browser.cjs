'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.BHI_PLAYWRIGHT||'playwright');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('https://keysuite.invalid/',route=>route.fulfill({contentType:'text/html',body:read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')}));
    await page.goto('https://keysuite.invalid/');
    await page.evaluate(()=>{
      const customer={id:'buyer',pricingCategoryId:'category'};
      window.KEYSUITE_SECURE_DATA={categories:[{id:'category',productRules:{BRH:{
        currencies:['USD','RMB','MYR','STOCK'],margin:0,normal:0,rare:0,trimming:0,transport:0,
        useCommission:false,useSetDiscount:false,useFinalDiscount:false,useFuelCharge:false}}}]};
      window.KEYSUITE_ACCESS={role:'owner'};
      window.KeySuiteV391={state:{brands:[{id:'master',brand_name:'B.G.Reich'}]},customerBrandMargin:()=>0};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteApp={getPricingCustomer:()=>customer,ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>window.allow!==false};
      window.KeySuiteManualPrice={quote:async item=>{window.testQuote=item;}};
      window.testRecords={ks_brh_models:[
        ['brh-2-3','BRH 2-3',2,.75],['brh-2-4','BRH 2-4',2,1],
        ['brh-4-2','BRH 4-2',4,.75],['brh-4-3','BRH 4-3',4,1],['brh-4-4','BRH 4-4',4,1.34]
      ].map(([id,model,series,hp])=>({id,model,series,hp,outlet:'G1'})),ks_brh_prices:[],ks_brh_rates:[]};
      window.KeySuiteAuth={getClient:()=>({rpc:async()=>({data:[
        {family:'BRH',key:'BRH:brh-2-3',model:'BRH 2-3',configurations:[{id:'configured',variant:'BRH:1Ph',on_hand:2}]},
        {family:'BRH',key:'BRH:brh-2-4',model:'BRH 2-4',configurations:[]}
      ]}),from:relation=>({
        select:async()=>({data:structuredClone(testRecords[relation])}),
        upsert:async record=>{testRecords[relation].push(record);return {error:null};}
      })})};
      document.getElementById('appView').hidden=false;
      document.querySelectorAll('.page.active').forEach(node=>node.classList.remove('active'));
      document.getElementById('productBrh').classList.add('active');
    });
    for(const file of ['product-family-registry-v50047.js','pricing.js','pricelist.js','brh-v50219.js','phase01-stock.js']){
      await page.addScriptTag({content:read(file)});
    }
    await page.evaluate(async()=>{await KeySuiteBRH.pageShown('productBrh');});
    const product=page.locator('#productBrh');
    assert.equal(await product.locator('.product-model-row').count(),5);
    await page.waitForFunction(()=>document.querySelector('[data-stock-model="BRH 2-3"] .phase-stock-badge')?.textContent==='2');
    const badge=model=>product.locator(`[data-stock-model="${model}"] .phase-stock-badge`);
    assert.equal(await badge('BRH 2-4').textContent(),'0');
    assert.equal(await badge('BRH 4-2').textContent(),'—');
    await product.locator('[data-brh-series="4"]').evaluate(button=>button.click());
    assert.equal(await product.locator('.product-model-row').count(),3);
    for(const action of ['Curve','Assembly'])assert(await product.getByRole('button',{name:action,includeHidden:true}).first().isDisabled());
    assert.deepEqual(await product.locator('.product-model-actions').first().locator('button').evaluateAll(nodes=>
      nodes.filter(n=>!n.classList.contains('phase-stock-badge')).map(n=>n.textContent.trim())),['Cost','Curve','Assembly','Quote']);
    await page.evaluate(async()=>{
      document.getElementById('productBrh').classList.remove('active');
      document.getElementById('brhPriceList').classList.add('active');
      await KeySuiteBRH.pageShown('brhPriceList');
    });
    const list=page.locator('#brhPriceList'),first=list.locator('tbody tr').first();
    assert.equal(await list.locator('details').getAttribute('open'),null);
    assert.equal(await list.locator('#brhPriceCurrency').inputValue(),'MYR');
    assert.equal(await list.locator('#brhUsdMultiplier').inputValue(),'');
    assert.equal(await first.locator('[name=price]').inputValue(),'');
    assert.equal(await first.locator('[name=rarity]').inputValue(),'many');
    await first.locator('[name=price]').evaluate(input=>{input.value='240';});
    await first.locator('[name=rarity]').evaluate(input=>{input.value='fixed';});
    await first.locator('[data-brh-save]').evaluate(button=>button.click());
    await page.waitForFunction(()=>testRecords.ks_brh_prices.length===1);
    assert.equal(await first.locator('.bsi-price-saved').count(),1);
    assert.equal(await page.evaluate(()=>KeySuiteBRH.findPrice('brh-2-3')?.calc.finalPrice),240);
    await page.evaluate(()=>{
      document.getElementById('brhPriceList').classList.remove('active');
      document.getElementById('productBrh').classList.add('active');
      document.querySelector('[data-brh-series=""]').click();
      window.allow=false;
      document.querySelector('[data-brh-action=quote]').click();
    });
    await page.waitForFunction(()=>document.getElementById('brhProductStatus').textContent.includes('unavailable'));
    assert.equal(await page.evaluate(()=>window.testQuote),undefined);
    await page.evaluate(()=>{
      window.allow=true;
      document.querySelector('[data-brh-action=quote]').click();
    });
    await page.waitForFunction(()=>window.testQuote);
    const item=await page.evaluate(()=>window.testQuote);
    assert.equal(item.unitPrice,240);
    assert.equal(item.pricingSource.product_id,'brh-2-3');
    assert.match(item.description,/0\.75HP 2Pole Motor \(240V \/ 1Ph \/ 50Hz\)/);
    assert.match(item.description,/Discharge: G1/);
    assert.match(item.description,/Built-in pressure switch/);
    assert.deepEqual(errors,[]);
    console.log('PASS BRH Chrome: five models, series filter, action positions, unavailable engineering, empty pricing, fixed MYR, price save, customer gate and quotation description.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
