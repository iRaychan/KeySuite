'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const { chromium }=require('playwright');
const { JSDOM }=require('jsdom');
const root=path.resolve(__dirname,'..');
const output=process.env.KEYSUITE_TEST_OUTPUT;
const origin='https://release.test';
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

async function pricing(){
  const {window:w}=new JSDOM(read('index.html'),{url:origin,runScripts:'outside-only',pretendToBeVisual:true});
  try{
    const customer={id:'c1',company:'CR Fixture',pricingCategoryId:'cat',distanceKm:35};
    const rule={currencies:['USD','RMB','MYR','STOCK'],margin:.2};
    const category={id:'cat',productRules:{CR:{...rule},MOTOR:{...rule}}};
    const pump={id:'pump',model:'CR 32-10',pricesByCurrency:{USD:{CRN:1000},RMB:{CRN:3500},MYR:{CRN:5000}}};
    const motor=(hp,kw,efficiencyClass,priceMyr)=>({id:hp+'-'+efficiencyClass,model:hp+' '+efficiencyClass,hp,kw,pole:2,efficiencyClass,priceMyr});
    const motors=[motor(30,22,'IE3',1400),motor(30,22,'IE2',1300),motor(20,15,'IE3',1000),motor(20,15,'IE2',900)];
    const data={categories:[category],crProducts:[pump],motorProducts:motors,fuel_price:3.10,fuel_base_price:2,
      customerPricingRows:[{customerId:customer.id,commission:.04,setDiscount:.06,finalDiscount:.03}]};
    w.KEYSUITE_SECURE_DATA=data;
    w.KeySuiteApp={getCustomers:()=>[customer],getPricingCustomer:()=>customer};
    w.KeySuiteStockCost={lookup:(family,variant)=>family==='CR'&&variant==='CRN'?{cost:6700,available:3}:null,notice:()=>{}};
    w.KeySuiteV391={customerBrandMargin:(_,brand)=>brand==='mapped'?.12:0};
    for(const file of ['product-family-registry-v50047.js','component-prices-v50011.js','pricing.js'])w.eval(read(file));
    w.KeySuiteComponents.loadForTest([{family:'CR',kind:'oring',size_group:'32_90',material:'Viton',price_myr:0}]);
    const api=w.KeySuitePricing;
    api.init(data,{role:'owner'});
    const opts=(hp,eff,pricingMode)=>({customer,category,material:'CRN',pricingMode,v391_brand_id:'mapped',motor_hp:hp,motor_kw:hp===30?22:15,
      motor_efficiency_class:eff,cr_motor:{includedHp:30,includedKw:22}});
    const price=(hp,eff,mode)=>api.findCrPrice('CRN 32-10',opts(hp,eff,mode));
    for(const mode of ['quotation','assembly']){
      const original=price(30,'IE3',mode);
      assert.equal(original.calc.sourceCurrency,'STOCK');
      assert.equal(original.calc.brandMargin,.12);
      assert.equal(original.calc.commission,.04);
      assert.equal(original.calc.setDiscount,mode==='quotation'?.06:0);
      assert.equal(original.calc.finalDiscount,.03);
      assert(original.calc.fuelCharge>0);
      for(const eff of ['IE3','IE2']){
        const changed=price(20,eff,mode),trace=changed.calc.motorReplacement;
        assert.equal(changed.material,'CRN');
        assert.equal(changed.calc.sourcePrice,original.calc.sourcePrice);
        assert.equal(trace.includedMotorId,'30-IE3');
        assert.equal(trace.replacementMotorId,'20-'+eff);
        assert.equal(changed.calc.adjustedBase,original.calc.baseMyr-trace.includedMotorRawPriceMyr+trace.replacementMotorRawPriceMyr);
        assert.equal(changed.calc.finalPrice,Math.ceil((changed.calc.beforeFuel+changed.calc.fuelCharge-1e-9)/10)*10);
        assert.equal(api.repriceSource(api.sourceSnapshot(changed),mode,{customer,category}).calc.finalPrice,changed.calc.finalPrice);
      }
      const afterHp=price(20,'IE3',mode);
      const hpFirst=price(20,'IE2',mode);
      price(30,'IE2',mode);
      const effFirst=price(20,'IE2',mode);
      assert.equal(hpFirst.calc.finalPrice,effFirst.calc.finalPrice);
      assert.equal(price(30,'IE3',mode).calc.finalPrice,original.calc.finalPrice);
      assert.equal(afterHp.calc.motorReplacement.includedMotorHp,30);
      assert.match(api.crDescription('CRN 32-10',{},opts(20,'IE2',mode)),/20HP 2Pole IE2/);
    }
    for(const currency of ['USD','RMB','MYR','STOCK']){
      category.productRules.CR.currencies=[currency];
      const result=price(20,'IE3','quotation');
      assert.equal(result.calc.sourceCurrency,currency);
      assert.equal(result.calc.motorReplacement.includedMotorId,'30-IE3');
    }
    const zero=api.findCrPrice('CRN 32-10',{...opts(20,'IE3','quotation'),v391_brand_id:'explicit-zero'});
    assert.equal(zero.calc.brandMargin,0);
    assert.equal(zero.calc.pricingBrandId,'explicit-zero');
    console.log('PASS CR IE3/IE2 30→20 HP, all four price sources, customer factors, 0% and nonzero Brand Margin, repricing and CRN description.');

    w.eval(read('app.js'));
    const routeItems=[];
    Object.assign(w.KeySuiteApp,{ensureQuotationPricingContext:()=>true,getCustomers:()=>[customer],getPricingCustomer:()=>customer,
      addExternalQuoteItem:item=>routeItems.push(item),showPage:()=>{}});
    w.KeySuiteAssembly={addItem:item=>routeItems.push(item)};
    w.KeySuiteManualPrice={offer:(_item,reason)=>assert.fail(reason)};
    w.KeySuiteAuth={getSession:()=>({user:{id:'qa',email:'qa@release.test'}})};
    w.KEYSUITE_ACCESS={role:'owner',company_id:'fixture',email:'qa@release.test'};
    w.KeySuitePermissions={can:()=>true,level:()=> 'full'};
    w.structuredClone=structuredClone;
    w.eval(read('commercial-identity.js'));
    w.eval(read('cr-product.js'));
    const selection={...opts(20,'IE2','quotation'),model:pump.model,base_model:pump.model,family:'CR',display_model:'CRN 32-10 (-1)',
      keysuite_material:'CRN',connection:'DN65',impeller_reduction:1,
      commercialIdentity:{version:3,brandSelection:'named',brandId:'mapped',brand:'Fixture Brand',series:'CRN',model:'CRN 32-10 (-1)'},
      export_state:{models:[{model:pump.model}],manualMotorHp:20}};
    for(const mode of ['quotation','assembly'])w.KeySuiteCRProduct.routeSelection(selection,mode);
    assert.equal(routeItems.length,2);
    for(const item of routeItems){
      assert.equal(item.model,'CRN 32-10 (-1)');
      assert.match(item.description,/Fixture Brand Vertical Multistage Pump Model: CRN 32-10 \(-1\)/);
      assert.match(item.description,/20HP 2Pole IE2/);
      assert.equal(item.pumpData.export_state.manualMotorHp,20);
      assert.equal(item.pricingSource.motor_replacement.replacementMotorId,'20-IE2');
    }
    const row=w.quoteItemRow(routeItems[0],{restored:true});
    const saved=JSON.parse(JSON.stringify(w.completeQuoteItemData(row)));
    assert.equal(saved.unitPrice,routeItems[0].unitPrice);
    assert.equal(saved.pumpData.export_state.manualMotorHp,20);
    assert(w.copyQuoteItemToClipboard(saved));
    const copied=w.readQuoteItemClipboard();
    assert.deepEqual(JSON.parse(JSON.stringify(copied)),saved);
    row.querySelector('.duplicate-quote-item').click();
    const clone=[...w.document.querySelectorAll('.quote-item')].at(-1);
    assert.notEqual(clone,row);
    assert.equal(w.completeQuoteItemData(clone).pumpData.export_state.manualMotorHp,20);
    const [bom]=api.flattenAssemblyItems([routeItems[1]],1,[],true);
    const repricedBom=api.repriceAssemblyLeaf(bom,'quotation',{customer,category});
    assert.equal(repricedBom.calc.motorReplacement.replacementMotorId,'20-IE2');
    assert.equal(repricedBom.calc.motorReplacement.includedMotorId,'30-IE3');
    assert.equal(repricedBom.calc.brandMargin,.12);
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    w.MutationObserver=class {observe(){}};
    w.eval(read('costing-audit-v50032.js'));
    const auditItem=w.KeySuiteCostingAudit.selectionItem(selection);
    assert.equal(auditItem.pricingSource.motor_replacement.replacementMotorId,'20-IE2');
    await w.KeySuiteCostingAudit.open(auditItem);
    const audit=w.document.querySelector('#costingAuditBody').textContent;
    assert.match(audit,/Included motor: 30 IE3 · 30 HP \/ 22 kW/);
    assert.match(audit,/Replacement motor: 20 IE2 · 20 HP \/ 15 kW/);
    console.log('PASS actual CR route to quotation and assembly, BOM repricing, quote item JSON, clipboard, Clone and Costing Audit.');
  }finally{w.close();}
}

async function main(){
  await pricing();
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const session=await browser.newContext({serviceWorkers:'block',viewport:{width:1220,height:1000}});
    const reports=new Map();
    await session.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(reports.has(url.pathname))return route.fulfill({body:reports.get(url.pathname),contentType:'text/html'});
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      return route.fulfill({path:file});
    });
    await session.addInitScript(()=>{window.print=()=>{window.testPrintReady=true;};});
    const curve=await session.newPage(),errors=[];
    curve.on('pageerror',error=>errors.push(error.message));
    const payload=()=>curve.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());
    async function send(type,body={}){
      await curve.evaluate(message=>window.postMessage(message,location.origin),{type,...body});
    }
    async function open(model,options={}){
      await send('KEYSUITE_PRODUCT_MODEL',{model,options,action:'view'});
      await curve.waitForFunction(model=>window.__KEYSUITE_CURRENT_SELECTION()?.cr_motor?.masterModel===model||window.__KEYSUITE_CURRENT_SELECTION()?.chc_g1_motor?.masterModel===model,model);
    }
    const dims=(p,field='cr_motor')=>{const {b1,b2,height,weight}=p[field].dimensions;return [b1,b2,height,weight];};
    async function report(name,expected,restore){
      await curve.evaluate(()=>{window.testReport=null;window.KeySuiteTechnicalPdf={openReport:(_,html)=>window.testReport=html};});
      if(restore)await send('KEYSUITE_EXPORT_DATASHEET',{payload:restore,filename:name+'.pdf'});
      else await curve.evaluate(name=>exportPDF(name+'.pdf'),name);
      await curve.waitForFunction(()=>window.testReport);
      const result=await curve.evaluate(()=>{
        const doc=new DOMParser().parseFromString(window.testReport,'text/html');
        const page3=doc.querySelector('.dimension-page');
        return {page3:page3.textContent,page2:doc.querySelector('.tech-page').textContent,
          table:[...page3.querySelectorAll('.dimension-grid > div:nth-child(odd),.dimension-weight > div:first-child')].map(x=>x.textContent),
          note:page3.querySelector('.dimension-note').textContent,css:doc.querySelector('style').textContent.match(/ *\.dimension-(?:info|grid|weight|note)[^\n]+/g)};
      });
      assert.deepEqual(result.table,['B1','B2','B1+B2','D1','D2','Weight']);
      assert.equal(result.note,'* Approximate dimension & weight');
      assert.doesNotMatch(result.page3,/\bMotor\b/);
      for(const value of expected)assert(result.page3.replaceAll(',','').includes(value),result.page3);
      assert(result.page2.replaceAll(',','').includes(expected[2]));
      assert(result.page2.replaceAll(',','').includes(expected[3]));
      if(output){
        const route='/selector-cr/report-'+name;
        reports.set(route,await curve.evaluate(()=>window.testReport));
        const print=await session.newPage();
        await print.goto(origin+route);
        await print.waitForFunction(()=>window.testPrintReady,{},{timeout:10000});
        assert(await print.locator('#dimensionDrawingImage').evaluate(x=>x.complete&&x.naturalWidth>0));
        await print.pdf({path:path.join(output,name+'.pdf'),preferCSSPageSize:true,printBackground:true});
        await print.close();
      }
      return result;
    }
    await curve.goto(origin+'/selector-cr/product.html?product=1');
    await open('CR 32-6',{material:'CRN'});
    const hp=curve.locator('#crManualMotorHp');
    const setHp=value=>hp.selectOption(String(value));
    const original=await payload();
    assert.deepEqual(dims(original),[891,448,1339,181]);
    assert.equal(original.motor_hp,15);
    assert.equal(original.keysuite_material,'CRN');
    assert.deepEqual(await hp.locator('option').evaluateAll(nodes=>nodes.map(x=>Number(x.value))),[2,3,4,5.5,7.5,10,15,20,25,30,40]);
    const graph=await curve.locator('.chart-main svg').innerHTML();
    await setHp(10);
    const changed=await payload();
    assert.equal(changed.motor_kw,7.5);
    assert.equal(changed.cr_motor.spec.available,true);
    assert.notEqual(changed.cr_motor.spec.model,original.cr_motor.spec.model);
    assert.deepEqual(dims(changed),[851,390,1241,143]);
    for(const key of ['model','display_model','base_model','head_m','flow_m3h','impeller_full','keysuite_material']){
      assert.equal(changed[key],original[key]);
    }
    assert.equal(await curve.locator('.chart-main svg').innerHTML(),graph);
    await open('CR 32-6',{material:'CRN'});
    assert.equal((await payload()).motor_hp,10);
    await setHp(30);
    const typography=await hp.evaluate(control=>{
      const ie=control.parentElement.lastElementChild;
      const pick=node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect();return [s.fontSize,s.fontWeight,s.color,r.top+r.height/2];};
      return [pick(control),pick(ie)];
    });
    assert.deepEqual(typography[0].slice(0,3),typography[1].slice(0,3));
    assert(Math.abs(typography[0][3]-typography[1][3])<1);
    await setHp(2);
    assert.equal((await payload()).cr_motor.stool,0);
    assert(await hp.evaluate(x=>x.classList.contains('motor-hp-alert')));
    await send('KEYSUITE_PRODUCT_DUTY',{flowM3h:30,headM:1});
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.head_m===1);
    assert(!await hp.evaluate(x=>x.classList.contains('motor-hp-alert')));
    await setHp(10);
    assert.deepEqual(dims(await payload()),dims(changed));
    await curve.locator('#speedInput').fill('55');
    await curve.locator('#speedInput').dispatchEvent('change');
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.frequency_hz===55);
    assert.equal((await payload()).motor_hp,10);
    await curve.locator('#speedInput').fill('50');
    await curve.locator('#speedInput').dispatchEvent('change');
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.frequency_hz===50);
    await setHp(15);
    assert.deepEqual(dims(await payload()),dims(original));
    await setHp(10);
    await curve.locator('#motorEff').selectOption('IE2');
    assert.equal((await payload()).motor_hp,10);
    await curve.locator('.impeller-editor summary').click();
    await curve.locator('.impeller-editor select').first().selectOption('1');
    const reduced=await payload();
    assert.match(reduced.display_model,/\(-1\)/);
    assert.equal(reduced.motor_hp,10);
    const expected=['851 mm','390 mm','1241 mm','143 kG'];
    const crPdf=await report('CR-32-6-custom-IE2',expected);
    assert.match(crPdf.page3,/CRN 32-6 \(-1\)/);
    assert.match(crPdf.page2,/Stainless Steel 316/);
    assert.match(crPdf.page2,/Rated Power\s*10(?:\.0+)?\s*HP\s*\/\s*7\.5/);
    assert.match(crPdf.page2,/IE2/);
    await setHp(15);
    const restored=await report('CR-32-6-reopened',expected,JSON.parse(JSON.stringify(reduced)));
    assert.match(restored.page3,/\(-1\)/);
    await open('CR 95-7');
    assert.equal(await hp.count(),0);
    console.log('PASS CR catalogue/restored dimensions, 10 HP 851/390/1241/143, motor specs, typography, warning, impeller independence and saved PDF JSON.');

    await curve.goto(origin+'/selector-cr/index.html?product=1&enhanced=1');
    await open('CR 32-6',{material:'CRS'});
    await setHp(10);
    assert.equal((await payload()).enhanced,true);
    assert.equal((await payload()).keysuite_material,'CRS');
    assert.deepEqual(dims(await payload()),dims(changed));
    await report('CR-32-6-enhanced',expected);
    console.log('PASS Enhanced CR motor snapshot, material and rendered datasheet.');

    await curve.goto(origin+'/selector-cr/index.html');
    await send('KEYSUITE_DASHBOARD_OPEN_MODEL',{model:'CR 32-6',flowM3h:32,headM:40});
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.model==='CR 32-6');
    const defaultCurve=await payload();
    assert.equal(defaultCurve.cr_catalogue_dimensions.height,1339);
    assert.equal(defaultCurve.cr_catalogue_dimensions.weight,181);
    assert.equal(await hp.count(),0);
    console.log('PASS standard CR Selector remains catalogue-only and snapshots catalogue dimensions.');

    await curve.goto(origin+'/selector-g1/product.html?product=1');
    await open('CHC 12-1');
    const chcHp=curve.locator('#chcManualMotorHp');
    assert.equal(await chcHp.inputValue(),'2');
    assert.equal((await payload()).chc_g1_motor.stool,0);
    await chcHp.selectOption('3');
    assert.equal((await payload()).motor_hp,3);
    await open('CHC 32-9');
    const regular=await report('CHC-32-9-original',['1195 mm','560 mm','1755 mm','230 kG']);
    await curve.locator('.impeller-editor summary').click();
    await curve.locator('.impeller-editor select').first().selectOption('2');
    await chcHp.selectOption('15');
    assert.deepEqual(dims(await payload(),'chc_g1_motor'),[1195,505,1700,202]);
    const custom=await report('CHC-32-9-custom',['1195 mm','505 mm','1700 mm','202 kG']);
    assert.deepEqual(custom.css,regular.css);
    assert.deepEqual(errors,[]);
    console.log('PASS CHC 12 2 HP enabled and both CHC Page 3 tables match the original layout and dynamic Page 2 data.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
