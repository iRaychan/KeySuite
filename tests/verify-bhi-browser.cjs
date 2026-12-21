'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webkit} = require(process.env.BHI_PLAYWRIGHT || 'playwright');
const {PGlite} = require(process.env.BHI_PGLITE || '@electric-sql/pglite');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

async function run(){
  const db = new PGlite();
  const data={};
  try{
    for(const [family,name] of [['bhi','20261221173000_v50215_bhi_catalogue.sql'],['bsi','20261220190000_v50214_bsi_option_a.sql']]){
      const sql=read('supabase/migrations/'+name), prefix='public.ks_'+family+'_';
      await db.exec(sql.slice(sql.indexOf('create table '+prefix+'models'),sql.indexOf('create table '+prefix+'prices')));
      for(const key of ['models','skus','seals']){
        const table='ks_'+family+'_'+key;
        data[table]=(await db.query('select * from public.'+table)).rows;
      }
    }
  }finally{await db.close();}
  data.ks_bhi_rates=[];
  data.ks_bhi_seal_adjustments=[{seal_code:'SIC-SIC-EPDM',amount:40}];
  data.ks_bhi_prices=[{sku_id:'bhi-20-2t',currency:'MYR',price:1000,rarity:'many'}];
  data.ks_bsi_rates=[];
  data.ks_bsi_prices=[{sku_id:'bsi-10-3t',currency:'MYR',price:1000,rarity:'many'}];
  data.ks_bsi_seal_adjustments=[{seal_code:'SIC-SIC-VITON',amount:40},{seal_code:'TC-TC-VITON',amount:60},{seal_code:'CAR-SIC-EPDM',amount:80}];
  const browser = await webkit.launch();
  try{
    const page=await browser.newPage();
    const html=read('index.html');
    await page.setContent(['productBhi','bhiPriceList','productBsi','bsiPriceList'].map(id=>{
      const start=html.indexOf('<section id="'+id+'"');
      assert(start>=0);
      return html.slice(start,html.indexOf('</section>',start)+10);
    }).join(''));
    await page.evaluate(data=>{
      const brand={id:'master',brand_name:'B.G.Reich',active:true};
      const customer={id:'customer',pricingCategoryId:'category'};
      const rule={
        currencies:['STOCK'],margin:.2,transport:0,useFuelCharge:false,useCommission:false,useSetDiscount:false,useFinalDiscount:false
      };
      window.KEYSUITE_SECURE_DATA={categories:[{id:'category',productRules:{BHI:rule,BSI:rule}}]};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuiteV391={state:{brands:[brand]},brandContext:id=>({id,name:brand.brand_name}),customerBrandMargin:()=>0};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
      window.KeySuiteApp={canEditQuotation:()=>true,ensureQuotationPricingContext:()=>true,getPricingCustomer:()=>customer};
      window.KeySuiteManualPrice={quote:(item,reason)=>{window.quoted={item,reason};}};
      window.KeySuiteCostingAudit={open:item=>{window.audited=item;}};
      window.KeySuiteAuth={getClient:()=>({
        from:table=>({select:async()=>({data:data[table]})}),
        rpc:async()=>({data:[{id:'pump-config',item_key:'BHI:bhi-20-2t',variant:'BHI:3Ph',
          available:10,cost:1000,variant_only:true},{id:'bsi-config',item_key:'BSI:bsi-10-3t',variant:'BSI:3Ph',
          available:window.bsiAvailable??10,cost:1000,variant_only:true}]})
      })};
    },data);
    for(const name of ['product-family-registry-v50047.js','pricing.js','stock-source-v50088.js','bhi-v50215.js','bsi-v50214.js'])
      await page.addScriptTag({content:read(name)});
    await page.evaluate(async()=>{
      await window.KeySuiteStockCost.refresh();
      document.getElementById('productBhi').classList.add('active');
      await window.KeySuiteBHI.pageShown('productBhi');
    });
    assert.equal(await page.locator('#bhiProductGrid .product-model-row').count(),41);
    assert.deepEqual(await page.locator('#bhiSeries button').allTextContents(),
      ['All BHI','BHI 2','BHI 4','BHI 8','BHI 8B','BHI 12','BHI 12B','BHI 16','BHI 20']);
    for(const face of ['Car/Cer','SiC/SiC','TC/TC']){
      await page.locator('#bhiSeal').selectOption(face);
      assert.deepEqual(await page.locator('#bhiElastomer option').allTextContents(),['Viton','EPDM','NBR']);
    }
    await page.locator('#bhiPhase').selectOption('1Ph');
    assert.equal(await page.locator('#bhiProductGrid .product-model-row').count(),35);
    await page.locator('#bhiPhase').selectOption('3Ph');
    await page.locator('#bhiSeal').selectOption('SiC/SiC');
    await page.locator('#bhiElastomer').selectOption('EPDM');
    const model=page.locator('[data-stock-model="BHI 20-2T"]');
    assert.equal(await model.getAttribute('data-stock-variant'),'BHI:3Ph');
    assert.equal(await model.locator('[data-product-action-slot="curve"]').textContent(),'');
    assert.equal(await model.locator('[data-product-action-slot="assembly"]').textContent(),'');
    await model.getByRole('button',{name:'Cost'}).click();
    await page.waitForFunction(()=>window.audited);
    await model.getByRole('button',{name:'Quote'}).click();
    await page.waitForFunction(()=>window.quoted);
    const quoted=await page.evaluate(()=>window.quoted.item);
    assert(quoted.unitPrice>0);
    assert.match(quoted.description,/2\.5HP 2Pole IE2 Motor \(415V \/ 3Ph \/ 50Hz\)/);
    assert.match(quoted.description,/G2 x G2/);
    assert.match(quoted.description,/SiC \/ SiC · EPDM/);
    assert.equal(quoted.pricingSource.variant,'SIC-SIC-EPDM');
    assert.equal(quoted.pricingSource.source_currency,'STOCK');
    assert.equal(quoted.pricingSource.source_price,1000);
    assert.equal(quoted.pricingSource.source_accessory_adjustment,40);
    assert.equal(quoted.pricingSource.stock_check.stockVariant,'BHI:3Ph');
    assert.equal(quoted.pricingSource.stock_available,10);
    assert.equal((await page.evaluate(()=>window.audited.pricingSource)).source_accessory_adjustment,40);
    await page.evaluate(async()=>{
      document.getElementById('bhiPriceList').classList.add('active');
      await window.KeySuiteBHI.pageShown('bhiPriceList');
    });
    assert.equal(await page.locator('#bhiPriceRows tr').count(),41);
    assert.equal(await page.locator('#bhiPriceRows [data-bhi-price]').count(),76);
    assert.equal(await page.locator('#bhiAdjustments input').count(),8);
    await page.evaluate(async()=>{
      document.querySelectorAll('.active').forEach(element=>element.classList.remove('active'));
      document.getElementById('productBsi').classList.add('active');
      await window.KeySuiteBSI.pageShown('productBsi');
    });
    const bsi=page.locator('[data-stock-model="BSI 10-3T"]');
    for(const available of [10,9]){
      await page.evaluate(async value=>{window.bsiAvailable=value;await KeySuiteStockCost.refresh();},available);
      for(const [face,elastomer,seal,adjustment] of [
        ['Car/Cer','Viton','CAR-CER-VITON',0],['SiC/SiC','Viton','SIC-SIC-VITON',40],
        ['TC/TC','Viton','TC-TC-VITON',60],['Car/SiC','EPDM','CAR-SIC-EPDM',80]
      ]){
        await page.locator('#bsiSeal').selectOption(face);
        await page.locator('#bsiElastomer').selectOption(elastomer);
        assert.equal(await bsi.getAttribute('data-stock-variant'),'BSI:3Ph');
        await page.evaluate(()=>{window.quoted=null});
        await bsi.getByRole('button',{name:'Quote'}).click();
        await page.waitForFunction(()=>window.quoted);
        const line=await page.evaluate(()=>window.quoted.item);
        assert.match(line.description,new RegExp(elastomer));
        assert.equal(line.pricingSource.variant,seal);
        assert.equal(line.pricingSource.stock_available,available);
        assert.equal(line.pricingSource.source_price,1000);
        assert.equal(line.pricingSource.source_accessory_adjustment,adjustment);
      }
    }
    console.log('PASS WebKit: BHI/BSI STOCK acquisition cost, commercial top-ups, Product identity, Costing Audit inputs, and quotation descriptions.');
  }finally{await browser.close();}
}

run().catch(error=>{console.error(error.stack);process.exitCode=1;});
