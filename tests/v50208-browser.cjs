'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium,webkit} = require('playwright');

const root = path.resolve(__dirname,'..');
const origin = 'https://keysuite-fixture.invalid';
const markup = fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
const assets = ['release-version.js','operating-speed.js','velocity-envelope.js','payment-terms.js',
  'commercial-duty-v50116.js','commercial-identity.js','customer-selection.js','quotation-description.js','assembly.js','app.js',
  'catalogue-order-v50120.js','iso-products-v50011.js','selector-iso/iso-data.js','iso-v50011.js',
  'component-prices-v50011.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','configuration-price-grid.js',
  'es-configuration-order.js','motor.js','coupling.js','v40205-motor-baseplate-data.js','v40205-motor-baseplate.js',
  'v388-dashboard-keycore.js','v39445-model-return.js','v40201-quick-selection.js'];

async function test(type, executablePath) {
  const browser = await type.launch({executablePath});
  try {
    const context = await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}});
    await context.route('**/*',route=>{
      const url = new URL(route.request().url()), file = path.resolve(root,'.'+url.pathname);
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/fixture')return route.fulfill({body:markup,contentType:'text/html'});
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      return route.fulfill({path:file});
    });
    const page = await context.newPage(),errors=[],dialogs=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',async dialog=>{dialogs.push(dialog.message());await dialog.dismiss()});
    await page.goto(origin+'/fixture');
    await page.evaluate(()=>{
      const brand={id:'brand',brand_name:'O.K. Pump',active:true};
      const customer={id:'customer',company:'Fixture Pump Supply',pricingCategoryId:'category',contacts:[{name:'Fixture contact'}]};
      const rule={currencies:['MYR'],margin:.2,useFuelCharge:false};
      const category={id:'category',productRules:{ISO:rule,MOTOR:rule,COUPLING:rule,BASEPLATE:rule}};
      const motor=(hp,kw,priceMyr)=>({id:'motor-'+hp,model:'3BM'+hp+'-4',hp,kw,pole:4,efficiencyClass:'IE3',priceMyr});
      window.KEYSUITE_SECURE_DATA={categories:[category],motorProducts:[motor(50,37,1600),motor(60,45,2300)],
        productMultipliers:{ISO:{MYR:1},MOTOR:{MYR:1},COUPLING:{MYR:1},BASEPLATE:{MYR:1}},
        couplingProducts:[{id:'fcl224',model:'FCL 224',componentType:'pin_bush',priceMyr:300},
          {id:'fcl250',model:'FCL 250',componentType:'pin_bush',priceMyr:420}]};
      window.KEYSUITE_ACCESS={role:'owner',company_id:'fixture'};
      window.KEYSUITE_PROFILE={company_id:'fixture',display_name:'Fixture',email:'qa@keysuite-fixture.invalid',quotation_prefix:'QA'};
      window.KeySuitePermissions={level:()=> 'full',can:()=>true,canViewQuotation:()=>true};
      window.KeySuiteAuthority={state:{loaded:true,access:KEYSUITE_ACCESS},can:()=>true,canOpenPage:()=>true,
        scopeKeys:()=>['brand|ISO'],isBrandSeriesAllowed:(id,family)=>id==='brand'&&family==='ISO'};
      window.KeySuiteV394410={state:{coreReady:true,brands:[brand],mappings:[{brand_id:'brand',master_family:'ISO',selling_series:'ISO'}]}};
      window.KeySuiteV40001CustomerBrandSettings={loadPreference:async()=>({}),selectionPriceScope:entries=>entries.filter(e=>e.family==='ISO'),
        checkPriceAccess:async()=>true};
      window.__qa={customer,saves:[],messages:[],failSave:false};
      window.KeySuiteAuth={getSession:()=>({user:{id:'qa',email:KEYSUITE_PROFILE.email}}),
        getClient:()=>({rpc:async(name,args)=>{
          if(name!=='keysuite_save_quotation_v50037')return {data:null};
          if(window.__qa.failSave)return {error:{message:'Fixture save failure'}};
          window.__qa.saves.push(args.p_quotation);
          return {data:{status:'saved',saved:args.p_quotation}};
        },from:()=>({select:async()=>({data:[{product_id:'iso-125-100-400',material:'CI / SS / SS / MS',price_myr:4000,rarity:'common'}]})})})};
      addEventListener('message',event=>window.__qa.messages.push(event.data));
      window.KeySuiteTechnicalPdf={openReport:(_source,html)=>{window.__qa.report=html}};
    });
    for(const file of assets)await page.addScriptTag({url:origin+'/'+file});
    await page.evaluate(async()=>{
      const data=KEYSUITE_SECURE_DATA,access=KEYSUITE_ACCESS,c=window.__qa.customer;
      store.set('ks_customers',[c]);
      KeySuitePricing.init(data,access);
      KeySuiteMotor.init(data,access);
      KeySuiteCoupling.init(data,access);
      await KeySuiteISO.init();
      // Fabrication rates are fixture data. Use the production pricing calculation.
      window.KeySuiteBaseplate={
        getSettings:()=>({general:{}}),
        calculateCost:()=>({rawCostMyr:800,materialCost:800,totalCost:800}),
        calculateForPumpset:()=>({rawCostMyr:800,materialCost:800,totalCost:800})
      };
      KeySuitePricing.findBaseplatePrice=(config,{pricingMode}={})=>{
        const category=data.categories[0];
        const calc=KeySuitePricing.calculatePrice({MYR:{BASEPLATE:800}},'BASEPLATE',category,'BASEPLATE',{customer:c,pricingMode});
        return {product:{id:'plate',model:'Fixture Frame '+config.frame},material:'BASEPLATE',family:'BASEPLATE',category,customer:c,calc,sourceExtra:{raw_cost_myr:800}};
      };
      store.set('ks_quotes',[{id:'seed',no:'QA-2612-0010',status:'saved',customerId:c.id,pricingCustomerId:c.id,date:'2026-12-17',
        items:[{model:'Existing item',description:'Saved before the transfer',qty:1,unitPrice:100,manualItem:true}]}]);
      loadQuote('seed');
      KeySuiteApp.showPage('dashboard');
      document.getElementById('loginView').classList.add('hidden');
      document.getElementById('appView').classList.remove('hidden');
    });
    await page.locator('#ksDashFlow').fill('37');
    await page.locator('#ksDashFlowUnit').selectOption('lps');
    await page.locator('#ksDashHead').fill('554');
    await page.locator('#ksDashHeadUnit').selectOption('kpa');
    const search = async()=>{
      await page.locator('#ksDashSelect').click();
      await page.waitForFunction(()=>/1 Brand \/ Series result available/.test(document.getElementById('ksDutyStatus').textContent),{},{timeout:10000});
      await page.getByRole('button',{name:/ISO 125-100-400/}).first().waitFor();
    };
    const frame=page.frameLocator('#selectorIsoFrame');
    const model=page.getByRole('button',{name:/ISO 125-100-400/}).first();
    await search();
    await model.click();
    await frame.getByRole('heading',{name:'ISO 125-100-400',exact:true}).waitFor();
    const readSelection=()=>frame.locator('body').evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());
    const before=await readSelection();
    assert.equal(before.motor_model,'3BM60-4');
    const curve=await frame.locator('#headChart').innerHTML();
    await frame.getByRole('button',{name:'Quote',exact:true}).click();
    await page.waitForFunction(()=>getQuoteItems().length===2,{},{timeout:7000}).catch(async error=>{
      console.error(type.name(),{errors,dialogs,route:await page.evaluate(()=>({
        active:document.querySelector('.page.active')?.id,customer:KeySuiteApp.getPricingCustomerId(),
        messages:window.__qa.messages.filter(message=>message.type==='KEYSUITE_ADD_SELECTION').map(message=>message.payload?.motor_model),
        manualDialog:document.querySelector('dialog[open]')?.textContent.slice(0,550)
      }))});throw error;
    });
    const badge=page.locator('#quoteStatusBadge');
    assert.equal(await badge.textContent(),'Unsaved changes');
    await page.getByRole('button',{name:'Back to Selection',exact:true}).click();
    await frame.getByRole('heading',{name:'ISO 125-100-400',exact:true}).waitFor();
    assert.equal((await readSelection()).motor_hp,60);
    const motor=frame.getByRole('combobox',{name:'Motor HP',exact:true});
    await motor.selectOption('50');
    assert.equal(await motor.locator('option:checked').textContent(),'50 HP (22.4% SF)');
    const after=await readSelection();
    assert.deepEqual([after.motor_hp,after.motor_kw,after.motor_model,after.motor_detail.frame],[50,37,'3BM50-4','225S-4']);
    assert.equal(after.shaft_kw,before.shaft_kw);
    assert.equal(await frame.locator('#headChart').innerHTML(),curve);
    assert.match(await frame.locator('#details').textContent(),/37.00 kW \/ 50.00 HP/);
    await frame.getByRole('button',{name:'Quote',exact:true}).click();
    await page.waitForFunction(()=>getQuoteItems().length===3,{},{timeout:7000});
    const quote=await page.evaluate(()=>{
      const items=getQuoteItems();
      return {lines:items.slice(1),saves:window.__qa.saves.length,history:quotes()[0].items.length};
    });
    const [line60,line50]=quote.lines,bom=line50.pricingSource.assembly_items;
    assert.match(line60.description,/60HP 4Pole IE3/);
    assert.match(line50.description,/50HP 4Pole IE3/);
    assert.match(line50.description,/Flexible Coupling/);
    assert.deepEqual(bom.map(item=>item.section).sort(),['baseplate','coupling','motor','pump']);
    assert.equal(bom.find(item=>item.section==='motor').model,'3BM50-4');
    assert.equal(bom.find(item=>item.section==='coupling').couplingData.motorHp,50);
    assert.equal(bom.find(item=>item.section==='coupling').couplingData.motorShaft,60);
    assert(line50.unitPrice>0&&line50.unitPrice<line60.unitPrice);
    assert.deepEqual([quote.saves,quote.history],[0,1]);
    assert.equal(await badge.textContent(),'Unsaved changes');
    await page.evaluate(()=>KeySuiteApp.showPage('dashboard'));
    for(let i=0;i<3;i++)await search();
    await model.click();
    await frame.getByRole('heading',{name:'ISO 125-100-400',exact:true}).waitFor();
    assert.equal((await readSelection()).motor_hp,50);
    await page.evaluate(payload=>new Promise(resolve=>{
      const printFrame=document.createElement('iframe');
      printFrame.hidden=true;
      printFrame.src=document.getElementById('selectorIsoFrame').dataset.src;
      printFrame.addEventListener('load',()=>{
        printFrame.contentWindow.postMessage({type:'KEYSUITE_EXPORT_DATASHEET',payload,filename:'Fixture ISO.pdf'},location.origin);
        resolve();
      },{once:true});
      document.body.appendChild(printFrame);
    }),after);
    await page.waitForFunction(()=>window.__qa.report);
    assert.match(await page.evaluate(()=>window.__qa.report),/3BM50-4/);
    await page.evaluate(()=>KeySuiteApp.showPage('quotation'));
    await page.evaluate(()=>{window.__qa.failSave=true;console.error=()=>{}});
    assert.equal(await page.evaluate(()=>saveQuote({silent:true})),false);
    assert.equal(await badge.textContent(),'Unsaved changes');
    await page.evaluate(()=>{window.__qa.failSave=false});
    assert.equal(await page.evaluate(()=>saveQuote({silent:true})),true);
    assert.equal(await badge.textContent(),'Saved');
    await page.locator('#quoteSst').fill('1');
    assert.equal(await badge.textContent(),'Unsaved changes');
    await page.locator('#quoteSst').fill('');
    assert.equal(await badge.textContent(),'Saved');
    assert.deepEqual(errors,[]);
    console.log(type.name(),JSON.stringify({flow:'37 L/s',head:'554 kPa',model:after.model,motorBefore:before.motor_model,
      motorAfter:after.motor_model,shaftPowerKw:after.shaft_kw,fixtureQuote60:line60.unitPrice,fixtureQuote50:line50.unitPrice,
      coupling:bom.find(item=>item.section==='coupling').model,repeatedSearches:3,firstSaveFailure:dialogs.some(s=>s.includes('Fixture save failure'))}));
  } finally {await browser.close();}
}

const selected=process.env.KEYSUITE_TEST_BROWSER;
const tests=[[chromium,process.env.KEYSUITE_CHROMIUM],[webkit,process.env.KEYSUITE_WEBKIT]].filter(([type])=>!selected||type.name()===selected);
Promise.allSettled(tests.map(([type,executable])=>test(type,executable))).then(results=>{
  for(const result of results)if(result.status==='rejected'){console.error(result.reason);process.exitCode=1;}
});
