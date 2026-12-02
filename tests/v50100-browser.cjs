'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const origin='https://keysuite-fixture.invalid';

async function run(){
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const page=await browser.newPage({viewport:{width:1350,height:1000},serviceWorkers:'block'});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const file=path.resolve(root,'.'+url.pathname);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      if(file.endsWith('index.html'))return route.fulfill({body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),contentType:'text/html'});
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/index.html');
    const script=name=>page.addScriptTag({url:origin+'/'+name});
    const db=fs.readFileSync(path.join(root,'supabase/migrations/20261201121408_v50100_bgj_catalogue.sql'),'utf8');
    const models=[...db.matchAll(/\('(bgj-[^']+)','(BGJ [^']+)',([\d.]+),(\d+),(\d+),'(DN\d+)','(DN\d+)',\d+\)/g)]
      .map(([,id,model,shaft_mm,length_mm,width_mm,inlet,outlet])=>({id,model,shaft_mm,length_mm,width_mm,inlet,outlet}));
    await page.evaluate(models=>{
      document.getElementById('appView').classList.remove('hidden');
      document.getElementById('loginView').classList.add('hidden');
      window.showFixturePage=id=>document.querySelectorAll('section.page').forEach(s=>s.classList.toggle('active',s.id===id));
      window.KEYSUITE_ACCESS={role:'owner'};
      const rates={margin:0,transport:0,useCommission:true,useSetDiscount:true,useFinalDiscount:true,useFuelCharge:true,currencies:['MYR']};
      window.fixtureCustomer={id:'aaa',pricingCategoryId:'ok',distanceKm:30,staffFuelChargeRm:null};
      window.fixtureCategory={id:'ok',productRules:{BGJ:rates,MOTOR:rates,COUPLING:rates}};
      window.KEYSUITE_SECURE_DATA={categories:[window.fixtureCategory],customerPricingRows:[{customerId:'aaa',commission:.018,setDiscount:.018,finalDiscount:.018}],fuel_price:3,fuel_base_price:2,fuel_efficiency:6,return_journey:true,
        motorProducts:[{id:'motor',model:'3BM15-4',hp:15,pole:4,efficiencyClass:'IE3',priceMyr:500}],
        couplingProducts:[
          {id:'pin',model:'FCL 160',componentType:'pin_bush',priceMyr:80},
          {id:'tyre',model:'F70',componentType:'tyre',priceMyr:250},
          {id:'bush1',model:'1610',componentType:'bush',priceMyr:20},
          {id:'bush2',model:'2012',componentType:'bush',priceMyr:30}
        ]};
      window.KeySuiteApp={showPage:window.showFixturePage,getPricingCustomer:()=>window.fixtureCustomer,
        getPricingCustomerId:()=>window.fixtureCustomer.id,canEditQuotation:()=>true,
        ensureQuotationPricingContext:()=>true,addExternalQuoteItem:item=>{window.fixtureQuote=item;return item;}};
      const brands=[{id:'brand',brand_name:'B.G.Reich'},{id:'ok',brand_name:'O.K. Pump'},{id:'none',brand_name:'-'}];
      window.KeySuiteV391={state:{brands,selectedBrandId:'brand',selectedFamily:'BGJ'},customerBrandMargin:()=>.18,
        brandContext:id=>({id,name:brands.find(b=>b.id===id)?.brand_name,family:'BGJ',productGroup:'BGJ',masterSeries:'BGJ',sellingSeries:id==='ok'?'SPJ':'BGJ'}),
        commercialModelContext:(ctx,model)=>ctx};
      window.KeySuitePermissions={can:()=>true,level:()=> 'full'};
      const rows=[{product_id:'bgj-2l',material:'CI / DI / SS / MS',currency:'MYR',price:1100,rarity:'many'}];
      window.KeySuiteAuth={getClient:()=>({from:table=>({
        select:()=>table==='ks_products_bgj'?{order:async()=>({data:models})}:Promise.resolve({data:rows}),
        upsert:async entries=>{window.savedEntries=entries;return {error:null};}
      })})};
      window.KeySuiteV40001CustomerBrandSettings={loadPreference:async()=>{},isPriceAllowed:()=>true,
        checkPriceAccess:async()=>window.fixturePriceAllowed!==false};
    },models);
    await script('product-family-registry-v50047.js');
    await script('customer-selection.js');
    await script('quotation-description.js');
    await script('pricing.js');
    await script('commercial-identity.js');
    await script('manual-price-v50011.js');
    await script('motor.js');
    await script('coupling.js');
    await script('bc-pump-data-v50098.js');
    await script('bc-pumps-v50098.js');
    await script('bgj-v50100.js');
    await script('bsw-data-v50027.js');
    await script('bsw-v50027.js');
    await script('bsw-variants-v50036.js');
    await script('bsw-pricing-v50036.js');
    await script('price-list-tables-v50100.js');
    await page.evaluate(async()=>{
      window.KeySuitePricing.init(window.KEYSUITE_SECURE_DATA,window.KEYSUITE_ACCESS);
      window.KeySuiteMotor.init(window.KEYSUITE_SECURE_DATA,window.KEYSUITE_ACCESS);
      window.KeySuiteCoupling.init(window.KEYSUITE_SECURE_DATA,window.KEYSUITE_ACCESS);
      await window.KeySuiteBGJ.load();
      document.querySelector('#bgjPriceCurrency').value='MYR';
      window.KeySuiteBGJ.renderPrices();
      window.KeySuiteBSWPricing.render();
    });
    const testActual=await page.evaluate(()=>window.KeySuiteBGJ.findPrice('bgj-2l','CI / DI / SS / MS').calc);
    const expected=Math.ceil((1100/.82/.982**3+10)/10)*10;
    assert.equal(testActual.finalPrice,expected);
    assert.equal(testActual.brandMargin,.18);
    assert.equal(testActual.fuelCharge,10);
    assert.equal(await page.evaluate(()=>{
      window.fixtureCustomer.staffFuelChargeRm=0;
      return window.KeySuiteBGJ.findPrice('bgj-2l','CI / DI / SS / MS').calc.fuelCharge;
    }),0);
    await page.evaluate(()=>{window.fixtureCategory.productRules.BGJ.margin=.1;});
    console.log('PASS live pricing fixture, independent expected selling price RM '+expected+'.00, automatic fuel and explicit zero override.');
    await page.evaluate(()=>showFixturePage('bgjPriceList'));
    const first=page.locator('#bgjPriceList tbody tr').first();
    const fields=first.locator('input');
    await fields.nth(0).fill('1000000');
    await fields.nth(1).fill('1200');
    assert.equal(await fields.nth(0).inputValue(),'1,000,000.00');
    await first.locator('select').nth(0).selectOption('rare');
    await first.locator('select').nth(1).selectOption('common');
    await first.getByRole('button',{name:'Save'}).click();
    assert.deepEqual((await page.evaluate(()=>window.savedEntries)).map(r=>[r.price,r.rarity]),[[1000000,'rare'],[1200,'common']]);
    const fieldFits=await fields.nth(0).evaluate(el=>{
      const s=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');
      ctx.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const extras=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth']
        .reduce((sum,property)=>sum+parseFloat(s[property]),0);
      return {available:el.getBoundingClientRect().width-extras,needed:ctx.measureText(el.value).width};
    });
    assert(fieldFits.available>=fieldFits.needed,JSON.stringify(fieldFits));
    await page.evaluate(()=>showFixturePage('productBGJ'));
    assert.equal(await page.locator('#bgjModels .product-model-row').count(),8);
    await page.locator('#bgjSearch').fill('12V');
    assert.equal(await page.locator('#bgjModels .product-model-row').count(),1);
    await page.locator('#bgjSearch').fill('2L');
    await page.locator('#bgjModels [data-id="bgj-2l"][data-bgj-action="assembly"]').click();
    const dialog=page.locator('#bgjAssemblyDialog');
    await dialog.locator('[data-motor]').check();
    await dialog.locator('[data-motor-model]').selectOption('0');
    await dialog.locator('[data-baseplate]').check();
    await dialog.locator('[data-drive]').check();
    for(const [type,label] of [['pulley','Pulley & Belt'],['flexible','Flexible Coupling'],['pin_bush','Pin & Bush Coupling'],['tyre','Tyre Coupling']]){
      await dialog.locator('[data-drive-type]').selectOption(type);
      const description=await dialog.locator('[data-description]').textContent();
      assert(description.includes('c/w\tBaseplate with '+label),JSON.stringify({type,label,description, status:await dialog.locator('[data-status]').textContent()}));
      assert(description.includes('c/w\t15HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)'));
      assert(await dialog.locator('[data-add]').isDisabled());
      assert(await dialog.locator('[data-quote]').isEnabled());
    }
    await dialog.locator('[data-drive-type]').selectOption('pulley');
    await dialog.getByRole('button',{name:'Quote',exact:true}).click();
    const manual=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Enter selling price'})});
    await manual.getByRole('spinbutton').fill('2475.50');
    await manual.getByRole('button',{name:'Add to quotation'}).click();
    await manual.waitFor({state:'detached'});
    const assembly=await page.evaluate(()=>window.fixtureQuote);
    assert.equal(assembly.unitPrice,2475.50);
    assert.equal(assembly.pricingSource.bom_cost_status,'incomplete');
    assert.equal(assembly.pricingSource.manual_override,true);
    assert(assembly.pricingSource.assembly_items.some(part=>part.model==='Pulley & Belt'&&part.unitPrice==null));
    await page.evaluate(()=>showFixturePage('productBGJ'));
    const auto=page.locator('#bgjModels [data-id="bgj-2l"][data-bgj-action="quote"]');
    await auto.click();
    await page.waitForFunction(()=>window.fixtureQuote?.pricingSource?.manual_override!==true);
    assert.equal(await manual.count(),0);
    await page.evaluate(()=>showFixturePage('productBGJ'));
    await page.locator('#bgjSearch').fill('3L');
    const unpriced=page.locator('#bgjModels [data-id="bgj-3l"][data-bgj-action="quote"]');
    const oldLine=await page.evaluate(()=>window.fixtureQuote);
    await unpriced.click();
    await manual.getByRole('button',{name:'Cancel'}).click();
    await manual.waitFor({state:'detached'});
    assert.deepEqual(await page.evaluate(()=>window.fixtureQuote),oldLine);
    for(const [brand,expected] of [['ok','O.K. Pump Self Priming Pump Model: SPJ 3L'],['none','Self Priming Pump Model: BGJ 3L']]){
      await page.evaluate(id=>{showFixturePage('productBGJ');window.KeySuiteV391.state.selectedBrandId=id;},brand);
      await unpriced.click();
      assert((await manual.locator('pre').textContent()).includes(expected));
      await manual.getByRole('spinbutton').fill('885.25');
      await manual.getByRole('button',{name:'Add to quotation'}).click();
      await manual.waitFor({state:'detached'});
      assert.equal(await page.evaluate(()=>window.fixtureQuote.unitPrice),885.25);
      assert.equal(await page.evaluate(()=>window.fixtureQuote.commercialIdentity.brandId),brand);
    }
    await page.evaluate(()=>{
      showFixturePage('productBGJ');
      const rules=window.fixtureCategory.productRules;
      rules.BGJ={...rules.BGJ,currencies:['STOCK']};
    });
    await page.locator('#bgjSearch').fill('2L');
    await auto.click();
    assert.match(await manual.locator('.reason').textContent(),/No enabled costing source/);
    await manual.getByRole('button',{name:'Cancel'}).click();
    await manual.waitFor({state:'detached'});
    await page.locator('#bgjSearch').fill('3L');
    await page.evaluate(()=>{showFixturePage('productBGJ');window.fixturePriceAllowed=false;});
    await unpriced.click();
    await page.waitForFunction(()=>document.getElementById('bgjProductStatus').textContent.includes('unavailable'));
    assert.equal(await manual.count(),0);
    const configs=await page.evaluate(()=>['flexible','pin_bush','tyre'].map(mode=>{
      const item=window.KeySuiteCoupling.buildAssemblyItem(mode,{pumpModel:'BGJ 2L',pumpShaft:38.1,motorHp:15,motorPole:4});
      return {price:item?.unitPrice,pumpShaft:item?.couplingData?.pumpShaft,motorShaft:item?.couplingData?.motorShaft};
    }));
    assert(configs.every(row=>row.price>0&&row.pumpShaft===38.1&&row.motorShaft>0),JSON.stringify(configs));
    console.log('PASS BGJ pricing, width '+JSON.stringify(fieldFits)+', four drives, manual incomplete BOM, automatic quote, cancel, mapped/brandless descriptions and denied access.');
    await page.evaluate(()=>showFixturePage('bswPriceList'));
    const bswRows=page.locator('#bswPriceRows tr[data-model]');
    assert(await bswRows.count()>15);
    await page.locator('#bswPriceSearch').fill('BSW 50F20-2');
    await page.evaluate(()=>window.KeySuiteBSWPricing.render());
    assert.equal(await bswRows.count(),1);
    await page.locator('#bswPriceSearch').clear();
    await page.evaluate(()=>window.KeySuiteBSWPricing.render());
    await script('manifold.js');
    await page.evaluate(()=>window.KeySuiteManifold.init(window.KEYSUITE_SECURE_DATA,window.KEYSUITE_ACCESS));
    await page.locator('#manifoldPriceTableHost table.price-list-scroll, #manifoldPriceTableHost.price-list-scroll > table').waitFor({state:'attached'});
    await script('v40001-multibrand.js');
    await page.locator('#generalPriceList .price-list-scroll > table').first().waitFor({state:'attached'});
    const coverage=await page.evaluate(async()=>{
      const issues=[],tested=[];
      for(const section of document.querySelectorAll('.page[id$="PriceList"]')){
        showFixturePage(section.id);
        for(const table of section.querySelectorAll('table')){
          if(!table.tHead?.rows[0]?.cells.length||!table.tBodies.length)continue;
          if(table.id==='baseplateCalcBreakdown'||table.closest('#baseplateCalcContent'))document.getElementById('baseplateCalcContent').hidden=false;
          const original=table.tBodies[0].innerHTML;
          const columns=[...table.tHead.rows[0].cells].reduce((n,cell)=>n+cell.colSpan,0);
          table.tBodies[0].innerHTML=Array.from({length:70},()=>'<tr>'+'<td>fixture price</td>'.repeat(columns)+'</tr>').join('');
          const wrap=table.parentElement;
          const relative=()=>table.tHead.getBoundingClientRect().top-wrap.getBoundingClientRect().top;
          const before=relative();wrap.scrollTop=450;const after=relative();
          if(wrap.scrollTop<100||Math.abs(after-before)>2)issues.push({section:section.id,before,after,scroll:wrap.scrollTop});
          const head=table.tHead.rows[0].cells[0];
          table.style.minWidth='1800px';
          const left=head.getBoundingClientRect().left;
          wrap.scrollLeft=120;
          if(wrap.scrollLeft<100)issues.push({section:section.id,reason:'horizontal scrolling'});
          if(Math.abs(head.getBoundingClientRect().left-left)>1&&Math.abs(head.getBoundingClientRect().left-left+wrap.scrollLeft)>2){
            issues.push({section:section.id,reason:'horizontal alignment'});
          }
          table.style.removeProperty('min-width');
          table.tBodies[0].innerHTML=original;
          tested.push(section.id);
        }
      }
      return {tested,issues};
    });
    assert.deepEqual(coverage.issues,[]);
    console.log('PASS rendered sticky multirow headers and horizontal alignment across '+coverage.tested.length+' static/mounted price-list tables. '+[...new Set(coverage.tested)].join(', '));
    for(const series of ['b','bcp','bgj']){
      assert.equal(await page.locator(`#priceListDashboard [data-go="${series}PriceList"] .module-order`).textContent(),'OPEN PRICE LIST');
    }
    await page.setViewportSize({width:800,height:750});
    await page.evaluate(()=>showFixturePage('bgjPriceList'));
    const overflow=await page.locator('#bgjPriceList .price-list-scroll').evaluate(el=>el.scrollWidth>el.clientWidth);
    assert(overflow,'BGJ price columns should remain available by horizontal scroll after resize');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
