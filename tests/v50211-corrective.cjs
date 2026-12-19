'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const before=process.env.KEYSUITE_BASELINE;
const output=process.env.KEYSUITE_EVIDENCE;
const origin='https://keysuite-fixture.invalid';
const esMaterial='CI / SS / SS / MS';
const configuration=(id,variant,total,reserve,incomplete,dimension)=>({
  id,variant,total,reserve,incomplete,on_hand:total-reserve-incomplete,
  dimensions:dimension?{housing:{label:'Housing',values:[dimension]}}:{}
});
const stock=[
  {key:'ES:es-es-50-32',family:'ES',model:'ES 50-32',configurations:[
    configuration('square',esMaterial,8,1,1,'Square Housing'),
    configuration('round',esMaterial,2,0,0,'Round Housing'),
    configuration('bronze','CI / BZ / SS / MS',3,0,0)]},
  {key:'ES:es-es-50-32h',family:'ES',model:'ES 50-32H',configurations:[configuration('h',esMaterial,5,0,0)]},
  {key:'BGF:bgf-350m',family:'BGF',model:'BGF 350M',configurations:[configuration('350m','SKU',10,2,1)]},
  {key:'BGF:bgf-350e',family:'BGF',model:'BGF 350E',configurations:[configuration('350e','SKU',0,0,0)]},
  {key:'BGF:bgf-500',family:'BGF',model:'BGF 500',configurations:[configuration('550','SKU',4,0,0)]},
  {key:'ISO:iso-65-50-160',family:'ISO',model:'65-50-160',configurations:[configuration('iso1',esMaterial,7,1,2)]},
  {key:'ISO:iso-100-80-160',family:'ISO',model:'ISO 100-80-160',configurations:[configuration('iso2',esMaterial,0,0,0)]},
  {key:'ISO:iso-80-50-315',family:'ISO',model:'ISO 80-50-315',configurations:[configuration('iso3','SS304',20,0,0)]}
];

async function fixture(browser,source){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}});
  const html=fs.readFileSync(path.join(source,'index.html'),'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
  await context.route('**/*',route=>{
    const url=new URL(route.request().url()),file=path.resolve(source,'.'+url.pathname);
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/fixture')return route.fulfill({body:html,contentType:'text/html'});
    if(!file.startsWith(source+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
    return route.fulfill({path:file});
  });
  const page=await context.newPage();
  await page.goto(origin+'/fixture');
  await page.evaluate(rows=>{
    window.KEYSUITE_SECURE_DATA={};
    window.stockPerm=true;
    window.KeySuitePermissions={level:()=>window.stockPerm?'full':'none',can:()=>true};
    window.stockCalls=[];
    window.routes=[];
    window.KeySuiteAuth={getClient:()=>({rpc:async(name,{p_families})=>{
      window.stockCalls.push(name);
      return {data:name==='keysuite_quick_stock_v50210'?rows.filter(r=>!p_families||p_families.includes(r.family)):[]};
    }})};
    window.KeySuiteApp={ensureQuotationPricingContext:()=>true,getPricingCustomerId:()=> 'fixture'};
    window.KeySuiteCommercialIdentity={captureSelection:item=>({...item,commercialIdentity:{brandId:'test',brand:'B.G.Reich'}})};
    window.KeySuitePricing={
      findBgfPrice:(id,options)=>({id,options,calc:{finalPrice:1200}}),bgfPriceProblem:()=> '',
      assemblySellingBrand:(brand,group)=>({v391_brand_id:brand.id,assembly_selling_product_group:group}),
      sourceSnapshot:found=>({product_family:'BGF',product_id:found.id,pricing_mode:found.options.pricingMode})
    };
    window.KeySuiteManualPrice={check:async()=>true};
    window.KeySuiteAssembly={addItem:async item=>{window.routes.push(item);return true}};
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
    document.getElementById('productBgf').classList.add('active');
  },stock);
  for(const name of ['es-configuration-order.js','bgf-curve-v50021.js','bgf-v50006.js','phase01-stock.js']){
    await page.addScriptTag({content:fs.readFileSync(path.join(source,name),'utf8')});
  }
  await page.evaluate(()=>{
    document.dispatchEvent(new Event('DOMContentLoaded'));
    document.querySelectorAll('#bgfProductRows .product-model-actions').forEach(row=>{
      const cost=document.createElement('button');
      cost.className='btn keysuite-cost-button';
      cost.textContent='Cost';
      row.prepend(cost);
    });
  });
  await page.locator('#bgfProductRows .phase-stock-badge').first().waitFor();
  return {context,page};
}

async function check(type,label,options){
  const browser=await type.launch(options);
  try{
    if(before&&output&&type===chromium){
      const baseline=await fixture(browser,before);
      await baseline.page.locator('#productBgf .card').screenshot({path:path.join(output,'bgf-before.png')});
      await baseline.page.locator('#productBgf .phase-quick-stock-button').click();
      await baseline.page.locator('#quickStockSearch').fill('ES 50-32');
      await baseline.page.locator('#quickStockRows tr').first().waitFor();
      await baseline.page.locator('#quickStockDialog').screenshot({path:path.join(output,'quick-stock-before.png')});
      await baseline.context.close();
    }
    const {page,context}=await fixture(browser,root);
    const rows=page.locator('#bgfProductRows tr');
    await page.waitForFunction(()=>document.querySelector('#bgfProductRows .phase-stock-badge')?.textContent==='7');
    assert.deepEqual(await rows.locator('.phase-stock-badge').allTextContents(),['7','0','—','4']);
    assert.equal(await rows.locator('[data-bgf-curve]').count(),2);
    for(const width of [1440,1280,1024]){
      await page.setViewportSize({width,height:1000});
      const sizes=await rows.evaluateAll(list=>list.map(row=>{
        const box=row.querySelector('.product-action-slots').getBoundingClientRect();
        return [...row.querySelectorAll('.product-action-slots > *')].map(el=>{
          const b=el.getBoundingClientRect();
          return [el.dataset.productActionSlot||'stock',b.x,b.y,b.width,b.height,b.right<=box.right+1];
        });
      }));
      for(const row of sizes){
        assert.ok(row.every(([, ,y,w,h,fits])=>y===row[0][2]&&Math.abs(w-row[0][3])<1&&h===42&&fits));
        const columns=Object.fromEntries(row.map(([name,x])=>[name,x]));
        assert.equal(columns.assembly,sizes[0].find(x=>x[0]==='assembly')[1]);
        assert.equal(columns.quote,sizes[0].find(x=>x[0]==='quote')[1]);
      }
    }
    await page.setViewportSize({width:1440,height:1000});
    if(output&&type===chromium)await page.locator('#productBgf .card').screenshot({path:path.join(output,'bgf-after.png')});
    for(const button of await rows.locator('[data-bgf-assembly]').all())await button.click();
    const routed=await page.evaluate(()=>window.routes);
    assert.deepEqual(routed.map(r=>[r.pumpData.drive_type,r.pricingSource.product_id]),[
      ['Motor','bgf-350m'],['Engine','bgf-350e'],['Motor','bgf-400'],['Motor','bgf-500']]);
    assert.ok(routed.every(r=>r.assemblyLevel==='COMPLETE_PUMPSET'&&r.assemblySection==='pumpset'&&
      r.unitPrice===1200&&r.pricingSource.pricing_mode==='assembly'&&r.pricingSource.v391_brand_id==='test'));
    await page.locator('#productBgf .phase-quick-stock-button').click();
    await page.locator('#quickStockSearch').fill('ES 50-32');
    await page.locator('#quickStockRows tr').first().waitFor();
    const text=await page.locator('#quickStockRows tr').evaluateAll(list=>list.map(row=>[...row.cells].map(cell=>cell.textContent)));
    assert.deepEqual(text,[
      ['ES 50-32',esMaterial,'10','1','1','8'],
      ['ES 50-32','CI / BZ / SS / MS','3','0','0','3'],
      ['ES 50-32H',esMaterial,'5','0','0','5']
    ]);
    if(output&&type===chromium)await page.locator('#quickStockDialog').screenshot({path:path.join(output,'quick-stock-after.png')});
    await page.locator('#quickStockSearch').fill('round housing');
    assert.equal(await page.locator('#quickStockRows tr').count(),1);
    assert.equal(await page.locator('#quickStockRows td').last().textContent(),'8');
    await page.locator('#quickStockClose').click();
    const count=await page.evaluate(async material=>{
      const api=window.KeySuitePhaseStock;
      const rows=await api.stockData(['ISO']);
      return ['65-50-160','ISO 100-80-160','ISO 80-50-315'].map(model=>
        api.findQuantity(rows,{family:'ISO',model,variant:material}));
    },esMaterial);
    assert.deepEqual(count,[4,0,null]);
    await page.evaluate(()=>{window.stockPerm=false;window.dispatchEvent(new Event('keysuite-permissions-changed'))});
    await page.waitForFunction(()=>[...document.querySelectorAll('#bgfProductRows .phase-stock-badge')].every(el=>el.textContent==='—'));
    await context.close();
    console.log(label,'PASS layout at 1440, 1280, 1024, BGF route, configuration stock, aggregate, and stock permission');
  }finally{await browser.close()}
}

(async()=>{
  await check(chromium,'Chrome',{executablePath:process.env.KEYSUITE_CHROMIUM});
  if(process.env.KEYSUITE_TEST_WEBKIT==='1')await check(webkit,'WebKit',{executablePath:process.env.KEYSUITE_WEBKIT});
})().catch(error=>{console.error(error);process.exitCode=1});
