'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webkit} = require(process.env.BHI_PLAYWRIGHT || 'playwright');
const {PGlite} = require(process.env.BHI_PGLITE || '@electric-sql/pglite');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

async function run() {
  const db = new PGlite();
  const data = {};
  try {
    for (const [prefix, file] of [
      ['bsi','20261220190000_v50214_bsi_option_a.sql'],
      ['bhi','20261221173000_v50215_bhi_catalogue.sql']
    ]) {
      const sql = read('supabase/migrations/' + file);
      await db.exec(sql.slice(sql.indexOf('create table public.ks_'+prefix+'_models'),
        sql.indexOf('create table public.ks_'+prefix+'_prices')));
      for (const part of ['models','skus','seals']) {
        const table = 'ks_'+prefix+'_'+part;
        data[table] = (await db.query('select * from public.'+table)).rows;
      }
    }
  } finally { await db.close(); }

  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://keysuite.test/**', async route => {
      if (route.request().isNavigationRequest()) {
        const html = read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<link\b([^>]+)>/gi, (tag, attrs) => {
            const href = attrs.match(/href="([^"?]+\.css)(?:\?[^"]*)?"/i)?.[1];
            return href && fs.existsSync(path.join(root, href)) ? '<style>'+read(href)+'</style>' : '';
          });
        return route.fulfill({contentType:'text/html',body:html});
      }
      return route.abort();
    });
    await page.goto('http://keysuite.test/');
    await page.evaluate(data => {
      const brand = {id:'brand',brand_name:'B.G.Reich',active:true};
      const customer = {id:'customer',company:'Fixture',pricingCategoryId:'category'};
      const motor = {id:'motor-fixture',model:'3BM0.25-2',hp:0.25,pole:2,efficiencyClass:'IE3',priceUsd:100};
      window.KEYSUITE_SECURE_DATA = {motorProducts:[motor],categories:[{id:'category',name:'Fixture',productRules:{}}]};
      window.KeySuitePermissions = {level:()=> 'full', can:()=>true};
      window.KeySuiteAuthority = {isBrandSeriesAllowed:()=>true};
      window.KeySuiteV391 = {state:{brands:[brand]},brandContext:()=>({id:'brand',name:brand.brand_name}),
        commercialModelContext:context=>context};
      window.KeySuiteCommercialIdentity = {resolve:(_,model)=>({model}),cleanBrand:name=>name};
      window.KeySuiteV40001CustomerBrandSettings = {checkPriceAccess:async()=>true,loadPreference:async()=>{}};
      window.KeySuiteApp = {getPricingCustomer:()=>customer,ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true};
      window.testActions=[];
      window.KeySuiteCostingAudit = {selectionItem:item=>item,open:item=>testActions.push(['cost',item.model])};
      window.KeySuiteAssembly = {addItem:(item,target)=>testActions.push(['assembly',item.productFamily,target])};
      window.KeySuiteManualPrice = {quote:item=>testActions.push(['quote',item.productFamily])};
      window.KeySuitePricing = {calculatePrice:()=>({finalPrice:123}),quoteBlockReason:calc=>calc?'':'Missing price',
        sourceSnapshot:found=>({product_id:found.product.id,product_family:found.family})};
      window.KeySuiteAuth = {getClient:()=>({
        from:table=>({select:()=>{
          const result={data:data[table]||[]};
          return Object.assign(Promise.resolve(result),{order:()=>Promise.resolve(result)});
        }}),
        rpc:async()=>({data:[
          {family:'MOTOR',model:motor.model,configurations:[{id:'a',variant:'SKU',on_hand:4}]},
          ...window.KeySuiteEngineCatalogue.models.map(engine=>({family:'ENGINE',key:'ENGINE:'+engine.id,model:engine.model,
            configurations:[{id:engine.id,variant:'SKU',on_hand:7}]}))
        ]})
      })};
      data.ks_products_bgj=[{id:'bgj-2l',model:'BGJ 2L'}];
      const rates=document.querySelector('#gPriceList .pricelist-currency-panel').cloneNode(true);
      rates.innerHTML='<select id="bcpPriceCurrency"><option>MYR</option></select>';
      document.getElementById('bcpPriceList').append(rates);
      document.getElementById('appView').classList.remove('hidden');
      window.showFixture = id => {
        document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
        document.getElementById(id).classList.add('active');
        window.KeySuitePhaseStock.schedule();
      };
    },data);
    for (const file of ['product-family-registry-v50047.js','bfi-data-v42302.js','bfi-v42302.js',
      'bhi-v50215.js','bsi-v50214.js','engine-catalogue.js','motor.js','engine.js',
      'bgj-v50100.js','phase01-stock.js','product-audit-v50036.js']) {
      await page.addScriptTag({content:read(file)});
      assert.deepEqual(errors,[],file);
    }
    await page.evaluate(async () => {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      KeySuiteMotor.init(KEYSUITE_SECURE_DATA);
      await KeySuiteEngine.load();
      await KeySuiteBGJ.load();
      showFixture('productBfi');
      KeySuiteBFI.pageShown('productBfi');
    });

    const style = locator => locator.evaluate(el=>{
      const c=getComputedStyle(el);
      return Object.fromEntries(['height','width','textAlign','fontSize','fontWeight','backgroundColor',
        'border','borderRadius','padding','margin'].map(name=>[name,c[name]]));
    });
    const bfi=page.locator('#bfiProductSeriesList button');
    const bfiActive=await style(bfi.nth(0));
    const bfiIdle=await style(bfi.nth(1));
    await bfi.nth(1).hover();
    const bfiHover=await style(bfi.nth(1));
    for (const [id, api, family, count] of [['Bsi','BSI','bsi',53],['Bhi','BHI','bhi',41]]) {
      await page.evaluate(async ([id,api])=>{
        showFixture('product'+id);
        await window['KeySuite'+api].pageShown('product'+id);
      },[id,api]);
      const series=page.locator('#'+family+'Series button');
      const rows=page.locator('#'+family+'ProductGrid .product-model-row');
      assert.equal(await rows.count(),count);
      assert.deepEqual(await style(series.nth(0)),bfiActive);
      assert.deepEqual(await style(series.nth(1)),bfiIdle);
      await series.nth(1).hover();
      assert.deepEqual(await style(series.nth(1)),bfiHover);
      for (let i=1;i<await series.count();i++) {
        const group=(await series.nth(i).textContent()).split(' ').at(-1);
        await series.nth(i).click();
        assert.equal(await page.locator('#'+family+'Series .active').count(),1);
        const models=await rows.locator('h3').allTextContents();
        const expected=data['ks_'+family+'_skus'].filter(sku=>sku.phase==='3Ph'&&sku.material==='SS304'
          && data['ks_'+family+'_models'].some(row=>row.id===sku.model_id&&String(row.series)===group));
        assert.equal(models.length,expected.length);
        assert.deepEqual(models.sort(),expected.map(sku=>sku.model).sort(),family+' '+group);
      }
      await series.nth(0).click();
      assert.equal(await rows.count(),count);
    }

    const actionMetrics = selector => page.locator(selector).first().evaluate(group=>{
      const box=group.getBoundingClientRect();
      return [...group.children].filter(el=>el.matches('button:not([hidden]),.phase-stock-badge')).map(el=>{
        const rect=el.getBoundingClientRect(), css=getComputedStyle(el), range=document.createRange();
        range.selectNodeContents(el);
        return {slot:css.gridColumnStart,offset:Math.round(rect.x-box.x),width:rect.width,height:rect.height,
          background:css.backgroundColor,top:rect.top===box.top,clip:range.getBoundingClientRect().width>rect.width};
      });
    });
    for (const width of [1280,1440,1680]) {
      await page.setViewportSize({width,height:1000});
      await page.evaluate(()=>showFixture('productBGJ'));
      await page.locator('#bgjModels .phase-stock-badge').first().waitFor();
      const standard=await actionMetrics('#bgjModels .product-action-slots');
      assert.deepEqual(standard.map(entry=>entry.slot),['1','2','4','5']);
      for (const [id,stock] of [['Motor','4'],['Engine','7']]) {
        await page.evaluate(id=>showFixture('product'+id),id);
        const row=page.locator('#product'+id+' .selected-component-row');
        await page.waitForFunction(({id,stock})=>document.querySelector('#product'+id+' .phase-stock-badge')?.textContent===stock,{id,stock});
        assert.equal(await row.getByRole('button',{name:'Assembly',exact:true}).textContent(),'Assembly');
        assert.deepEqual(await actionMetrics('#product'+id+' .product-action-slots'),standard);
        assert.equal(standard.some(entry=>entry.clip),false);
      }
    }
    for (const id of ['Motor','Engine']) {
      await page.evaluate(id=>showFixture('product'+id),id);
      const row=page.locator('#product'+id+' .selected-component-row');
      const offset=await page.evaluate(()=>testActions.length);
      for (const action of ['Cost','Assembly','Quote']) await row.getByRole('button',{name:action,exact:true}).click();
      await page.waitForFunction(offset=>testActions.length===offset+3,offset);
      const result=await page.evaluate(offset=>testActions.slice(offset),offset);
      assert.deepEqual(result.map(row=>row[0]),['cost','assembly','quote']);
      assert.deepEqual(result[1][2],{type:'pumpset',section:'motor'});
    }
    assert.match(await page.locator('#engineSpecs').textContent(),/\d+ × \d+ mm · Weight/);
    assert.match(await page.locator('#motorSelectedDescription').textContent(),/415V \/ 3Ph \/ 50Hz/);
    assert.deepEqual(errors,[]);
    console.log('PASS WebKit: BSI/BHI series styles, hover, selection and all groups. BGJ slot parity and Motor/Engine stock, Cost, Assembly and Quote at 1280–1680 px.');
  } finally { await browser.close(); }
}

run().catch(error=>{console.error(error.stack);process.exitCode=1;});
