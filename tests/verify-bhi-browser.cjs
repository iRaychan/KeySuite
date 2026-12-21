'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webkit} = require(process.env.BHI_PLAYWRIGHT || 'playwright');
const {PGlite} = require(process.env.BHI_PGLITE || '@electric-sql/pglite');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

async function run(){
  const sql = read('supabase/migrations/20261221173000_v50215_bhi_catalogue.sql');
  const db = new PGlite();
  let data;
  try{
    await db.exec(sql.slice(sql.indexOf('create table public.ks_bhi_models'),sql.indexOf('create table public.ks_bhi_prices')));
    data = Object.fromEntries(await Promise.all(['models','skus','seals'].map(async key=>{
      const table='ks_bhi_'+key;
      return [table,(await db.query('select * from public.'+table)).rows];
    })));
  }finally{await db.close();}
  data.ks_bhi_rates=[];
  data.ks_bhi_seal_adjustments=[{seal_code:'SIC-SIC-EPDM',amount:40}];
  data.ks_bhi_prices=[{sku_id:'bhi-20-2t',currency:'MYR',price:1000,rarity:'many'}];
  const browser = await webkit.launch();
  try{
    const page=await browser.newPage();
    const html=read('index.html');
    await page.setContent(['productBhi','bhiPriceList'].map(id=>{
      const start=html.indexOf('<section id="'+id+'"');
      assert(start>=0);
      return html.slice(start,html.indexOf('</section>',start)+10);
    }).join(''));
    await page.evaluate(data=>{
      const brand={id:'master',brand_name:'B.G.Reich',active:true};
      const customer={id:'customer',pricingCategoryId:'category'};
      window.KEYSUITE_SECURE_DATA={categories:[{id:'category',productRules:{BHI:{
        currencies:['MYR'],margin:.2,transport:0,useFuelCharge:false,useCommission:false,useSetDiscount:false,useFinalDiscount:false
      }}}]};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuiteV391={state:{brands:[brand]},brandContext:id=>({id,name:brand.brand_name}),customerBrandMargin:()=>0};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
      window.KeySuiteApp={canEditQuotation:()=>true,ensureQuotationPricingContext:()=>true,getPricingCustomer:()=>customer};
      window.KeySuiteManualPrice={quote:(item,reason)=>{window.quoted={item,reason};}};
      window.KeySuiteCostingAudit={open:item=>{window.audited=item;}};
      window.KeySuiteAuth={getClient:()=>({from:table=>({select:async()=>({data:data[table]})})})};
    },data);
    for(const name of ['product-family-registry-v50047.js','pricing.js','bhi-v50215.js'])
      await page.addScriptTag({content:read(name)});
    await page.evaluate(async()=>{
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
    assert.equal(await model.getAttribute('data-stock-variant'),'SIC-SIC-EPDM');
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
    await page.evaluate(async()=>{
      document.getElementById('bhiPriceList').classList.add('active');
      await window.KeySuiteBHI.pageShown('bhiPriceList');
    });
    assert.equal(await page.locator('#bhiPriceRows tr').count(),41);
    assert.equal(await page.locator('#bhiPriceRows [data-bhi-price]').count(),76);
    assert.equal(await page.locator('#bhiAdjustments input').count(),8);
    console.log('PASS WebKit fixture: BHI Product groups and filters, seal options, selected stock identity, Cost, Quote and Price List.');
  }finally{await browser.close();}
}

run().catch(error=>{console.error(error.stack);process.exitCode=1;});
