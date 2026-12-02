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
      window.KEYSUITE_SECURE_DATA = {users: [
        {email:'a@fixture.invalid', name:'A Customer Owner'}, {email:'b@fixture.invalid', name:'B Customer Owner'}
      ]};
    });
    for (const file of ['release-version.js', 'permissions.js', 'payment-terms.js', 'commercial-identity.js', 'app.js', 'manual-price-v50011.js', 'motor.js', 'coupling.js', 'baseplate.js', 'staff-v50095.js']) {
      await page.addScriptTag({url: origin + '/' + file});
    }
    await page.evaluate(() => {
      const common = {company:'Example Sdn Bhd', companyPhone:'0360942099', terms:'30', pricingCategoryId:'fixture-pricing', contacts:[]};
      const customers = [
        {...common, id:'example-a', classification:'Keylargo', assignedUserEmail:'a@fixture.invalid', address:'First office'},
        {...common, id:'example-b', classification:'Other', assignedUserEmail:'b@fixture.invalid', address:'Second office', staffProfileId:'staff-a'}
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
      const data = {categories:[{id:'fixture-pricing'}], motorProducts:[{id:'motor',model:'3BM50-4',efficiencyClass:'IE3',hp:50,pole:4, priceMyr:5000}],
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
    assert.equal(coupling.description,'Pin & Bush Coupling for ES 80-26 c/w 50HP 2P');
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
    await page.evaluate(() => {
      $('productBaseplateEsButton').click();
      const change = (id,value) => { $(id).value=value; $(id).dispatchEvent(new Event('change')); };
      change('productBaseplateEsSeries','80');
      change('productBaseplateEsModel','80-26');
      change('productBaseplateEsMotorHp','50');
      $('productBaseplateQuote').click();
    });
    await page.waitForFunction(() => getQuoteItems().length === 3);
    const baseplate = await page.evaluate(() => getQuoteItems()[2]);
    assert.equal(baseplate.model,'ES Baseplate 2½" × 5"');
    assert.equal(baseplate.description,'Baseplate for ES 80-26 c/w 50HP 2P');
    assert.equal(baseplate.unitPrice,1550);
    assert.equal(baseplate.baseplateData.L3,1136);
    assert.equal(baseplate.baseplateData.W1,530);

    const chcDescriptions = await page.evaluate(async () => {
      window.KeySuitePricing.findPrice = () => ({product:{id:'chc'}, calc:{finalPrice:2150}});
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
      return getQuoteItems().slice(3).map(item => item.description);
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

    await page.evaluate(() => {
      window.KeySuitePermissions.level = () => 'full';
      window.KeySuiteAuth = {getClient:()=>({rpc:async (_,args)=>args.p_action==='list'
        ? {data:{users:[],profiles:[{id:'staff-a',staff_name:'Test Staff'}]}}
        : {error:{code:'23503',message:'violates foreign key constraint "ks_customers_staff_pricing_profile_id_fkey"'}}})};
      $('staffManagement').classList.add('active');
      window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'staffManagement'}}));
    });
    await page.waitForSelector('[data-staff-delete]',{state:'attached'});
    await page.evaluate(() => document.querySelector('[data-staff-delete]').click());
    await page.waitForFunction(() => $('staffStatus').textContent.includes('Cannot delete Test Staff'));
    assert.match(await page.locator('#staffStatus').textContent(),/customer pricing is linked.*Example Sdn Bhd/);
    assert.equal(await page.locator('[data-staff-delete]').count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS customer grouping, Staff FK message, standalone component descriptions, shaft toggle, and round/oval VMS quotations.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode=1; });
