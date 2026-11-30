'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const output=process.env.KEYSUITE_TEST_OUTPUT;
const origin='https://release.test';
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/src="[^"]+"(?=[^>]*title="KeySelector)/g,'src="about:blank"');

async function main(){
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1350,height:1000}});
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/qa')return route.fulfill({body:html,contentType:'text/html'});
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      return route.fulfill({path:file});
    });
    const curve=await context.newPage(),errors=[];
    curve.on('pageerror',error=>errors.push(error.message));
    await curve.goto(origin+'/selector/product.html?product=1');
    const send=(type,data)=>curve.evaluate(msg=>window.postMessage(msg,location.origin),{type,...data});
    const equipment=()=>curve.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION()?.chc_g2_motor);
    await send('KEYSUITE_PRODUCT_MODEL',{model:'CHC 32-60',action:'view'});
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.chc_g2_motor?.masterModel==='CHC 32-60');
    const original=await equipment(),hp=curve.locator('#chcManualMotorHp'),chart=await curve.locator('.chart-main svg').innerHTML();
    assert.equal(original.motor.hp,15);
    await hp.selectOption('10');
    const selected=await equipment();
    assert.deepEqual([selected.dimensions.b1,selected.dimensions.b2,selected.dimensions.height,selected.dimensions.weight],[855,435,1290,147]);
    assert.equal(selected.motor.kw,7.5);
    assert.equal(selected.spec.available,true);
    assert.equal(await curve.locator('.chart-main svg').innerHTML(),chart);
    await hp.selectOption('15');
    assert.deepEqual((await equipment()).dimensions,original.dimensions);
    await hp.selectOption('10');
    await curve.evaluate(()=>{window.KeySuiteTechnicalPdf={openReport:(_,report)=>window.qaReport=report};exportPDF('G2 sample.pdf');});
    await curve.waitForFunction(()=>window.qaReport);
    const g2Report=await curve.evaluate(()=>window.qaReport);
    for(const expected of ['855 mm','435 mm','1290 mm','147 kG','B1+B2','Approximate dimension &amp; weight'])assert(g2Report.replaceAll('1,290','1290').includes(expected),expected);
    await send('KEYSUITE_PRODUCT_MODEL',{model:'CHC 200-40',action:'view'});
    await curve.waitForFunction(()=>window.__KEYSUITE_CURRENT_SELECTION()?.chc_g2_motor?.masterModel==='CHC 200-40');
    assert.equal((await equipment()).dimensions.b2,1060);
    assert.deepEqual(errors,[]);
    console.log('PASS G2 15→10 HP, baseline restore, unchanged curve, 855/435/1290 mm and 147 kg in PDF, 150 HP B2 1060 mm.');
    if(output){
      const report=await context.newPage();
      await report.setContent(g2Report.replace('<head>','<head><base href="'+origin+'/selector/">'));
      await report.pdf({path:path.join(output,'CHC-C6-32-60-10HP.pdf'),preferCSSPageSize:true,printBackground:true});
      await report.close();
    }

    const app=await context.newPage();
    await app.goto(origin+'/qa');
    for(const file of ['release-version.js','payment-terms.js','product-family-registry-v50047.js','component-prices-v50011.js','pricing.js','app.js','quotation-templates.js','g-series-v50068.js',
      'bc-pump-data-v50098.js','bc-pumps-v50098.js','quotation-description-guides-v50098.js']){
      await app.addScriptTag({content:read(file)});
    }
    const result=await app.evaluate(()=>{
      window.KEYSUITE_ACCESS={role:'owner',company_id:'tests'};
      window.KEYSUITE_PROFILE={quotation_prefix:'QA',company_id:'tests'};
      window.KeySuitePermissions={level:()=> 'full',can:()=>true};
      window.KeySuiteAuth={getSession:()=>({user:{id:'tests',email:'qa@release.test'}}),getClient:()=>({rpc:async()=>({error:null})})};
      const customer={id:'c',pricingCategoryId:'p',distanceKm:10};
      const rule={currencies:['RMB','MYR'],margin:.2};
      const category={id:'p',productRules:{CHC_G1:rule,CHC_G2:rule,CR:rule,MOTOR:rule,B:rule,BCP:rule}};
      const product={id:'chc1016',model:'CHC 10-16',motor_hp:7.5,motor_kw:5.5,pricesByCurrency:{MYR:{CHC:3750}}};
      const motor=(hp,kw,priceRmb,efficiencyClass)=>({id:hp+'-'+efficiencyClass,model:hp+' '+efficiencyClass,hp,kw,priceRmb,efficiencyClass,pole:2});
      // Read-only Motor Price List snapshot. Pump/category inputs are test fixtures.
      const data={categories:[category],chcG1Products:[product],products:[product],crProducts:[{...product,id:'cr',model:'CR 10-16',pricesByCurrency:{MYR:{CR:3750}}}],
        motorProducts:[motor(5.5,4,531,'IE2'),motor(7.5,5.5,728,'IE2'),motor(5.5,4,547,'IE3'),motor(7.5,5.5,750,'IE3')],
        productMultipliers:{MOTOR:{RMB:.867},B:{USD:5.8,RMB:.867},BCP:{USD:5.8,RMB:.867}},
        bcProducts:[{id:'b:b210m',price_myr:1000000},{id:'b:b210t',price_myr:1200}],fuel_price:3,fuel_base_price:2};
      window.KEYSUITE_SECURE_DATA=data;
      Object.assign(window.KeySuiteApp,{getCustomers:()=>[customer],getPricingCustomer:()=>customer});
      const api=window.KeySuitePricing;
      window.KeySuiteComponents.loadForTest(['CHC','CR'].map(family=>({family,kind:'oring',size_group:'8_20',material:'Viton',price_myr:0})));
      api.init(data,{role:'owner'});
      document.dispatchEvent(new Event('DOMContentLoaded'));
      window.KeySuiteBC.init(data,{role:'owner'});
      const prices=[];
      for(const generation of ['G1','G2','CR']){
        const efficiency=generation==='G1'?'IE2':'IE3';
        const find=(hp,ie=efficiency,pricingMode='quotation')=>{
          const opts={customer,category,generation_code:generation,motor_hp:hp,motor_efficiency_class:ie,pricingMode};
          return generation==='CR'?api.findCrPrice('CR 10-16',opts):api.findPrice('CHC 10-16',opts);
        };
        const original=find(7.5),reduced=find(5.5);
        prices.push({generation,original:original.calc.finalPrice,reduced:reduced.calc.finalPrice,sourceDelta:reduced.calc.motorSourceAdjustment,
          restored:find(7.5).calc.finalPrice,assembly:find(5.5,efficiency,'assembly').calc.finalPrice,
          reopened:api.repriceSource(api.sourceSnapshot(reduced),'quotation',{customer,category}).calc.finalPrice,
          fuel:reduced.calc.fuelCharge,
          otherIE:find(5.5,efficiency==='IE2'?'IE3':'IE2').calc.finalPrice});
      }
      const single=api.findCloseCoupledPrice('B','B210M',{customer,category});
      const three=api.findCloseCoupledPrice('B','B210T',{customer,category});
      window.qaTemplate=window.KeySuiteTemplates.getSelectedSnapshot();
      window.KeySuiteTemplates.getSelectedSnapshot=()=>window.qaTemplate;
      document.getElementById('loginView').remove();
      document.getElementById('appView').classList.remove('hidden');
      document.querySelector('.page.active')?.classList.remove('active');
      document.getElementById('quotation').classList.add('active');
      store.set('ks_customers',[customer]);
      document.getElementById('qCustomer').innerHTML='<option value="c">QA Customer</option>';
      setQuoteItems([]);
      const routeMessages=[];
      window.alert=message=>routeMessages.push(message);
      window.addEventListener('error',event=>routeMessages.push(event.message),{once:true});
      window.KeySuiteManualPrice={offer:(_line,reason)=>routeMessages.push(reason)};
      window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data:{
        type:'KEYSUITE_ADD_SELECTION',route:'quotation',payload:{
          family:'CHC',generation_code:'G1',base_model:'CHC 10-16',model:'CHC 10-16',
          motor_hp:5.5,motor_kw:4,pole:2,motor_efficiency_class:'IE2',flow_m3h:10,head_m:125,
          keysuite_material:'SS304 (Cast Iron Connection)',connection:'DN40',
          chc_g1_motor:{customized:true,originalHp:7.5,originalKw:5.5}
        }
      }}));
      const transferred=getQuoteItems()[0];
      if(!transferred)throw new Error('CHC quotation handoff: '+routeMessages.join(' | '));
      const saved=JSON.parse(JSON.stringify(transferred));
      setQuoteItems([saved]);
      const reopened=getQuoteItems()[0];
      setQuoteItems([{model:'Manual',description:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(10)+'\n\nSecond paragraph',manualItem:true,unitPrice:55},
        {model:'B210T',productFamily:'B',description:KeySuiteG.description(KeySuiteBC.models('B').find(p=>p.model==='B210T')),unitPrice:100}]);
      document.querySelectorAll('#quotation .quote-item').forEach(row=>row.classList.remove('collapsed'));
      return {prices,single:single.calc.sourcePrice,three:three.calc.sourcePrice,transferred,reopened};
    });
    assert.equal(result.single,1000000);
    assert.equal(result.three,1200);
    assert.equal(result.transferred.unitPrice,result.prices[0].reduced);
    assert.equal(result.transferred.pricingSource.motor_replacement.replacementMotorId,'5.5-IE2');
    assert.equal(result.reopened.unitPrice,result.transferred.unitPrice);
    for(const row of result.prices){
      assert(row.sourceDelta<0&&row.reduced<row.original);
      assert.equal(row.original,row.restored);
      assert.equal(row.reduced,row.assembly);
      assert.equal(row.reduced,row.reopened);
      assert(row.fuel>0&&row.otherIE>0);
    }
    assert(Math.abs(result.prices[0].sourceDelta+170.799)<1e-9);
    console.log('PASS actual 5.5/7.5HP motor price inputs, corrected C4/C6/CR repricing and fuel, separate B M/T prices.',JSON.stringify(result.prices));
    await app.waitForFunction(()=>document.querySelectorAll('.item-description[data-pdf-guides]').length===2);
    const first=app.locator('.item-description').first();
    const widths=()=>first.evaluate(el=>['first','qty','unit','total','full'].map(key=>parseFloat(el.style.getPropertyValue('--pdf-'+key))));
    const before=await widths();
    assert(before.every(Number.isFinite)&&new Set(before).size===5);
    async function quotationReport(name){
      const report=await app.evaluate(()=>{
        buildPrintQuotation();
        const root=document.getElementById('printQuotationDocument');
        return {content:root.outerHTML,css:quotationPrintCss(),
          pages:root.querySelectorAll('.print-page').length,bold:root.querySelector('.print-item-desc strong')?.textContent};
      });
      assert.equal(report.pages,2);
      assert.match(report.bold,/Close-Coupled Pump Model: B210T/);
      assert(!report.content.includes('data-pdf-guides'));
      if(output){
        const view=await context.newPage();
        await view.setContent('<base href="'+origin+'/"><style>'+report.css+
          '@page{size:A4;margin:0}#printQuotationDocument{display:block!important}</style>'+report.content);
        await view.pdf({path:path.join(output,name+'.pdf'),preferCSSPageSize:true,printBackground:true});
        await view.close();
      }
    }
    await quotationReport('Keylargo-Quotation-Full');
    await app.evaluate(()=>{
      window.qaTemplate.template_name='TESK QA';
      window.qaTemplate.settings.companyName='TESK';
      window.qaTemplate.settings.priceColumns='amount-only';
      document.getElementById('qTemplate').dispatchEvent(new Event('change'));
    });
    await app.waitForFunction(old=>parseFloat(document.querySelector('.item-description').style.getPropertyValue('--pdf-first'))!==old,before[0]);
    assert((await widths())[0]>before[0]);
    await quotationReport('TESK-Quotation-Amount-Only');
    await app.setViewportSize({width:950,height:850});
    await app.waitForFunction(()=>parseFloat(document.querySelector('.item-description').style.getPropertyValue('--pdf-full'))<document.querySelector('.item-description').clientWidth);
    if(output)await app.screenshot({path:path.join(output,'Quotation-Guides.png')});
    const draft=await first.inputValue();
    await first.fill(draft+'\n\n'+draft);
    await first.evaluate(el=>{el.setSelectionRange(4,14);el.scrollTop=el.scrollHeight;});
    assert.equal(await first.evaluate(el=>el.selectionEnd-el.selectionStart),10);
    assert((await first.inputValue()).endsWith(draft));
    await app.evaluate(()=>{
      document.getElementById('quotation').classList.remove('active');
      document.getElementById('productBCP').classList.add('active');
    });
    const page=app.locator('#productBCP');
    assert.match(await page.locator('[data-grid] h3').first().textContent(),/^BCP /);
    await page.locator('[data-speed]').selectOption('4');
    assert.match(await page.locator('[data-grid] h3').first().textContent(),/^BCP4 /);
    assert.deepEqual(await page.locator('[data-phase] option').allTextContents(),['3 Phase']);
    assert.equal(await page.locator('[data-grid] button').first().evaluate(b=>b.parentElement.children.length),3);
    await app.evaluate(()=>{
      document.getElementById('productBCP').classList.remove('active');
      document.getElementById('productB').classList.add('active');
      window.KeySuiteAssembly={addItem:async line=>{window.qaAssembly=line;return true;}};
    });
    const pump=app.locator('#productB .product-model-row').filter({has:app.getByRole('heading',{name:'B210T',exact:true})});
    await pump.getByRole('button',{name:'Assembly'}).click();
    const assembly=await app.evaluate(()=>window.qaAssembly);
    assert.equal(assembly.productFamily,'B');
    assert.match(assembly.description,/CI \/ BZ \/ SS-45C \/ Mechanical Seal/);
    assert.doesNotMatch(assembly.description,/\bIE\d/);
    await pump.getByRole('button',{name:'Quote'}).click();
    const quoted=await app.evaluate(()=>getQuoteItems().at(-1));
    assert.equal(quoted.unitPrice,assembly.unitPrice);
    assert.equal(quoted.productFamily,'B');
    assert.match(quoted.description,/B210T/);
    await app.evaluate(()=>{
      document.querySelector('.page.active')?.classList.remove('active');
      document.getElementById('bPriceList').classList.add('active');
    });
    assert.equal(await app.locator('#bPriceList [data-price="1Ph"]').first().inputValue(),'1,000,000.00');
    assert(await app.getByRole('textbox',{name:'B240 1 Phase price'}).isDisabled());
    console.log('PASS both quotation guide layouts, resizing, BCP4 speed and phase filters, price format and unavailable phase fields.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
