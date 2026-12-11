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
  for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','commercial-duty-v50116.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','motor.js','coupling.js','hsc-data.js','hsc-geometry.js','configuration-price-grid.js','costing-hold.js','baseplate.js','assembly.js','engine-catalogue.js','engine.js','quotation-templates.js'])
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
    enginePriceFixture.ks_baseplate_tank_prices=[['S',500],['M',800],['L',1200],['XL',1500],['XXL',1800]].map(([tank_size,price])=>({tank_size,price,rarity:'fixed'}));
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
  let first=await snapshot();assert.equal(first.size,'M');assert.equal(first.tank,800);
  for(const [size,amount] of [['S',500],['L',1200],['M',800],['XL',1500],['XXL',1800],['M',800]]){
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
  const reopened=await snapshot();assert.equal(reopened.total,saved.total);assert.equal(reopened.tank,1500);assert.equal(reopened.cfg.tankPrice,1500);
  const spacing=await page.locator('.engine-tank-option').evaluate(e=>e.nextElementSibling.getBoundingClientRect().top-e.getBoundingClientRect().bottom);assert.equal(spacing,12);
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
  await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
  // Real key entry, not fill('30.5'), exercises the decimal point transitional state.
  await page.locator('#assemblyDisplayCapacity').check();
  const flow=page.locator('#assemblyCapacityValue'),head=page.locator('#assemblyHeadValue');
  await flow.fill('');await flow.pressSequentially('30.');assert.equal(await flow.inputValue(),'30.');
  await flow.pressSequentially('5');await head.fill('');await head.pressSequentially('0.125');
  assert.equal(await flow.inputValue(),'30.5');assert.equal(await head.inputValue(),'0.125');
  await page.locator('#assemblyCapacityUnit').selectOption('L/s');
  await page.locator('#assemblyHeadUnit').selectOption('bar');
  assert.equal(await flow.inputValue(),'30.5');assert.equal(await head.inputValue(),'0.125');
  assert.match(await page.locator('#assemblyDescription').inputValue(),/^Capacity: 30.5 L\/s @ 0.125 bar/);
  await page.locator('#assemblyDisplayCapacity').uncheck();assert.equal(await flow.inputValue(),'30.5');
  await page.locator('#assemblyDisplayCapacity').check();
  assert.match(await page.locator('#assemblyModelItem').inputValue(),/ -- 30.5 L\/s @ 0.125 bar$/);
  console.log('PASS Pumpset decimal key entry, independent units, untick/retick, description and model caption');
  // Automatic engine-driven baseplate, distinct from the manually selected Product baseplate.
  const autoAdded=await page.evaluate(async()=>{
    KeySuiteAssembly.resetForNewQuotation();
    const pump={model:'ES 65-26',description:'B.G.Reich End Suction Pump Model: ES 65-26',qty:1,unitPrice:10000,productFamily:'ES',pumpData:{product:'ES',base_model:'65-26',model:'65-26',shaft_mm:32,pole:2},pricingSource:{product_family:'ES',product_id:'ES 65-26',material:'CI / SS / SS',source_currency:'MYR',source_price:8000,calculated_price:10000}};
    if(!await KeySuiteAssembly.addItem(pump,{type:'pumpset',section:'pump'}))return false;
    const driver=KeySuiteEngine.makeItem('engine-bwc-4n60e',{associated_pump_brand_id:null});
    return KeySuiteAssembly.addItem(driver,{type:'pumpset',section:'motor'});
  });
  assert(autoAdded);
  const autoBase=await page.evaluate(()=>KeySuiteAssembly.getCurrentDraft().items.find(i=>i.section==='baseplate'));assert(autoBase?.baseplateData?.autoSized);
  await page.locator('.assembly-engine-tank-size').selectOption('L');const autoL=await snapshot();
  await page.locator('.assembly-engine-tank-size').selectOption('M');const autoM=await snapshot();
  await page.locator('.assembly-engine-tank-size').selectOption('XL');const autoXL=await snapshot();
  assert.equal(autoL.tank,1200);assert.equal(autoM.tank,800);assert.equal(autoXL.tank,1500);assert.equal(autoXL.fabrication,autoM.fabrication);
  assert.equal(autoXL.price,await page.evaluate(cfg=>KeySuitePricing.findBaseplatePrice(cfg,{pricingMode:'assembly',customer:priceCustomer}).calc.finalPrice,autoXL.cfg));
  await page.waitForFunction(()=>assemblyFixture[0]?.items?.some(i=>i.baseplateData?.tankSizeOverride==='XL'));
  await page.evaluate(()=>KeySuiteAssembly.open('pumpset'));assert.equal((await snapshot()).override,'XL');assert.equal((await snapshot()).total,autoXL.total);
  console.log('PASS automatically sized engine-driven ES Pumpset baseplate, L→M→XL, actual price and consolidated total, persisted override');
  // Exercise the real System producer, quotation insertion, BOM-derived tank wording.
  const added=await page.evaluate(async()=>{
    quotationReferenceAllocated=true;setQuoteItems([]);
    const src={product_family:'MANUAL',manual_override:true,source_currency:'MYR',source_price:4000,calculated_price:4000,carried_final_price:true};
    const pump={model:'CHC 32-3',description:'B.G.Reich Vertical Multistage Pump Model: CHC 32-3\nc/w\t7.5HP 2Pole IE3 Motor (415V / 3Ph / 50Hz)\nSuction & Discharge: DN65 x DN65\nMaterial: SS304 (Cast Iron Connection) / Mechanical Seal',qty:1,unitPrice:4000,pumpData:{raw_flow_text:'30.25',raw_head_text:'0.125',flow_unit:'lps',head_unit:'bar'},pricingSource:src};
    const result=await KeySuiteAssembly.addItem(pump,{type:'system',section:'pumpset'});
    return {result,d:KeySuiteAssembly.getCurrentDraft()};
  });
  assert(added.result,JSON.stringify(added));assert(added.d.display_capacity);assert.equal(added.d.capacity_value,'30.25');assert.equal(added.d.head_value,'0.125');
  const sf=page.locator('#assemblyCapacityValue'),sh=page.locator('#assemblyHeadValue');
  await sf.fill('');await sf.pressSequentially('30.');assert.equal(await sf.inputValue(),'30.');await sf.pressSequentially('25');
  await sh.fill('');await sh.pressSequentially('0.');assert.equal(await sh.inputValue(),'0.');await sh.pressSequentially('125');
  await page.locator('#assemblyCapacityUnit').selectOption('L/min');assert.equal(await sf.inputValue(),'30.25');
  await page.locator('#assemblyCapacityUnit').selectOption('L/s');await page.locator('#assemblyHeadUnit').selectOption('Mtr');assert.equal(await sh.inputValue(),'0.125');await page.locator('#assemblyHeadUnit').selectOption('bar');
  const rowGeometry=await page.locator('#assemblyCapacityRow').evaluate(r=>[...r.querySelectorAll('label,input,select,.capacity-at')].filter(e=>e.getBoundingClientRect().height>0).map(e=>{let b=e.getBoundingClientRect();return b.top+b.height/2}));
  assert(Math.max(...rowGeometry)-Math.min(...rowGeometry)<3,JSON.stringify(rowGeometry));
  await page.locator('#assemblyModelItem').fill('Custom System');
  for(const [model,sizeLitres,pressureBar,qty,approved] of [['GWS A',100,16,1,true],['GWS B',200,10,2,false],['GWS C',300,16,1,undefined]]){
    const ok=await page.evaluate(async({model,sizeLitres,pressureBar,qty,approved})=>KeySuiteAssembly.addItem({model,description:model,qty,unitPrice:500,tankData:{sizeLitres,pressureBar,jkkpApproved:approved},pricingSource:{product_family:'MANUAL',manual_override:true,source_currency:'MYR',source_price:500,calculated_price:500,carried_final_price:true}},{type:'system',section:'tank'}),{model,sizeLitres,pressureBar,qty,approved});
    assert(ok);
  }
  const system=await page.evaluate(()=>KeySuiteAssembly.getCurrentDraft());
  assert.match(system.description,/^Capacity: 30.25 L\/s @ 0.125 bar/);
  assert.match(system.description,/100 litres \(16 bar\) jkkp approved tank @ 1 unit/);
  assert.match(system.description,/200 litres \(10 bar\) non-jkkp approved tank @ 2 units/);
  assert.match(system.description,/300 litres \(16 bar\) non-jkkp approved tank @ 1 unit/);
  assert(!/GWS [ABC]/.test(system.description));
  await page.evaluate(()=>KeySuiteAssembly.toQuotation());
  await page.waitForFunction(()=>getQuoteItems().some(i=>i.model.includes('Custom System')),{},{timeout:5000});
  const item=await page.evaluate(()=>getQuoteItems().find(i=>i.model.includes('Custom System')));
  const quoteRow=page.locator('.quote-item').first();assert.equal(await quoteRow.locator('.item-model').inputValue(),'Custom System -- 30.25 L/s @ 0.125 bar');
  assert.equal(item.model,'Custom System'); // storage separates base model and capacity
  assert(item.displayCapacity);assert.equal(item.capacityValue,'30.25');assert.equal(item.headValue,'0.125');
  assert.match(item.description,/^Capacity: 30.25 L\/s @ 0.125 bar/);
  assert.match(item.description,/non-jkkp approved tank @ 2 units/);
  assert.equal((item.description.match(/^Capacity:/gm)||[]).length,1);
  await page.evaluate(()=>{const items=JSON.parse(JSON.stringify(getQuoteItems()));setQuoteItems(items);setAllItemsCollapsed(false)});
  assert.equal(await quoteRow.locator('.item-model').inputValue(),'Custom System -- 30.25 L/s @ 0.125 bar');
  const toggle=quoteRow.locator('.item-display-capacity');await toggle.uncheck();assert.equal(await quoteRow.locator('.item-model').inputValue(),'Custom System');await toggle.check();assert.equal(await quoteRow.locator('.item-model').inputValue(),'Custom System -- 30.25 L/s @ 0.125 bar');
  await quoteRow.locator('.duplicate-quote-item').click();
  assert.equal(await page.locator('.quote-item').nth(1).locator('.item-model').inputValue(),'Custom System -- 30.25 L/s @ 0.125 bar');
  await quoteRow.locator('.copy-quote-item').click();await page.locator('#pasteQuoteItem').click();
  assert.equal(await page.locator('.quote-item').last().locator('.item-model').inputValue(),'Custom System -- 30.25 L/s @ 0.125 bar');
  assert.match(await page.locator('.quote-item').last().locator('.item-description').inputValue(),/300 litres \(16 bar\) non-jkkp approved tank/);
  console.log('PASS real System to Quotation, raw values, custom model, all three tank statuses, plural quantity, exact reopen and retick');
  if(out)await page.screenshot({path:path.join(out,'system-quotation-transfer.png')});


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
