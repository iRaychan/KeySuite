'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');

module.exports=async function corrective({page,origin,output}){
  await page.emulateMedia({media:'screen'});
  await page.evaluate(()=>document.body.classList.remove('print-complete'));
  const addScript=file=>page.addScriptTag({url:origin+'/'+file});
  const items=()=>page.evaluate(()=>getQuoteItems());
  const quoteButton=frame=>frame.locator('#keysuiteAddToQuotation');
  await page.evaluate(()=>{
    setQuoteItems([]);
    window.correctiveAlerts=[];
    window.alert=message=>correctiveAlerts.push(message);
    const master={id:'bgr',brand_type:'master',brand_name:'B.G.Reich'};
    window.KeySuiteV391=window.KeySuiteV40001={
      state:{brands:[master],selectedFamily:'HSC',selectedBrandId:'bgr'},
      defaultPricingBrand:()=>master.id,brandContext:()=>({id:'bgr',name:'B.G.Reich',family:'HSC'})
    };
    window.correctiveAccess=true;
    window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>{
      await new Promise(resolve=>setTimeout(resolve,35));
      return correctiveAccess;
    }};
    const category=KEYSUITE_SECURE_DATA.categories[0];
    category.productRules.MOTOR={currencies:['MYR'],margin:.2};
    const motor={id:'fixture-420',model:'3BM420-4',hp:420,pole:4,efficiencyClass:'IE3',priceMyr:30000};
    const coupling={id:'fixture-fcl400',model:'FCL 400',componentType:'pin_bush',priceMyr:1200};
    Object.assign(KEYSUITE_SECURE_DATA,{motorProducts:[motor],couplingProducts:[coupling]});
    KeySuiteMotor.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteCoupling.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteBaseplate.setHscCosting(KeySuiteBaseplate.getSettings('ES'));
  });
  const frame=page.frame({url:/family=HSC/});
  assert(frame);
  for(const head of [85,92]){
    await page.evaluate(()=>{setQuoteItems([]);KeySuiteApp.showPage('selectorHsc');});
    await frame.waitForFunction(()=>document.getElementById('run').textContent==='Select');
    await frame.evaluate(head=>{
      $('material').value='CI / SS / SS';$('sealType').value='Mechanical Seal';
      $('flow').value='800';$('head').value=String(head);run();
      $('bareShaft').checked=false;renderAll();
    },head);
    await quoteButton(frame).evaluate(button=>{button.click();button.click();});
    await page.waitForFunction(()=>getQuoteItems().length||document.querySelector('dialog[open]')||
      correctiveAlerts.length,{},{timeout:5000});
    const rows=await items();
    assert.equal(rows.length,1,JSON.stringify(await page.evaluate(()=>({alerts:correctiveAlerts,dialog:document.querySelector('dialog[open]')?.textContent}))));
    assert.equal(await page.getByRole('heading',{name:'Enter selling price'}).count(),0);
    const item=rows[0];
    assert.match(item.description,/Capacity: 800 m³\/hr @ (85|92) Mtr/);
    assert.equal(Number(item.headValue),head);
    assert.match(item.description,/B\.G\.Reich Horizontal Split Case Pump Model: HSC 250-200-520/);
    assert.match(item.description,/420HP 4Pole IE3 Motor \(415V \/ 3Ph \/ 50Hz\)/);
    assert.match(item.description,/Baseplate with Flexible Coupling/);
    assert.match(item.description,/Suction & Discharge: DN250 x DN200/);
    assert.match(item.description,/Pump Material: CI \/ SS \/ SS \/ Mechanical Seal/);
    assert(Number(item.unitPrice)>0);
    console.log(`PASS HSC 800 @ ${head}, repeated in-flight action, one automatic complete-set item at RM ${item.unitPrice}, matching identity, no fallback`);
  }
  await page.evaluate(()=>{
    setQuoteItems([]);correctiveAlerts.length=0;correctiveAccess=false;
    KeySuiteApp.showPage('selectorHsc');
  });
  await quoteButton(frame).evaluate(button=>button.click());
  await page.waitForFunction(()=>correctiveAlerts.some(text=>text.includes('must both allow')));
  assert.equal((await items()).length,0);
  assert.equal(await page.getByRole('heading',{name:'Enter selling price'}).count(),0);
  await page.evaluate(async()=>{
    correctiveAccess=true;correctiveAlerts.length=0;
    KEYSUITE_SECURE_DATA.categories[0].productRules.HSC.currencies=['MYR'];
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
  });
  await frame.evaluate(()=>{$('bareShaft').checked=true;renderAll();});
  await quoteButton(frame).evaluate(button=>button.click());
  const fallback=page.locator('dialog[open]').filter({hasText:'Enter selling price'});
  await fallback.waitFor();
  assert.match(await fallback.innerText(),/Horizontal Split Case Pump/);
  await fallback.getByRole('button',{name:'Cancel'}).click();
  assert.equal((await items()).length,0);
  await quoteButton(frame).evaluate(button=>button.click());
  await fallback.locator('input').fill('31000');
  await fallback.getByRole('button',{name:'Add to quotation'}).click();
  await page.waitForFunction(()=>getQuoteItems().length===1);
  assert.equal((await items())[0].unitPrice,31000);
  console.log('PASS HSC denied authorization, real missing-source fallback, cancel with zero lines and confirm with exactly one manual line');

  await page.evaluate(()=>{
    setQuoteItems([]);correctiveAlerts.length=0;
    KEYSUITE_SECURE_DATA.categories[0].productRules.HSC.currencies=['USD'];
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteApp.showPage('productHSC');
    $('hscSearch').value='250-200-520';$('hscSearch').dispatchEvent(new Event('input'));
    $('hscMaterial').value='CI / SS / SS';$('hscSealType').value='Mechanical Seal';
    $('hscSealType').dispatchEvent(new Event('change'));
  });
  await page.locator('#hscProducts [data-action="Quote"]').click();
  await page.waitForFunction(()=>getQuoteItems().length===1);
  assert.match((await items())[0].description,/\(Bare shaft pump only\)/);
  assert.equal(await page.getByRole('heading',{name:'Enter selling price'}).count(),0);
  const savedPump=await page.evaluate(()=>{
    const row=getQuoteItems()[0],customer=KeySuiteApp.getPricingCustomerId();
    return KeySuiteManualPrice.checkHscComponents([{pricingSource:{product_family:'ASSEMBLY',assembly_items:[row]}}],customer);
  });
  assert.equal(savedPump,true);
  console.log('PASS HSC Product → Quote (one auto-priced bare shaft line) and nested HSC BOM access');

  await page.evaluate(()=>{setQuoteItems([]);KeySuiteApp.showPage('productHSC');});
  await page.locator('#hscProducts [data-action="Curve"]').click();
  await frame.waitForFunction(()=>document.getElementById('run').textContent==='Plot');
  await frame.evaluate(()=>{
    $('flow').value='800';$('head').value='92';run();
    $('bareShaft').checked=false;renderAll();
  });
  await frame.locator('#manualCouplingType').selectOption('Pin & Bush');
  await quoteButton(frame).evaluate(button=>button.click());
  await page.waitForFunction(()=>getQuoteItems().length===1);
  assert.match((await items())[0].description,/420HP 4Pole IE3 Motor/);
  assert.match((await items())[0].description,/Baseplate with Pin & Bush Coupling/);
  assert.equal(await page.getByRole('heading',{name:'Enter selling price'}).count(),0);
  await page.evaluate(()=>setQuoteItems([]));
  await frame.locator('#keysuiteAddToAssembly').evaluate(button=>button.click());
  await page.waitForFunction(()=>KeySuiteAssembly.getCurrentDraft()?.items.some(item=>item.pricingSource?.product_family==='HSC'));
  await page.evaluate(async()=>{correctiveAccess=false;await KeySuiteAssembly.toQuotation();});
  assert.equal((await items()).length,0);
  await page.evaluate(async()=>{correctiveAccess=true;await KeySuiteAssembly.toQuotation();});
  assert.equal((await items()).length,1);
  assert.match((await items())[0].description,/Horizontal Split Case Pump/);
  await page.evaluate(async()=>{setQuoteItems([]);await KeySuiteAssembly.toSystem();});
  assert.equal(await page.evaluate(()=>KeySuiteAssembly.getCurrentDraft().assembly_type),'system');
  await page.evaluate(async()=>{correctiveAccess=false;await KeySuiteAssembly.toQuotation();});
  assert.equal((await items()).length,0);
  console.log('PASS HSC Product Curve quote, Assembly/Pumpset quote, and denied nested HSC System and Pumpset quote');

  await addScript('manifold.js');
  await page.evaluate(()=>{
    correctiveAccess=true;
    const category=KEYSUITE_SECURE_DATA.categories[0];
    category.productRules.MANIFOLD={currencies:['MYR'],margin:.2};
    const record=(section,model,variants)=>({id:section+model,section,model,variants});
    const manifoldProducts=[
      record('branch','DN25',[{code:'GI_THREAD_10',priceMyr:300},{code:'SS_FLANGE_25',priceMyr:400}]),
      record('header','GI DN65',[{pumpQty:2,priceMyr:2004}]),
      record('header','SS DN80',[{pumpQty:3,priceMyr:2450}]),
      record('tank_fitting','24L',[{code:'FITTING',priceMyr:20}])
    ];
    const gwsProducts=[{id:'tank-24',model:'24L fixture',sizeLitres:24,pressureBar:10},
      {id:'tank-60',model:'60L fixture',sizeLitres:60,pressureBar:16}];
    const data={...KEYSUITE_SECURE_DATA,manifoldProducts,gwsProducts};
    KeySuitePricing.init(data,KEYSUITE_ACCESS);
    KeySuiteManifold.init(data,KEYSUITE_ACCESS);
    setQuoteItems([]);KeySuiteApp.showPage('productManifold');
  });
  await page.locator('#manifoldConnection').selectOption('THREAD_8');
  await page.locator('#manifoldHeaderDn').selectOption('DN65');
  await page.locator('#manifoldTankSize').selectOption('24L');
  const price=await page.locator('#manifoldPriceSummary .manifold-total').innerText();
  await page.locator('#manifoldPressureTank').selectOption('tank-24');
  assert.equal(await page.locator('#manifoldPriceSummary .manifold-total').innerText(),price);
  await page.locator('#manifoldAddQuotation').click();
  await page.waitForFunction(()=>getQuoteItems().length===1);
  const exact=(await items())[0];
  const description=[
    'Baseplate in mild steel, GI manifold 2.½" inlet & 2.½" outlet',
    'Isolation valves on the suction and discharge ports of each pump',
    'Check valve on the discharge port of each pump @ 1 Lot',
    '1 pressure gauge on the discharge manifold @ 1 Lot',
    '24L 10Bar Pressure Tank @ 1 no'
  ].join('\n');
  assert.equal(exact.model,'Manifold 2.5" · 2 Pumps · Thread @ 10 Bar');
  assert.equal(exact.description,description);
  assert.equal(exact.unitPrice,3310);
  await page.evaluate(()=>{
    document.querySelector('.duplicate-quote-item').click();
    copyQuoteItemToClipboard(getQuoteItems()[0]);pasteQuoteItem();
    setQuoteItems(JSON.parse(JSON.stringify(getQuoteItems())));
  });
  assert.deepEqual((await items()).map(row=>row.description),Array(3).fill(description));
  for(const template of ['', 'tesk-test']){
    await page.evaluate(({template,exact})=>{
      setQuoteItems([exact]);
      KeySuiteTemplates.selectForCustomer(template,{applyDefaults:true});
      buildPrintQuotation();
    },{template,exact});
    const doc=page.locator('#printQuotationDocument');
    assert((await doc.innerText()).includes('24L 10Bar Pressure Tank @ 1 no'));
    assert.equal(await doc.locator('.print-cover').count(),1);
    assert.equal(await doc.locator('.print-cover .print-quote-line').count(),0);
    if(output&&!process.argv.includes('--webkit')){
      await page.emulateMedia({media:'print'});
      await page.evaluate(()=>document.body.classList.add('print-complete'));
      await page.pdf({path:path.join(output,`Manifold-${template?'TESK':'Keylargo'}.pdf`),preferCSSPageSize:true,printBackground:true});
      await page.evaluate(()=>document.body.classList.remove('print-complete'));
      await page.emulateMedia({media:'screen'});
    }
  }
  const showManifold=()=>page.evaluate(()=>KeySuiteApp.showPage('productManifold'));
  await showManifold();
  await page.locator('#manifoldMaterial').selectOption('SS');
  await page.locator('#manifoldHeaderDn').selectOption('DN80');
  await page.locator('#manifoldConnection').selectOption('FLANGE_25');
  await page.locator('#manifoldPumpQty').selectOption('3');
  await page.locator('#manifoldTankSize').selectOption('');
  await page.locator('#manifoldPressureTank').selectOption('tank-60');
  await page.locator('#manifoldPressureTankQty').fill('2');
  await page.locator('#manifoldAddQuotation').click();
  await page.waitForFunction(()=>getQuoteItems().length===2);
  const variant=(await items())[1];
  assert.equal(variant.model,'Manifold 3" · 3 Pumps · Flange @ 25 Bar');
  assert.match(variant.description,/SS manifold 3" inlet & 3" outlet/);
  assert.match(variant.description,/60L 16Bar Pressure Tank @ 2 nos/);
  await showManifold();
  await page.locator('#manifoldPressureTank').selectOption('');
  await page.locator('#manifoldAddQuotation').click();
  await page.waitForFunction(()=>getQuoteItems().length===3);
  const noTank=(await items())[2];
  assert.equal(noTank.unitPrice,variant.unitPrice);
  assert.doesNotMatch(noTank.description,/Pressure Tank/);
  console.log('PASS Manifold Only exact RM 3,310 quote, fraction and accessories; SS 3-inch 3-pump configuration, alternate tank quantity and no tank; clone, clipboard, item reload and both PDF templates');

  await addScript('quotation-history-v50087.js');
  const history=await page.evaluate(async exact=>{
    const savedRows=new Map();
    const originalClient=KeySuiteAuth.getClient;
    KeySuiteAuth.getClient=()=>({rpc:async(name,args)=>{
      if(name==='keysuite_save_quotation_v50037'){
        const saved=structuredClone(args.p_quotation);
        savedRows.set(saved.id,saved);
        return {data:{status:'saved',saved}};
      }
      if(name==='keysuite_history_page_v50087')return {data:{rows:[],recent:[],facets:{},metrics:{}}};
      return originalClient().rpc(name,args);
    }});
    window.KeySuiteQuotationReferences={registerUsed:async()=>{}};
    setQuoteItems([exact]);setQuoteNoValue('QA-2612-0001');
    if(!await saveQuote({silent:true}))throw Error('Fixture quotation save failed: '+correctiveAlerts.join(', '));
    const id=currentQuote().id;
    loadQuote(id);
    const reopened=getQuoteItems()[0].description;
    persistQuoteStatus('sealed','sealed');
    const sealedBefore=getQuoteItems()[0].description;
    await reviseQuotation();
    const revision=getQuoteItems()[0].description;
    const revisionNo=currentQuote().no;
    loadQuote(id);
    return {reopened,sealedBefore,revision,revisionNo,sealedAfter:getQuoteItems()[0].description,sealed:isQuotationSealed()};
  },exact);
  assert.deepEqual(history,{reopened:description,sealedBefore:description,revision:description,
    revisionNo:'QA-2612-0001-R1',sealedAfter:description,sealed:true});
  console.log('PASS Manifold description preserved through mocked Save and Reopen, Seal and Revise; original fixture still sealed');

  await page.evaluate(()=>{
    window.prefFixture={
      'fixture-customer':{keys:['bgr|HSC'],price_keys:['bgr|ES'],brand_enabled:{bgr:true}},
      fixed:{keys:['bgr|HSC'],price_keys:['bgr|ES']},
      live:{keys:['bgr|HSC'],price_keys:['bgr|ES','bgr|HSC']}
    };
    window.KeySuiteAuth={getClient:()=>({rpc:async(name,args)=>{
      if(name==='keysuite_get_customer_price_preference_v41710')return {data:structuredClone(prefFixture[args.p_customer_id])};
      if(name==='keysuite_save_customer_price_preference_v41710'){
        prefFixture[args.p_customer_id]=structuredClone(args.p_selection);
        return {data:args.p_selection};
      }
      if(name==='keysuite_customer_price_access_v50101'){
        const [brand,group]=args.p_key.split('|');
        return {data:prefFixture[args.p_customer].price_keys.includes(args.p_key)&&KeySuiteAuthority.isBrandSeriesAllowed(brand,group)};
      }
      return {data:null};
    }})};
  });
  await addScript('v40407-role-authority.js');
  await addScript('v40001-customer-brand-settings.js');
  const permissions=await page.evaluate(async()=>{
    const api=KeySuiteV40001CustomerBrandSettings,cid='fixture-customer',key='bgr|HSC';
    KeySuiteAuthority.setAccess({role:'owner'});
    KeySuiteAuthority.setScope({keys:['bgr|*']});
    for(const id of [cid,'live','fixed'])await api.loadPreference(id,{force:true});
    const initial=[api.isPriceAllowed('bgr','HSC',cid),api.isPriceAllowed('bgr','HSC','live'),
      api.isPriceAllowed('bgr','HSC','fixed')];
    const host=document.createElement('div');
    document.body.appendChild(host);
    const read=api.mountStaffPricePreferences(host,prefFixture[cid].price_keys,true);
    const master=host.querySelector('[data-v41710-price-brand-toggle="bgr"]');
    const partial=master.indeterminate&&!master.checked&&!read().includes(key);
    master.click();
    const full=master.checked&&!master.indeterminate&&read().includes(key);
    host.remove();
    const saved=await api.savePreference(cid,{keys:[key],price_keys:['bgr|ES',key]});
    await api.loadPreference(cid,{force:true});
    const owner=[api.isSelectionAllowed('bgr','HSC',cid),await api.checkPriceAccess('bgr','HSC',cid)];
    KeySuiteAuthority.setAccess({role:'sales'});
    KeySuiteAuthority.setScope({keys:['bgr|ES']});
    await api.loadPreference(cid,{force:true});
    const blocked=[api.isPriceAllowed('bgr','HSC',cid),await api.checkPriceAccess('bgr','HSC',cid)];
    KeySuiteAuthority.setScope({keys:['bgr|ES',key]});
    await api.loadPreference(cid,{force:true});
    const allowed=[api.isPriceAllowed('bgr','HSC',cid),await api.checkPriceAccess('bgr','HSC',cid)];
    return {initial,partial,full,saved:saved.price_keys,owner,blocked,allowed,fixed:prefFixture.fixed.price_keys};
  });
  assert.deepEqual(permissions,{initial:[false,true,false],partial:true,full:true,saved:['bgr|ES','bgr|HSC'],
    owner:[true,true],blocked:[false,false],allowed:[true,true],fixed:['bgr|ES']});
  console.log('PASS HSC preference browser fixture, Owner and sales role intersection, explicit save and forced reload, partial and All Series, inherited Live / Fixed response fixtures and preserved unticked series');
};
