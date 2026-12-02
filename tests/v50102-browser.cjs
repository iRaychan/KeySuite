'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://keysuite-fixture.invalid';

async function run() {
  const browser = await chromium.launch({executablePath: process.env.KEYSUITE_CHROMIUM});
  try {
    const page = await browser.newPage({serviceWorkers: 'block'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.route('**/*', route => {
      const url = new URL(route.request().url()), file = path.resolve(root, '.' + url.pathname);
      if (url.origin !== origin || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return file.endsWith('index.html') && file === path.join(root, 'index.html')
        ? route.fulfill({contentType: 'text/html', body: fs.readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')})
        : route.fulfill({path: file});
    });
    await page.goto(origin + '/index.html');
    await page.evaluate(() => {
      window.KEYSUITE_ACCESS = {email:'owner@fixture.invalid', role:'owner', company_id:'fixture', quotation_prefix:'QA'};
      window.KEYSUITE_PROFILE = {...KEYSUITE_ACCESS};
      document.getElementById('appView').classList.remove('hidden');
      document.getElementById('loginView').classList.add('hidden');
      window.KEYSUITE_SECURE_DATA = {users: [
        {email:'a@fixture.invalid', name:'A Customer Owner'}, {email:'b@fixture.invalid', name:'B Customer Owner'}
      ]};
    });
    for (const file of ['release-version.js', 'permissions.js', 'payment-terms.js', 'commercial-identity.js', 'customer-selection.js', 'quotation-description.js', 'app.js', 'manual-price-v50011.js', 'motor.js', 'coupling.js', 'baseplate.js', 'staff-v50095.js']) {
      await page.addScriptTag({url: origin + '/' + file});
    }
    await page.evaluate(() => {
      const common = {customerEntityKey:'registered:fixture', company:'Example Sdn Bhd', companyPhone:'0360942099', terms:'30', pricingCategoryId:'fixture-pricing',distanceKm:100};
      const customers = [
        {...common, id:'example-a', classification:'Keylargo', assignedUserEmail:'a@fixture.invalid', address:'First office', contacts:[{name:'Ray Chan'}]},
        {...common, id:'example-b', classification:'Other', assignedUserEmail:'b@fixture.invalid', address:'Second office', staffProfileId:'staff-a', contacts:[{name:'Mee Kwan'},{name:'Karen'}]}
      ];
      store.set('ks_customers', customers);
      refreshCustomers();
      applyQuotationCustomerSelection('example-a', {refreshPrices:false});
      setQuoteItems([]);
      window.KeySuiteV391 = {state:{selectedBrandId:'bgr', selectedFamily:'MOTOR', brands:[]},
        brandContext:() => ({id:'bgr', name:'B.G.Reich', family:'MOTOR', sellingSeries:'MOTOR'})};
      window.KeySuiteV40001CustomerBrandSettings = {checkPriceAccess:async () => true};
      const price = (finalPrice, family, configuration) => ({family, product:{id:family, configuration}, calc:{finalPrice}});
      window.KeySuitePricing = {
        quoteBlockReason: calc => calc ? '' : 'No cost',
        sourceSnapshot: found => ({product_family:found.family || found.product.componentType?.toUpperCase() || 'MOTOR', calculated_price:found.calc.finalPrice}),
        calculatePrice: (_,variant) => ({finalPrice:variant==='COUPLING'?260:5430}),
        findBaseplatePrice: config => price(1550,'BASEPLATE',config)
      };
      const baseplateCosting = {cChannels:{'2½" x 5"':{pricePerStock:233,labour:350,misc:150}},
        general:{paintPrice:100,thinnerPrice:80,thinnerCoverage:5,weldingRod:196,weldingRodCoverage:8}};
      const data = {baseplateCosting,isoBaseplateCosting:{...baseplateCosting,family:'ISO',general:{...baseplateCosting.general,l3Members:2,w1Members:5,defaultDrillingQty:22,defaultBoltNutQty:20,drillingUnitPrice:5,boltNutUnitPrice:5,oxygenPrice:500}},
        categories:[{id:'fixture-pricing',productRules:{BASEPLATE:{currencies:['MYR'],margin:.08,normal:.08,rare:.08,transport:50}}}],
        customerPricingRows:[{customerId:'example-a',commission:.08,setDiscount:.08,finalDiscount:.08}],
        fuel_price:4.67,fuel_base_price:2.1,fuel_efficiency:6.3,return_journey:false,
        motorProducts:[{id:'motor',model:'3BM50-4',efficiencyClass:'IE3',hp:50,pole:4, priceMyr:5000}],
        couplingProducts:[{id:'fcl180',model:'FCL 180',componentType:'pin_bush',priceMyr:260, maxShaftMm:63, torqueNm:170, maxSpeedRpm:3500}]};
      Object.assign(KEYSUITE_SECURE_DATA,data);
      KeySuiteMotor.init(data,KEYSUITE_ACCESS);
      KeySuiteCoupling.init(data,KEYSUITE_ACCESS);
      KeySuiteBaseplate.init(data,KEYSUITE_ACCESS);
    });

    const list = page.locator('#customerListPanel');
    assert.equal(await list.getByText('Example Sdn Bhd',{exact:true}).count(),1);
    assert.equal(await list.locator('button').count(),2);
    await page.evaluate(() => document.querySelector('[data-view-c="example-b"]').click());
    assert.equal(await page.locator('#detailAddress').textContent(),'Second office');
    assert.equal(await page.evaluate(() => {
      $('customerSearch').value='A Customer Owner';
      refreshCustomerList();
      return $('customerListPanel').querySelector('[data-view-c]').dataset.viewC;
    }),'example-a');
    await page.evaluate(() => renderStartCustomerMenu('Example'));
    assert.equal(await page.locator('[data-start-customer-id]').count(),1);
    assert.equal(await page.locator('#qCompanyChoice option').count(),2);
    const contactLabels=await page.locator('#startContact option').allTextContents();
    for(const name of ['Ray Chan','Mee Kwan','Karen'])assert(contactLabels.some(label=>label.includes(name)));
    await page.evaluate(async () => {
      await chooseQuotationContact('example-b:1',true);
      if(KeySuiteApp.getPricingCustomerId()!=='example-b'||$('qPrintedContact').value!=='Karen')throw Error('Wrong contact account');
      await chooseQuotationContact('example-a:0',false);
      if(KeySuiteApp.getPricingCustomerId()!=='example-a'||$('qPrintedContact').value!=='Ray Chan')throw Error('Wrong quotation account');
    });
    assert.equal(await page.evaluate(()=>{
      const [a,b]=customers();
      return KeySuiteCustomerSelection.groups([a,{...b,customerEntityKey:'registered:other'}]).length;
    }),2);

    await page.evaluate(async () => KeySuiteMotor.addProduct(KeySuiteMotor.findStandardProduct(50,4,'IE3'),'quotation'));
    await page.waitForFunction(() => getQuoteItems().length === 1 && getQuoteItems()[0].unitPrice === 5430);
    const motor = await page.evaluate(() => getQuoteItems()[0]);
    assert.equal(motor.model,'MOTOR 3BM50-4');
    assert.equal(motor.description,'B.G.Reich 50HP 4Pole IE3 B3 Motor (415V / 3Ph / 50Hz)');
    assert.equal(motor.motorData.model,'3BM50-4');

    await page.evaluate(() => {
      const change = (id,value) => { $(id).value=value; $(id).dispatchEvent(new Event('change')); };
      change('couplingProductPump','80-26');
      change('couplingProductMotorPole','2');
      change('couplingProductMotorHp','50');
    });
    await page.evaluate(() => KeySuiteCoupling.addProductSelectionToQuote());
    await page.waitForFunction(() => getQuoteItems().length === 2);
    const coupling = await page.evaluate(() => getQuoteItems()[1]);
    assert.equal(coupling.model,'FCL 180');
    assert.equal(coupling.description,'Pin & Bush Coupling for ES 80-26 c/w 50HP 2Pole');
    assert.equal(coupling.unitPrice,260);
    assert.equal(coupling.shaftInfo.displayShaftInfo,false);
    assert.equal(Number(coupling.shaftInfo.pumpShaft),32);
    assert.equal(Number(coupling.shaftInfo.motorShaft),55);
    await page.evaluate(() => {
      const input = document.querySelector('.item-display-shaft');
      input.checked = true;
      input.dispatchEvent(new Event('change'));
    });
    assert.match(await page.evaluate(() => getQuoteItems()[1].description),/Pump Shaft: 32 mm\nMotor Shaft: 55 mm\nMotor Speed: 2,900 rpm \(2 Pole\)\nPin & Bush Coupling for/);

    await page.addScriptTag({url: origin + '/v40205-motor-baseplate-data.js'});
    await page.addScriptTag({url: origin + '/v40205-motor-baseplate.js'});
    for(const file of ['product-family-registry-v50047.js','pricing.js','product-audit-v50036.js']){
      await page.addScriptTag({url:origin+'/'+file});
    }
    await page.evaluate(()=>{
      KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
      KeySuitePermissions.can=()=>true;
      window.dispatchEvent(new Event('keysuite-permissions-changed'));
      showPage('productBaseplate');
    });
    assert.equal(await page.locator('#pricingCompanySelect').evaluate(select=>select.previousElementSibling.querySelector('select').options.length),2);
    async function verifyBaseplateButtons() {
      const buttons=await page.locator('#productBaseplateEsPanel .ks-unified-actions button').evaluateAll(elements=>elements.map(button=>{
        const {y,width,height}=button.getBoundingClientRect();
        const style=getComputedStyle(button);
        return {label:button.textContent,y,width,height,font:style.fontSize,background:style.backgroundColor};
      }));
      assert.deepEqual(buttons.map(button=>button.label),['Cost','Assembly','Quote']);
      assert(buttons[0].width>0&&buttons[0].height>0);
      for(const property of ['y','width','height','font'])assert.equal(new Set(buttons.map(button=>button[property])).size,1);
      assert.equal(new Set(buttons.map(button=>button.background)).size,3);
    }
    await page.evaluate(() => {
      $('productBaseplateEsButton').click();
      const change = (id,value) => { $(id).value=value; $(id).dispatchEvent(new Event('change')); };
      change('productBaseplateEsSeries','80');
      change('productBaseplateEsModel','80-26');
      change('productBaseplateEsMotorHp','50');
    });
    await verifyBaseplateButtons();
    await page.locator('#productBaseplateQuote').click();
    await page.waitForFunction(() => getQuoteItems().length === 3);
    const baseplate = await page.evaluate(() => getQuoteItems()[2]);
    assert.equal(baseplate.model,'ES Baseplate 2½" × 5"');
    assert.equal(baseplate.description,'Baseplate for ES 80-26 c/w 50HP 2Pole');
    assert.equal(baseplate.unitPrice,1550);
    assert.equal(baseplate.baseplateData.L3,1136);
    assert.equal(baseplate.baseplateData.W1,530);
    assert.equal(await page.locator('#productBaseplateCalcTotal').textContent(),'RM 1,030.50');
    await page.evaluate(()=>{
      showPage('productBaseplate');
      $('productBaseplateIsoButton').click();
      for(const [id,value] of [['productBaseplateCalcChannel','2½" x 5"'],['productBaseplateCalcL3','1136'],['productBaseplateCalcW1','530']]){
        $(id).value=value;
        $(id).dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    assert.equal(await page.locator('#productBaseplateFamilyTitle').textContent(),'ISO Baseplate');
    await verifyBaseplateButtons();
    await page.locator('#productBaseplateQuote').click();
    await page.waitForFunction(()=>getQuoteItems().length===4);
    assert.match(await page.evaluate(()=>getQuoteItems()[3].model),/^ISO Baseplate/);

    const chcDescriptions = await page.evaluate(async () => {
      window.KeySuitePricing.findPrice = () => ({product:{id:'chc'}, calc:{finalPrice:2150}});
      window.KeySuitePricing.quoteBlockReason = calc => calc ? '' : 'No cost';
      window.KeySuiteProduct = {consumeC4Quote: () => ({id:'vec',name:'VEC',family:'CHC',productGroup:'CHC_G1',sellingSeries:'VMS'})};
      const {check} = KeySuiteManualPrice;
      KeySuiteManualPrice.check = async () => true;
      for (const [model,connection,type] of [
        ['CHC 5-8','DN32 (G1¼)','round'], ['CHC 5-8','DN32 (G1¼)','oval'], ['CHC 32-2','DN65 (G2½)','oval']
      ]) {
        const count = getQuoteItems().length;
        window.dispatchEvent(new MessageEvent('message',{data:{type:'KEYSUITE_ADD_SELECTION',quoteRequestId:'fixture',route:'quotation',payload:{
          model, family:'CHC', generation_code:'G1', connection, keysuite_connection_type:type, motor_hp:1.5, motor_efficiency_class:'IE2'
        }}}));
        for (let i=0; i<20 && getQuoteItems().length===count; i++) await new Promise(resolve=>setTimeout(resolve,0));
      }
      KeySuiteManualPrice.check = check;
      return getQuoteItems().slice(4).map(item => item.description);
    });
    assert.equal(chcDescriptions.length,3);
    assert.match(chcDescriptions[0],/VEC Vertical Multistage Pump Model: VMS 5-8[\s\S]*DN32 x DN32/);
    assert.doesNotMatch(chcDescriptions[0],/Oval Connection/);
    assert.match(chcDescriptions[1],/G1¼ x G1¼[\s\S]*\*\* Oval Connection \*\*$/);
    assert.match(chcDescriptions[2],/DN65 x DN65/);
    assert.doesNotMatch(chcDescriptions[2],/Oval Connection/);
    const persistence = await page.evaluate(() => {
      const summary = items => items.map(({model,description,unitPrice}) => [model,description,unitPrice]);
      const saved = getQuoteItems();
      setQuoteItems(JSON.parse(JSON.stringify(saved)));
      return {before:summary(saved),after:summary(getQuoteItems())};
    });
    assert.deepEqual(persistence.after,persistence.before);
    const copied=await page.evaluate(()=>{
      const source=document.querySelectorAll('.quote-item')[2];
      source.querySelector('.duplicate-quote-item').click();
      if(getQuoteItems().filter(item=>item.description===getQuoteItemData(source).description).length!==2)throw Error('Clone altered the description');
      source.querySelector('.copy-quote-item').click();
      pasteQuoteItem();
      return getQuoteItems().at(-1).description;
    });
    assert.equal(copied,baseplate.description);

    await page.evaluate(() => {
      window.KeySuitePermissions.level = () => 'full';
      window.deleteAttempts=0;
      window.KeySuiteAuth = {getClient:()=>({rpc:async (name,args)=>{
        if(args.p_action==='list')return {data:{users:[],profiles:deleteAttempts?[]:[{id:'staff-a',staff_name:'Test Staff',revision:1}]}};
        if(name!=='keysuite_retire_staff_profile_v50103')throw Error('Legacy delete path used');
        if(args.p_confirmation){deleteAttempts++;return {data:{deleted:true,count:2}}}
        return {data:{name:'Test Staff',count:2,confirmation:'fixture-confirmation',customers:[
          {id:'live-a',name:'AAB',mode:'live',status:'active'},
          {id:'fixed-z',name:'ZZZ',mode:'fixed',status:'archived'}
        ]}};
      }})};
      $('staffManagement').classList.add('active');
      window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'staffManagement'}}));
    });
    await page.waitForSelector('[data-staff-delete]',{state:'attached'});
    await page.evaluate(() => document.querySelector('[data-staff-delete]').click());
    const confirmation=page.getByRole('dialog',{name:/Delete Staff pricing profile for Test Staff/});
    await confirmation.waitFor();
    assert.match(await confirmation.textContent(),/2 linked customer record/);
    assert.match(await confirmation.textContent(),/AAB · live/);
    assert.match(await confirmation.textContent(),/ZZZ · fixed · archived/);
    await confirmation.getByRole('button',{name:'Cancel'}).click();
    await page.locator('#staffDeleteTitle').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>deleteAttempts),0);
    await page.evaluate(() => document.querySelector('[data-staff-delete]').click());
    await confirmation.getByRole('button',{name:'Confirm Delete'}).click();
    await page.waitForFunction(()=>deleteAttempts===1&&!document.querySelector('[data-staff-delete]'));
    const authorization=await page.evaluate(async ()=>{
      window.KEYSUITE_SECURE_DATA.companies=[{name:'Legacy default to ignore on login'}];
      const records=[
        {id:'owner-record',company_id:'fixture',company_name:'Keylargo',customer_entity_key:'registered:fixture',contacts:[{name:'Ray Chan'}]},
        {id:'staff-record',company_id:'fixture',company_name:'Keylargo',customer_entity_key:'registered:fixture',contacts:[{name:'Karen'}]}
      ];
      let reads=0;
      const table={
        select:()=>({eq:()=>({order:async()=>{reads++;return {data:KEYSUITE_ACCESS.role==='owner'?records:[records[1]]}}})}),
        insert:()=>{throw Error('Customer initialization must be read-only')},
        upsert:()=>{throw Error('Customer initialization must be read-only')}
      };
      window.KeySuiteAuth={getClient:()=>({from:()=>table})};
      await KeySuiteCustomerStore.load();
      await KeySuiteCustomerStore.load();
      applyQuotationCustomerSelection('owner-record');
      const ownerCount=$('startContact').options.length;
      window.KEYSUITE_ACCESS={...KEYSUITE_ACCESS,role:'user',email:'staff@fixture.invalid'};
      window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS};
      await KeySuiteCustomerStore.load();
      applyQuotationCustomerSelection('staff-record');
      return {reads,ownerCount,staffContacts:[...$('startContact').options].slice(1).map(option=>option.textContent),ids:customers().map(row=>row.id)};
    });
    assert.deepEqual(authorization,{reads:3,ownerCount:3,staffContacts:['Karen'],ids:['staff-record']});
    await page.addScriptTag({url:origin+'/assembly.js'});
    await page.evaluate(()=>{
      window.KeySuiteAuth={getClient:()=>null};
      KeySuitePermissions.can=()=>true;
      window.KeySuiteV391.state.coreReady=true;
      window.KeySuiteV391.state.brands=[{id:'master',brand_name:'B.G.Reich',brand_type:'master'}];
      window.KeySuiteAuthority={state:{loaded:true},can:()=>true,isBrandSeriesAllowed:(_,series)=>['ES','ISO'].includes(series)};
      window.KeySuiteV40001CustomerBrandSettings.isPriceAllowed=(_,series,cid)=>cid==='staff-record'&&series==='ES';
      const finder=document.createElement('div');
      finder.id='ksDashboardDutyFinder';
      $('dashboard').append(finder);
    });
    await page.addScriptTag({url:origin+'/v40201-quick-selection.js'});
    await page.evaluate(()=>KeySuiteV40201Dashboard.renderPreference());
    assert.equal(await page.locator('#ks39442PrefGrid [data-pref-key="master|ES"]').count(),1);
    assert.equal(await page.locator('#ks39442PrefGrid [data-pref-key="master|ISO"]').count(),0);
    for(const type of ['pumpset','system']){
      const current=await page.evaluate(async type=>{
        await KeySuiteAssembly.open(type);
        return {draft:KeySuiteAssembly.getCurrentDraft()?.customer_id,select:$('assemblyCustomer').value,
          options:$('assemblyCustomer').options.length};
      },type);
      assert.deepEqual(current,{draft:'staff-record',select:'staff-record',options:2});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS Dashboard and Quotation customer routing, verified-identity grouping, Staff preview/cancel/confirm, component descriptions and ES amounts, shaft toggle and round/oval VMS quotations.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode=1; });
