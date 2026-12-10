'use strict';
const {chromium}=require('playwright'), fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://keysuite-fixture.invalid',out=process.env.KEYSUITE_TEST_OUTPUT;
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
  for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','motor.js','coupling.js','hsc-data.js','hsc-geometry.js','configuration-price-grid.js','costing-hold.js','baseplate.js','assembly.js','engine-catalogue.js','engine.js','quotation-templates.js'])
    await page.addScriptTag({url:origin+'/'+file});
  await page.addScriptTag({url:origin+'/component-prices-v50011.js'});
  await page.evaluate(async()=>{
    const category={id:'category',productRules:{HSC:{currencies:['USD','STOCK'],margin:.2,useFuelCharge:false},ENGINE:{currencies:['USD','RMB','MYR','STOCK'],margin:.2,useFuelCharge:false},
      BASEPLATE:{currencies:['MYR'],margin:.2,useFuelCharge:false},
      ES:{currencies:['MYR'],margin:.2,useFuelCharge:false},
      COUPLING:{currencies:['MYR'],margin:.2,useFuelCharge:false}}};
    const c={id:'fixture-customer',company:'Engine test customer',pricingCategoryId:category.id,contacts:[{name:'Test contact'}]};
    store.set('ks_customers',[c]);
    refreshCustomers();applyQuotationCustomerSelection(c.id,{refreshPrices:false});
    Object.assign(KEYSUITE_SECURE_DATA,{categories:[category],productMultipliers:{ENGINE:{USD:5,RMB:.5,MYR:1}}});
    KEYSUITE_SECURE_DATA.esProducts=['ES 65-26','ES 80-26'].map(model=>({id:model,model,
      variants:[{material:'CI / SS / SS',priceMyr:8000}]}));
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteCoupling.init({categories:[category],couplingProducts:[{id:'fcl200',model:'FCL 200',componentType:'pin_bush',priceMyr:330}]},KEYSUITE_ACCESS);
    window.enginePriceFixture={
      ks_hsc_price_overrides:[],
      ks_engine_catalogue:[{id:'engine-bwc-3n25g',starting_voltages:[12,24]}],ks_engine_battery_prices:[{voltage:12,price:null},{voltage:24,price:null}],ks_baseplate_tank_prices:[{tank_size:'S',price:null}],
      ks_engine_prices:[{product_id:'engine-bwc-3n25g',currency:'USD',price:1170,rarity:'common'},
        {product_id:'engine-bwc-4n60e',currency:'USD',price:1494,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'RMB',price:9000,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'MYR',price:6150,rarity:'common'}]
    };
    window.assemblyFixture=[];
    enginePriceFixture.ks_engine_prices.push({product_id:'engine-bwc-4n55e',currency:'USD',price:1400,rarity:'common'});
    window.baseplateFixture={};
    window.baseplateSaveControl={count:0,delay:0,fail:false};
    window.KeySuiteAuth={getClient:()=>({rpc:async(name,args)=>{
      if(name==='keysuite_can_view_costing_breakdown_v50031')return {data:true};
      if(name==='keysuite_save_es_configurations_v50110'){
        const product=KEYSUITE_SECURE_DATA.esProducts.find(p=>p.id===args.p_product_id);
        const property={USD:'priceUsd',RMB:'priceRmb',MYR:'priceMyr'}[args.p_currency];
        return {data:product.variants.map(v=>{
          const edit=args.p_edits.find(edit=>edit.material===v.material);
          return edit?{...v,[property]:edit.price,rarity:edit.rarity}:v;
        })};
      }
      if(name==='keysuite_list_assemblies_v218')return {data:assemblyFixture};
      if(name==='keysuite_save_assembly_v218'){assemblyFixture=[args.p_assembly];return {data:assemblyFixture};}
      if(name.startsWith('keysuite_save_')&&name.includes('baseplate_costing')){
        baseplateSaveControl.count++;
        if(baseplateSaveControl.delay)await new Promise(resolve=>setTimeout(resolve,baseplateSaveControl.delay));
        if(baseplateSaveControl.fail)return {error:{message:'Fixture write rejected'}};
        baseplateFixture[args.p_costing.family]=structuredClone(args.p_costing);
        return {data:structuredClone(args.p_costing)};
      }
      return {data:null};
    },from:table=>({
      select:()=>{
        if(table==='ks_hsc_baseplate_costing')return {eq:()=>({maybeSingle:async()=>({data:null})})};
        const rows=enginePriceFixture[table]||[];
        if(table==='ks_hsc_price_overrides'){
          const query={order:()=>query,range:async(start,end)=>({data:rows.slice(start,end+1)})};
          return query;
        }
        return Promise.resolve({data:rows});
      },


      upsert:async payload=>{
        const rows=enginePriceFixture[table];
        for(const row of Array.isArray(payload)?payload:[payload]){
          const i=rows.findIndex(existing=>row.tank_size?existing.tank_size===row.tank_size:
            row.voltage?existing.voltage===row.voltage:existing.product_id===row.product_id&&existing.currency===row.currency&&existing.material===row.material);
          if(i<0)rows.push(row);else rows[i]=row;
        }
        return {};
      }})})};
    await KeySuiteEngine.load();
    window.priceCustomer=c;
  });
  for(const file of ['iso-products-v50011.js','v40205-motor-baseplate-data.js','v40205-motor-baseplate.js'])
    await page.addScriptTag({url:origin+'/'+file});
  

  await page.evaluate(async()=>{
    window.KeySuiteV40001={state:{brands:[{id:'BGR',brand_name:'B.G.Reich'}]},defaultPricingBrand:()=> 'BGR',brandContext:()=>({id:'BGR',name:'B.G.Reich'})};
    window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
    KeySuiteApp.ensureQuotationPricingContext=()=>true;
    KeySuiteApp.canEditQuotation=()=>true;
    enginePriceFixture.ks_baseplate_tank_prices=['S','M','L','XL','XXL'].map((tank_size,i)=>({tank_size,price:100+100*i,rarity:'many'}));
    await KeySuiteEngine.load();KeySuiteBaseplate.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    const driver=KeySuiteEngine.makeItem('engine-bwc-4n60e',{associated_pump_brand_id:null});
    if(!driver)throw Error('Fixture engine unavailable');
    const added=await KeySuiteAssembly.addItem(driver,{type:'pumpset',section:'motor'});if(!added)throw Error('Engine route rejected');
    KeySuiteApp.showPage('productBaseplate');KeySuiteBaseplate.pageShown('productBaseplate');
  });
  await page.locator('#productBaseplateEsButton').click();
  await page.locator('#productBaseplateEsSeries').selectOption('65');
  await page.locator('#productBaseplateEsModel').selectOption('65-26');
  await page.locator('#productBaseplateEngine').check();
  await page.locator('#productBaseplateEngineRpm').selectOption('3000');
  await page.locator('#productBaseplateEngineHp').selectOption('60');
  await page.locator('#productBaseplateEngineTank').selectOption('M');
  await page.locator('#productBaseplateAssembly').click();
  await page.locator('.assembly-engine-tank-size').waitFor();
  const snapshot=()=>page.evaluate(()=>{
    const d=KeySuiteAssembly.getCurrentDraft(),b=d.items.find(i=>i.section==='baseplate');
    return {size:b.baseplateData.tankSize,override:b.baseplateData.tankSizeOverride,price:b.unitPrice,tank:b.baseplateData.tankPrice,fabrication:b.baseplateData.fabricationCost,total:KeySuiteAssembly.auditBomPricing(d).total,
      cfg:b.pricingSource.configuration};
  });
  let first=await snapshot();assert.equal(first.size,'M');assert.equal(first.tank,200);
  for(const [size,amount] of [['S',100],['L',300],['XL',400],['XXL',500],['M',200]]){
    await page.locator('.assembly-engine-tank-size').selectOption(size);
    const next=await snapshot();assert.equal(next.size,size);assert.equal(next.override,size);assert.equal(next.tank,amount);
    assert.equal(next.fabrication,first.fabrication);
    assert.equal(next.price,await page.evaluate(cfg=>KeySuitePricing.findBaseplatePrice(cfg,{pricingMode:'assembly',customer:priceCustomer}).calc.finalPrice,next.cfg));
    if(size==='M')assert.equal(next.total,first.total);else assert.notEqual(next.total,first.total);
  }
  await page.locator('.assembly-engine-tank-size').selectOption('XL');
  await page.waitForFunction(()=>assemblyFixture[0]?.items?.some(i=>i.baseplateData?.tankSizeOverride==='XL'));
  const saved=await snapshot();
  await page.evaluate(()=>KeySuiteAssembly.open('pumpset'));
  await page.locator('.assembly-engine-tank-size').waitFor();assert.equal(await page.locator('.assembly-engine-tank-size').inputValue(),'XL');
  const reopened=await snapshot();assert.equal(reopened.total,saved.total);assert.equal(reopened.tank,400);assert.equal(reopened.cfg.tankPrice,400);
  const spacing=await page.locator('.engine-tank-option').evaluate(e=>parseFloat(getComputedStyle(e).marginBottom));assert.equal(spacing,12);
  if(out)await page.screenshot({path:path.join(out,'engine-tank-assembly.png'),fullPage:false});
  console.log('PASS manual engine/baseplate partial Assembly: all 5 tank values select, cost and consolidated total recalculate once, XL persists after reopen, 12px spacing',JSON.stringify({first,saved,reopened,spacing}));
  await page.evaluate(async()=>{
    KeySuiteAssembly.resetForNewQuotation();
    KEYSUITE_SECURE_DATA.motorProducts=[{id:'fixture-30-4',hp:30,pole:4,efficiencyClass:'IE3'},{id:'fixture-40-4',hp:40,pole:4,efficiencyClass:'IE3'}];
    const pump={model:'ES 65-26',description:'B.G.Reich End Suction Pump Model: ES 65-26\nSuction & Discharge: DN80 x DN65\nPump Material: CI / SS / SS / Mech Seal',qty:1,unitPrice:10000,productFamily:'ES',
      pumpData:{product:'ES',base_model:'65-26',model:'65-26',shaft_mm:32},
      pricingSource:{product_family:'ES',product_id:'ES 65-26',material:'CI / SS / SS',variant:'CI / SS / SS',source_currency:'MYR',source_price:8000,base_myr:8000,margin:.2,before_fuel:10000,unrounded_price:10000,calculated_price:10000}};
    if(!await KeySuiteAssembly.addItem(pump,{type:'pumpset',section:'pump'}))throw Error('Pump route failed');
    KeySuiteApp.showPage('productBaseplate');KeySuiteBaseplate.pageShown('productBaseplate');
  });
  await page.locator('#productBaseplateEsButton').click();
  await page.locator('#productBaseplateEngine').uncheck().catch(()=>{});
  await page.locator('#productBaseplateEsSeries').selectOption('65');
  await page.locator('#productBaseplateEsModel').selectOption('65-26');
  await page.locator('#productBaseplateEsPole').selectOption('4');
  await page.locator('#productBaseplateEsMotorHp').selectOption('30');
  const product=await page.evaluate(()=>{const config=KeySuiteBaseplate.getProductConfiguration();const found=KeySuitePricing.findBaseplatePrice(config,{pricingMode:'assembly',customer:priceCustomer});return {config,price:found.calc.finalPrice}});
  await page.locator('#productBaseplateAssembly').click();
  await page.locator('#intendedMotorHp').waitFor();
  assert.equal(await page.locator('#intendedMotorHp').inputValue(),'30');assert.equal(await page.locator('#intendedMotorPole').inputValue(),'4');
  const partial=()=>page.evaluate(()=>{const d=KeySuiteAssembly.getCurrentDraft(),base=d.items.find(i=>i.section==='baseplate'),pump=d.items.find(i=>i.section==='pump');return {model:d.model_item,description:d.description,base:base.baseplateData,price:base.unitPrice,motorCharge:d.items.filter(i=>i.section==='motor').length,motorGeometry:pump.pumpData?.motor_detail}});
  const initial=await partial();assert.equal(initial.price,product.price);assert.equal(initial.motorCharge,0);
  await page.locator('#intendedMotorHp').selectOption('40');
  const revised=await partial();assert.equal(revised.motorCharge,0);assert.match(revised.description,/Baseplate for 40HP 4Pole Motor/);assert(revised.motorGeometry);
  assert.equal(Number(revised.base.referenceMotor.hp),40);
  console.log('PASS customer-supplied motor HP/Pole reference, actual ES dimensions, Product/Assembly baseplate price parity and no motor charge',JSON.stringify({initialPrice:initial.price,newPrice:revised.price,initialFrame:initial.base.frame,newFrame:revised.base.frame}));

}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
   const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:960}});
   await ctx.route('**/*',route=>{
     const uri=new URL(route.request().url()),file=path.resolve(root,'.'+uri.pathname);
     if(uri.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
     return uri.pathname==='/index.html'?route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')}):route.fulfill({path:file});
   });
   await productTests(await ctx.newPage());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
