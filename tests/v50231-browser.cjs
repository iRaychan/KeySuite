'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require('playwright');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const workbook=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const origin='http://localhost';
const families=['POOL','PM','CHCA','MOVITEK'];

async function main(){
  const browser=await webkit.launch();
  try{
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const html=read('index.html');
    const ids=[...['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd',
      'bmb','bpt','pool','pm','chca','movitek'].flatMap(p=>['product'+p[0].toUpperCase()+p.slice(1),p+'PriceList'])];
    const sections=ids.map(id=>html.match(new RegExp('<section id="'+id+'"[\\s\\S]*?</section>'))[0]).join('');
    const css=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match=>match[1]).join('\n');
    const dialog=html.match(/<dialog id="productCurveDialog"[\s\S]*?<\/dialog>/)[0];
    await page.route('http://localhost/**',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
        '<style>'+css+read('phase01-v50210.css')+read('price-list-tables-v50100.css')+'</style><main>'+sections+'</main>'+dialog});
      const file=path.join(root,url.pathname);
      return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'Missing'});
    });
    await page.goto(origin);
    await page.evaluate(({data,families})=>{
      const models={}, slots={}, offers={}, seals={}, rates={};
      for(const family of families){
        const rows=data.complete[family]||data.vertical[family].models;
        models[family]=rows.map(row=>({...row,kw:row.motor_kw,hp:row.motor_hp,inlet:row.inlet||row.connection,
          outlet:row.outlet||row.connection,product_group:row.series,max_pressure:row.max_pressure_bar}));
        slots[family]=rows.flatMap(row=>Object.entries(row.slots).map(([slot,rarity])=>
          ({model_id:row.id,phase:Number(slot),default_rarity:rarity})));
        seals[family]=Object.entries(data.seals[family]||{}).map(([seal_group,amounts])=>
          ({company_id:'',seal_group,ca_sic:amounts[0],sic_sic:amounts[1],tc_tic:amounts[2]}));
        offers[family]=[];rates[family]=[];
      }
      const rule={margin:.2,transport:0,currencies:['USD','MYR','RMB','STOCK']};
      window.KEYSUITE_SECURE_DATA={categories:[{id:'Category',productRules:Object.fromEntries(families.map(f=>[f,rule]))}]};
      const brand={id:'Brand',brand_name:'B.G.Reich'};
      window.KeySuiteV391={state:{brands:[brand]},brandContext:()=>brand};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
      window.KeySuiteApp={getPricingCustomer:()=>({id:'Customer',pricingCategoryId:'Category'}),
        ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true};
      window.KeySuiteComponents={apply:value=>value};
      window.KeySuiteStockCost={refresh:async()=>{},notice:()=>{},inspect:()=>({available:false})};
      window.KeySuiteManualPrice={quote:item=>{window.testQuote=item;}};
      window.KeySuiteTechnicalPdf={openReport:(source,html,title)=>{window.testReport={html,title};}};
      window.KeySuitePriceList={renderBrhSettings:prefix=>{
        const family=Object.keys(window.KeySuitePumpCatalogue.families).find(key=>window.KeySuitePumpCatalogue.families[key].prefix===prefix);
        window.KeySuiteHorizontalPumps[family].renderPrices();
      }};
      window.KeySuiteAuth={getClient:()=>({from(table){
        const book=table.endsWith('models')?models:table.endsWith('configurations')?slots:
          table.endsWith('rates')?rates:table.endsWith('prices_v50231')?seals:offers;
        return {
          select(){return {eq(_,family){
            const all=book[family]||[];
            const request={then:resolve=>resolve({data:all.slice(0,1000)}),
              order:()=>request,range:async (start,end)=>({data:all.slice(start,end+1)})};
            return request;
          }};},
          async upsert(record){
            const records=Array.isArray(record)?record:[record];
            for(const row of records){
              const list=book[row.family];
              const index=list.findIndex(old=>book===offers?
                old.model_id===row.model_id&&old.phase===row.phase&&old.currency===row.currency:
                old.seal_group===row.seal_group&&old.company_id==='Tenant');
              const value={...row,company_id:'Tenant'};
              if(index<0)list.push(value);else list[index]=value;
            }
            return {error:null};
          }
        };
      }})};
    },{data:workbook,families});
    for(const script of ['pump-catalogue-v50226.js','supabase/functions/shared-cr/cr-selector-core.js','quick-curve-window.js',
      'vertical-pump-data-v50231.js','vertical-pump-performance-v50231.js','vertical-pumps-v50231.js','pricing.js',
      'horizontal-pumps-v50225.js'])await page.addScriptTag({path:path.join(root,script)});
    const open=(family,id)=>page.evaluate(async ({family,id})=>{
      document.querySelectorAll('.page').forEach(node=>node.classList.toggle('active',node.id===id));
      await window.KeySuiteHorizontalPumps[family].pageShown(id);
    },{family,id});
    await open('POOL','productPool');
    assert.deepEqual(await page.locator('#poolSeries button').allTextContents(),['Pool','XL Pool']);
    assert.equal(await page.locator('#poolProductGrid h3').count(),5);
    await page.locator('#poolSeries button').last().click();
    assert.equal(await page.locator('#poolSupply').inputValue(),'3');
    assert.match(await page.locator('#poolProductGrid').innerText(),/XL Pool 655T\s+4 kW \/ 5.5 HP/);
    assert.equal(await page.locator('#poolProductGrid h3').count(),7);
    await open('PM','productPm');
    assert.deepEqual(await page.locator('#pmSeries button').allTextContents(),['BFI-PM','BDX-PM','Mini','SIL-PM']);
    await page.locator('#pmSeries button').last().click();
    assert.equal(await page.locator('#pmSupply').inputValue(),'3');
    assert.match(await page.locator('#pmProductGrid').innerText(),/SIL 100-32PM\s+15 kW \/ 20 HP · 3500 RPM/);
    assert.equal(await page.locator('#pmProductGrid button[data-product-action-slot="curve"]').count(),0);
    await open('PM','pmPriceList');
    assert.equal(await page.locator('#pmPriceRows [data-horizontal-pump-model="sil-100-32pm"] select').inputValue(),'common');
    await open('POOL','poolPriceList');
    assert.equal(await page.locator('#poolPriceRows input').count(),18);
    for(const [family,prefix,count] of [['CHCA','chca',398],['MOVITEK','movitek',38]]){
      const ids=['product'+prefix[0].toUpperCase()+prefix.slice(1),prefix+'PriceList'];
      await open(family,ids[1]);
      const input=page.locator('#'+prefix+'PriceRows input');
      assert.equal(await input.count(),count*3);
      const first=input.first().locator('xpath=ancestor::tr');
      assert.deepEqual(await first.locator('select').evaluateAll(items=>items.map(i=>i.value)),['many','common','rare']);
      assert.equal(await first.locator('button').count(),1);
      assert(await first.evaluate(row=>{
        const a=row.querySelector('input').getBoundingClientRect(),b=row.querySelector('select').getBoundingClientRect();
        return Math.abs(a.top-b.top)<12&&a.left<b.left;
      }));
      await input.first().fill('194.50');
      await first.locator('select').first().selectOption('rare');
      await first.locator('button').click();
      await page.waitForFunction(p=>document.getElementById(p+'PriceListMessage').textContent.includes('saved'),prefix);
      await page.evaluate(()=>{window.KEYSUITE_SECURE_DATA={...window.KEYSUITE_SECURE_DATA};});
      await open(family,ids[1]);
      assert.equal(Number(await input.first().inputValue()),194.5);
      assert.equal(await first.locator('select').first().inputValue(),'rare');
      await open(family,ids[0]);
      await page.locator('#'+prefix+'Material').selectOption('103');
      await page.locator('#'+prefix+'Seal').selectOption('Sic / Sic');
      await page.locator('#'+prefix+'Elastomer').selectOption('NBR');
      const curve=page.locator('#'+prefix+'ProductGrid button[data-product-action-slot="curve"]').first();
      await curve.click();
      const iframe=page.frameLocator('#productCurveHost iframe');
      await iframe.locator('.curve-grid svg').first().waitFor();
      assert.match(await iframe.locator('#out').innerText(),family==='CHCA'?/CHCAN 1-1/:/MovitekN 10-1/);
      const payload=await page.frames().at(-1).evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());
      assert.equal(payload.family,family);
      await iframe.locator('#keysuitePdf').click();
      await page.waitForFunction(()=>window.testReport?.html?.includes('Brake HP'));
      const report=await page.evaluate(()=>{const r=window.testReport;window.testReport=null;return r;});
      assert.match(report.title,family==='CHCA'?/CHCAN 1-1/:/MovitekN 10-1/);
      assert.match(report.html,/NBR/);
      assert(!report.html.includes('/assets/cr-dimensions/'));
      await page.evaluate(()=>document.getElementById('productCurveDialog').close());
      await page.evaluate(family=>{
        const flowM3h=family==='CHCA'?1.2:8,headM=12;
        const result=window.KeySuiteVerticalPerformance.dashboard(family,flowM3h,headM);
        if(!result)throw Error('No verified dashboard result');
        window.selectedFromDashboard=result;
        window.KeySuiteVerticalPumps.open(family,result.model,{brandId:'Brand'},
          {flowM3h,headM,rawFlow:flowM3h,rawHead:headM,flowUnit:'m3h',headUnit:'m'});
      },family);
      await page.frameLocator('#productCurveHost iframe').locator('.curve-grid svg').first().waitFor();
      const selected=await page.frames().at(-1).evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());
      const expected=await page.evaluate(()=>window.selectedFromDashboard);
      assert.equal(selected.model,expected.model);
      assert.equal(selected.family,family);
      await page.evaluate(()=>document.getElementById('productCurveDialog').close());
    }
    assert.deepEqual(errors,[]);
    console.log('PASS automated WebKit group navigation, all material prices, side-by-side rarity, save/reload, Product and Selection Curves, and both generated PDF reports.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
