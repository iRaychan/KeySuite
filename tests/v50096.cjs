'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright');
const { JSDOM } = require('jsdom');
const { fixture } = require('./v50093-db.cjs');
const { rpc } = require('./v50051-db.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const base = 'https://release.test';

function priceTests() {
  const dom = new JSDOM(read('index.html'), { url: base, runScripts: 'outside-only' });
  const w = dom.window;
  try {
    const customer = { id: 'c1', pricingCategoryId: 'cat' };
    const rule = { currencies: ['MYR'], margin: .2 };
    const category = { id: 'cat', productRules: { CHC_G1: rule, CHC_G2: rule, MOTOR: rule } };
    const pump = { id: 'pump', model: 'CHC 32-11', pricesByCurrency: { MYR: { CHC: 4000 } } };
    const motor = (hp, efficiencyClass, priceMyr) =>
      ({ id: hp+'-'+efficiencyClass, model: hp+' '+efficiencyClass, hp, pole: 2, efficiencyClass, priceMyr });
    const motors = [motor(30,'IE2',1000), motor(20,'IE2',800), motor(20,'IE3',900), motor(30,'IE3',1200)];
    const data = { categories:[category], chcG1Products:[pump], products:[pump], motorProducts:motors };
    w.KEYSUITE_SECURE_DATA = data;
    w.KeySuiteApp = { getCustomers:()=>[customer], getPricingCustomer:()=>customer };
    for(const file of ['component-prices-v50011.js','pricing.js'])w.eval(read(file));
    const api = w.KeySuitePricing;
    api.init(data, { role:'owner' });
    const price = (hp, efficiency, generation='G1', pricingMode='quotation') => api.findPrice(pump.model, {
      customer, category, generation_code:generation, pricingMode, motor_hp:hp, motor_kw:hp===30?22:15,
      motor_efficiency_class:efficiency, chc_g1_motor:{ customized:hp!==30, originalHp:30, originalKw:22 }
    });
    for (const mode of ['quotation','assembly']) {
      const original = price(30,'IE2','G1',mode);
      const reduced = price(20,'IE2','G1',mode);
      const upgraded = price(20,'IE3','G1',mode);
      for (const [result, expected] of [[reduced, '20-IE2'], [upgraded, '20-IE3']]) {
        const trace = result.calc.motorReplacement;
        assert.equal(trace.includedMotorId, '30-IE2');
        assert.equal(trace.replacementMotorId, expected);
        assert.equal(result.calc.sourcePrice, original.calc.sourcePrice);
        assert.equal(result.calc.adjustedBase,original.calc.baseMyr-trace.includedMotorRawPriceMyr+trace.replacementMotorRawPriceMyr);
        assert.equal(result.calc.finalPrice,Math.ceil((result.calc.beforeFuel+result.calc.fuelCharge-1e-9)/10)*10);
        assert.equal(api.repriceSource(api.sourceSnapshot(result), mode, {customer,category}).calc.finalPrice,result.calc.finalPrice);
      }
      price(30,'IE3','G1',mode);
      assert.equal(price(20,'IE3','G1',mode).calc.finalPrice, upgraded.calc.finalPrice);
      assert.equal(price(30,'IE2','G1',mode).calc.finalPrice, original.calc.finalPrice);
      assert.equal(price(20,'IE3','G2',mode).calc.motorReplacement, undefined);
    }
    console.log('PASS G1 30-to-20 HP package replacement, efficiency changes, saved source repricing and G2 scope in quotation and assembly.');
  } finally { dom.window.close(); }
}

async function main() {
  priceTests();
  const db = await fixture();
  let browser;
  try {
    const call = (action,p={}) => rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
    const stock = await call('state');
    const sample = stock.catalog.find(i=>i.family==='ES'&&i.model==='ES 32-13');
    await call('ledger_receive',{family:'ES',supplier_id:stock.suppliers[0].id,date:'2026-11-29',rows:[
      {item_key:sample.key,location_id:stock.locations[0].id,variant:sample.choices[0].code,quantity:8,unit_cost_myr:55,selections:{}}
    ]});
    const state = await call('state');
    browser = await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
    const context = await browser.newContext({viewport:{width:1050,height:1000},serviceWorkers:'block'});
    const page = await context.newPage();
    const html = read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if(url.origin!==base)return route.abort();
      if(url.pathname==='/test')return route.fulfill({body:html,contentType:'text/html'});
      const file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      await route.fulfill({path:file});
    });
    await page.goto(base+'/test');
    async function mountStock(){
      await page.evaluate(state=>{
        window.mockState=state;
        window.KEYSUITE_ACCESS={company_id:'fixture',role:'owner'};
        window.KeySuitePermissions={level:()=> 'full'};
        window.KeySuiteAuth={getSession:()=>({user:{id:localStorage.getItem('test-user')||'owner'}}),getClient:()=>({
          rpc:async(_,{p_action})=>p_action==='state'?{data:mockState}:{error:{message:'Unexpected write'}}
        })};
        document.querySelector('#loginView').remove();
        document.querySelector('#appView').classList.remove('hidden');
        document.querySelector('#dashboard')?.classList.remove('active');
      },state);
      await page.addStyleTag({content:read('release-v50089.css')+'\n'+read('keystock-v100.css')});
      await page.addScriptTag({content:read('keystock-v100.js')});
      await page.evaluate(async()=>{document.querySelector('#keyStock').classList.add('active');await KeyStock.refresh();});
    }
    await mountStock();
    const panel = id=>page.locator('#'+id);
    const tab = name=>page.locator('[data-tab="'+name+'"]').click();
    const toggle = id=>panel(id).locator('summary').click();
    const open = id=>panel(id).evaluate(node=>node.open);
    const sameRows = id=>panel(id).locator('label').evaluateAll(labels=>labels.every(label=>{
      const field=label.querySelector('input,select');
      const box=label.getBoundingClientRect(),control=field.getBoundingClientRect();
      return control.x>box.x&&Math.abs((control.y+control.height/2)-(box.y+box.height/2))<2;
    }));
    assert.equal(await page.getByText('Existing stock tools',{exact:true}).count(),0);
    await toggle('stockCheckFilter');
    assert(await sameRows('stockCheckFilter'));
    await page.locator('#stockStatus').selectOption('positive');
    await toggle('stockCheckFilter');
    assert(await page.locator('[data-stock-detail]').count()===1);
    await toggle('stockCheckFilter');
    assert.equal(await page.locator('#stockStatus').inputValue(),'positive');
    await page.getByRole('button',{name:'Stock by Location',exact:true}).click();
    await page.locator('#stockLocation').waitFor();
    await page.getByRole('button',{name:'Back to Stock Check'}).click();
    assert(await open('stockCheckFilter'));
    await tab('missing');
    await toggle('stockMissingFilter');
    assert(await sameRows('stockMissingFilter'));
    await page.locator('[data-missing-filter=model]').fill('ES');
    await toggle('stockMissingFilter');
    assert(await page.getByText('Cannibalisation & Restoration',{exact:true}).isVisible());
    await toggle('stockMissingFilter');
    assert.equal(await page.locator('[data-missing-filter=model]').inputValue(),'ES');
    await tab('reservations');
    await toggle('stockReservationFormPanel');
    assert(await sameRows('stockReservationFormPanel'));
    await page.locator('#stockReservationForm [name=reason]').fill('For project');
    await toggle('stockReservationFormPanel');
    assert(await page.getByText('No reservations match this view.').isVisible());
    await toggle('stockReservationFormPanel');
    assert.equal(await page.locator('#stockReservationForm [name=reason]').inputValue(),'For project');
    await tab('receive');
    await toggle('stockReceiptPricelistLink');
    assert(await sameRows('stockReceiptPricelistLink'));
    await tab('history');
    await toggle('stockHistoryFilter');
    assert(await sameRows('stockHistoryFilter'));
    await page.locator('#stockHistoryModel').fill('ES 32-13');
    await page.locator('#stockHistorySerial').fill('unmatched-serial');
    await toggle('stockHistoryFilter');
    assert(await page.getByText('No stock events match these filters.',{exact:true}).isVisible());
    await toggle('stockHistoryFilter');
    assert.equal(await page.locator('#stockHistorySerial').inputValue(),'unmatched-serial');
    await page.locator('#stockHistorySerial').fill('');
    await page.locator('#stockHistorySelection').selectOption(sample.key);
    assert(await page.getByText('Total Purchased',{exact:true}).isVisible());
    const history=page.locator('#stockHistoryResults table');
    assert.deepEqual(await history.locator('th').allTextContents(),['Date','Model','Serial Number','Movement Type','Qty','Reference','Supplier / Customer','Location','Status']);
    assert.equal(await history.locator('tbody tr').count(),1);
    await toggle('stockHistoryFilter');
    assert.equal(await history.locator('tbody tr').count(),1);
    assert(await page.locator('#stockHistoryTime').isVisible());
    await toggle('stockHistoryFilter');
    assert.equal(await page.locator('#stockHistoryModel').inputValue(),'ES 32-13');
    assert.equal(await page.locator('#stockHistorySelection').inputValue(),sample.key);
    await page.getByRole('button',{name:'Opening Balance Records'}).click();
    await page.getByRole('button',{name:'Back to Stock History'}).click();
    assert(await open('stockHistoryFilter'));
    await tab('references');
    await page.getByRole('button',{name:'Stock Item Management'}).click();
    assert(await page.getByText('Manual stock models').isVisible());
    await page.reload();
    await mountStock();
    assert(await open('stockCheckFilter'));
    for (const [name,id] of [['missing','stockMissingFilter'],['reservations','stockReservationFormPanel'],['receive','stockReceiptPricelistLink'],['history','stockHistoryFilter']]) {
      await tab(name);
      assert(await open(id));
    }
    await page.evaluate(async()=>{
      localStorage.setItem('test-user','second');
      window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_READY'));
      await KeyStock.refresh();
    });
    await tab('check');
    assert.equal(await open('stockCheckFilter'),false);
    await tab('missing');
    assert.equal(await open('stockMissingFilter'),false);
    await tab('history');
    assert.equal(await open('stockHistoryFilter'),false);
    await page.evaluate(async()=>{
      localStorage.setItem('test-user','owner');
      window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_READY'));
      await KeyStock.refresh();
    });
    await tab('history');
    assert(await open('stockHistoryFilter'));
    console.log('PASS five KeyStock panels, retained values, history controls/columns/results, reload, account isolation and legacy tools.');

    await page.evaluate(()=>{
      document.querySelector('#keyStock').classList.remove('active');
      document.querySelector('#kvPriceList').classList.add('active');
      window.KeySuiteKVPriceData={models:[{id:'kv01',model:'KV 1-20',motor_kw:.37,
        pricesByCurrency:{RMB:{KVC:123456.78,KV:1000,KVN:1000,KVD:1000,KVSD:1000}},
        rarityByCurrency:{RMB:{KVC:'common',KV:'common',KVN:'common',KVD:'common',KVSD:'common'}}}]};
      window.KeySuiteAuth={getClient:()=>({rpc:async (name,args)=>{window.lastSave={name,args};return {error:null};}})};
    });
    await page.addStyleTag({content:read('v50063-focused-fixes.css')});
    await page.addScriptTag({content:read('kv-pricelist-v50017.js')});
    await page.evaluate(()=>KeySuiteKVPriceList.init({}, {role:'owner'}));
    const order=await page.locator('.kv-five-variant-table thead tr').first().locator('th').allTextContents();
    assert.deepEqual(order,['Model','Motor','Save','KVC','KV','KVN','KVD','KVSD']);
    const rows=page.locator('#kvPriceRows');
    assert.equal(await rows.locator('td').nth(2).locator('button').count(),1);
    assert.equal(await rows.locator('select').count(),5);
    const widths=await rows.locator('td').evaluateAll(cells=>cells.slice(3).map(cell=>cell.clientWidth));
    assert(widths.every((width,i)=>Math.abs(width-widths[i%2])<=1));
    const scroll=(id,value)=>page.locator('#'+id).evaluate((el,n)=>el.scrollLeft=n,value);
    await page.locator('#kvModelTopScroll').waitFor();
    await scroll('kvModelTopScroll',170);
    await page.waitForFunction(()=>document.getElementById('kvModelTableScroll').scrollLeft===170);
    await scroll('kvModelTableScroll',45);
    await page.waitForFunction(()=>document.getElementById('kvModelTopScroll').scrollLeft===45);
    await scroll('kvModelTableScroll',0);
    await rows.locator('[data-kv-price=KVC]').fill('123456.79');
    await rows.locator('[data-kv-rarity=KVC]').selectOption('fixed');
    await rows.getByRole('button',{name:'Save KV 1-20'}).click();
    assert.equal(await page.evaluate(()=>window.lastSave.args.p_price),123456.79);
    assert.equal(await rows.locator('[data-kv-price=KVC]').inputValue(),'123456.79');
    await page.setViewportSize({width:1950,height:1000});
    await page.locator('#kvModelTopScroll').waitFor({state:'hidden'});
    console.log('PASS KV Save position, variant controls, synchronized scrolling, fit at desktop width and save after render.');

    const curve = await context.newPage();
    const errors=[];
    curve.on('pageerror',error=>errors.push(error.message));
    await curve.goto(base+'/selector-g1/product.html?product=1');
    await curve.waitForFunction(()=>typeof window.__KEYSUITE_CURRENT_SELECTION==='function');
    const selectModel=async model=>{
      await curve.evaluate(model=>window.postMessage({type:'KEYSUITE_PRODUCT_MODEL',action:'view',model},location.origin),model);
      await curve.waitForFunction(model=>window.__KEYSUITE_CURRENT_SELECTION()?.model===model,model);
    };
    const payload=()=>curve.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());
    const hp = curve.locator('#chcManualMotorHp');
    const setHp = value=>hp.selectOption(String(value));
    await selectModel('CHC 32-6');
    const original=await payload();
    assert.equal(original.motor_hp,15);
    assert.deepEqual(await hp.locator('option').evaluateAll(x=>x.map(o=>Number(o.value))),[2,3,4,5.5,7.5,10,15,20,25,30,40]);
    const graph=await curve.locator('.chart-main svg').innerHTML();
    await setHp(10);
    const chosen=await payload();
    const dims=x=>{const {b1,b2,height,weight}=x.chc_g1_motor.dimensions;return [b1,b2,height,weight];};
    assert.deepEqual(dims(chosen),[830,390,1220,143]);
    assert.equal(chosen.motor_kw,7.5);
    assert.notEqual(chosen.chc_g1_motor.spec.model,original.chc_g1_motor.spec.model);
    assert.equal(await curve.locator('.chart-main svg').innerHTML(),graph);
    assert.equal(chosen.flow_m3h,original.flow_m3h);
    assert.equal(chosen.head_m,original.head_m);
    assert.equal(chosen.impeller_full,original.impeller_full);
    await setHp(20);
    const typography=await hp.evaluate(select=>{
      const ie=select.parentElement.lastElementChild;
      const read=node=>{const s=getComputedStyle(node);return [s.fontSize,s.fontWeight,s.color];};
      const center=node=>{const r=node.getBoundingClientRect();return r.top+r.height/2;};
      return [read(select),read(ie),Math.abs(center(select)-center(ie))];
    });
    assert.deepEqual(typography[0],typography[1]);
    assert(typography[2]<1);
    await setHp(2); assert.equal((await payload()).chc_g1_motor.stool,0);
    assert.equal(await hp.evaluate(x=>x.classList.contains('motor-hp-alert')),true);
    await setHp(20);
    assert.equal(await hp.evaluate(x=>x.classList.contains('motor-hp-alert')),false);
    await setHp(10); assert.deepEqual(dims(await payload()),dims(chosen));
    await setHp(15); assert.deepEqual(dims(await payload()),dims(original));
    await selectModel('CHC 32-9');
    await curve.locator('.impeller-editor summary').click();
    await curve.locator('.impeller-editor select').first().selectOption('1');
    await setHp(20);
    const reduced=await payload();
    assert.equal(reduced.display_model,'CHC 32-9 (-1)');
    assert.equal(reduced.hydraulic_equivalent,'CHC 32-8');
    assert.equal(reduced.base_model,'CHC 32-9');
    assert.deepEqual(dims(reduced),[1195,505,1700,210]);
    await curve.locator('#motorEff').selectOption('IE3');
    assert.equal((await payload()).motor_hp,20);
    await curve.evaluate(()=>window.postMessage({type:'KEYSUITE_PRODUCT_DUTY',flowM3h:30,headM:40},location.origin));
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.head_m===40);
    assert.equal((await payload()).motor_hp,20);
    await curve.evaluate(()=>{window.KeySuiteTechnicalPdf={openReport:(_,html)=>window.testReport=html};});
    await curve.evaluate(()=>exportPDF('CHC Test.pdf'));
    const page3=await curve.evaluate(()=>new DOMParser().parseFromString(window.testReport,'text/html').querySelector('.dimension-page').textContent);
    assert.match(page3,/B1\s*1[,]?195 mm\s*B2\s*505 mm\s*B1\+B2\s*1[,]?700 mm/);
    assert.match(page3,/210 kG/);
    if(process.env.KEYSUITE_TEST_REPORT_PDF){
      const printPage=await context.newPage();
      await printPage.evaluate(()=>window.print=()=>{});
      const report=await curve.evaluate(()=>window.testReport);
      await printPage.setContent(report.replace('<head>','<head><base href="'+base+'/selector-g1/">'),{waitUntil:'load'});
      await printPage.evaluate(async()=>{await document.fonts.ready;});
      await printPage.pdf({path:process.env.KEYSUITE_TEST_REPORT_PDF,preferCSSPageSize:true,printBackground:true});
      await printPage.close();
    }
    await selectModel('CHC 12-1');
    assert.equal(await hp.inputValue(),'2');
    assert.equal((await payload()).motor_hp,2);
    await curve.evaluate(saved=>window.postMessage({type:'KEYSUITE_EXPORT_DATASHEET',payload:saved,filename:'Reopened.pdf'},location.origin),reduced);
    await curve.waitForFunction(()=>window.testReport.includes('Reopened.pdf'));
    assert.match(await curve.evaluate(()=>new DOMParser().parseFromString(window.testReport,'text/html').querySelector('.dimension-page').textContent),/1[,]?700 mm/);
    assert.deepEqual(errors,[]);
    console.log('PASS CHC workbook example, HP/efficiency/dimension updates, hydraulic independence, reduced model, warning styling, Page 3 and reopened snapshot.');
  } finally {
    await browser?.close();
    await db.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
