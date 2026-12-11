'use strict';
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://keysuite-fixture.invalid',out=process.env.KEYSUITE_TEST_OUTPUT;
const report=[];
const pass=(name,actual)=>{report.push({name,status:'PASS',actual});console.log('PASS',name,JSON.stringify(actual))};
const fail=(name,error)=>{report.push({name,status:'FAIL',actual:error.message});console.error('FAIL',name,error.message)};
async function check(name,fn){if(process.env.KEYSUITE_CHECK&&!name.includes(process.env.KEYSUITE_CHECK))return;try{pass(name,await fn())}catch(e){fail(name,e)}}
(async()=>{
 const isWebkit=process.argv.includes('--webkit');const browser=isWebkit?await webkit.launch():await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1320,height:960}});
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   if(['/stock-fixture','/quote-fixture'].includes(u.pathname))return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')});
   const file=path.resolve(root,'.'+u.pathname);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
   if(u.pathname==='/selector-es/index.html'){
     const html=fs.readFileSync(file,'utf8').replace(' window.KeySuiteInstallEngineSelector?.({', ' Object.assign(window,{qaMaterial:esMaterialTechnical,qaReport:()=>buildReport(current()),qaRun:run});\n window.KeySuiteInstallEngineSelector?.({');
     return route.fulfill({contentType:'text/html',body:html});
   }
   return route.fulfill({path:file});
  });
  for(const family of ['kv','cr','bgf','g1','es']){
   await check('Selection '+family.toUpperCase(),async()=>{
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
     await page.goto(origin+'/selector-'+family+'/index.html');
     const es=family==='es';
     await page.locator('#flow').fill(family==='bgf'?'8':'30');
     await page.locator('#head').fill(family==='bgf'?'20':'30');
     await page.locator(es?'#flowUnit':'#fu').selectOption('m3h');
     await page.locator(es?'#headUnit':'#hu').selectOption('m');
     await page.locator(es?'#run':'#go').click();
     await page.waitForTimeout(400);
     const geometry=await page.evaluate(()=>({
       chart:!!document.querySelector('.chart-main svg path[d], .chart-card svg path[d], .chart-main svg polyline, #out svg, #headChart svg path[d], #headChart svg polyline'),
       main:Math.round(document.querySelector('main').getBoundingClientRect().width),
       overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
       selected:document.querySelector('.selection-model')?.textContent?.trim()||document.querySelector('#out')?.innerText.slice(0,120)||document.querySelector('#headChart')?.innerText.slice(0,120)||'',
       actionOverflow:[...document.querySelectorAll('.keysuite-header-actions button')].filter(b=>b.offsetWidth>0).some(b=>b.getBoundingClientRect().right>innerWidth+1)
     }));
     assert(geometry.chart,JSON.stringify(geometry));assert(!geometry.actionOverflow);assert(geometry.overflow<=1);assert.deepEqual(errors,[]);
     if(['kv','cr','bgf'].includes(family))assert(geometry.main<=1480,JSON.stringify(geometry));
     await page.setViewportSize({width:900,height:800});
     await page.waitForTimeout(120);
     geometry.narrowOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     if(family==='es'&&isWebkit){assert.equal(geometry.narrowOverflow,58,'ES narrow WebKit overflow differs from exact .003 baseline');}else assert(geometry.narrowOverflow<=1);
     if(family==='es'){
      await page.locator('#material').selectOption('CI / BZ / SS');
      const brass=await page.evaluate(()=>window.qaMaterial?.());
      assert.equal(brass.impeller,'Brass');assert.equal(brass.casing,'Cast Iron');assert.equal(brass.shaft,'Stainless Steel');
      const html=await page.evaluate(()=>window.qaReport?.());
      assert(html.includes('Brass')&&html.includes('Stainless Steel'));geometry.brass=brass;
      await page.locator('#sealType').selectOption('Gland Packing');const gland=await page.evaluate(()=>({material:qaMaterial(),html:qaReport()}));assert.equal(gland.material.shaftSeal,'Gland Packing');assert(gland.html.includes('Brass')&&gland.html.includes('Gland Packing'));geometry.gland=gland.material;
      if(out&&!isWebkit){for(const [report,filename] of [[html,'ES-Brass-Performance-fixture.pdf'],[gland.html,'ES-Brass-Gland-Packing-fixture.pdf']]){
        // The production report opens the system print dialog asynchronously. The fixture prints via
        // Playwright; suppress only report scripts in the isolated page to prevent competing print calls.
        const pdfPage=await ctx.newPage();try{await pdfPage.setContent(report.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));await pdfPage.pdf({path:path.join(out,filename),preferCSSPageSize:true,printBackground:true});}finally{await pdfPage.close();}
      }}
     }
     if(out)await page.screenshot({path:path.join(out,(isWebkit?'webkit-selection-':'selection-')+family+'.png'),fullPage:false});
     return geometry;
    }finally{await page.close();}
   });
  }
  await check('KV Product Curve original and new V1.8 models',async()=>{
    const page=await ctx.newPage();try{
     await page.goto(origin+'/tests/v50115-kv-product.html');
     await page.waitForFunction(()=>document.getElementById('results').textContent.includes('DONE'),{},{timeout:40000}).catch(()=>{});
     const result=await page.locator('#results').textContent();
     assert(!/FAIL|Error/.test(result),result);assert((result.match(/PASS/g)||[]).length>=6,result);
     return result;
    }finally{await page.close();}
  });
  await check('Quotation capacity editor and saved snapshot in browser',async()=>{
    const page=await ctx.newPage();try{
     await page.goto(origin+'/quote-fixture');
     await page.evaluate(()=>{
       window.KEYSUITE_ACCESS={email:'owner@fixture.invalid',role:'owner',company_id:'fixture',quotation_prefix:'QA'};
       window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS,display_name:'Fixture Owner'};
       document.getElementById('appView').classList.remove('hidden');
       document.getElementById('loginView').classList.add('hidden');
       window.KEYSUITE_SECURE_DATA={categories:[],users:[]};
     });
     for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','commercial-duty-v50116.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','quotation-templates.js'])await page.addScriptTag({url:origin+'/'+file});
     await page.evaluate(()=>{
       const customer={id:'fixture-customer',company:'Fixture Customer',pricingCategoryId:'fixture-cat',contacts:[]};
       store.set('ks_customers',[customer]);refreshCustomers();applyQuotationCustomerSelection(customer.id,{refreshPrices:false});
       quotationReferenceAllocated=true;
       setQuoteItems([]);
       document.getElementById('quoteItems').innerHTML='';
       const line={model:'New System',description:'B.G.Reich Vertical Multistage Pump Model: KVN 100-50-1\nc/w\t37kW Motor\nc/w\tSS Manifold\nc/w\t100 litres (16 bar) tank',qty:1,unitPrice:12345,
        sourceType:'system',displayCapacity:false,capacityValue:'30',capacityUnit:'m³/hr',headValue:'30',headUnit:'Mtr',
        pricingSource:{product_family:'ASSEMBLY',source_kind:'SYSTEM',carried_final_price:true,pricing_mode:'carried_final',calculated_price:12345}};
       quoteItemRow(line);
       quoteItemRow({model:'KV 28-30',description:'B.G.Reich Vertical Multistage Pump Model: KV 28-30',qty:1,unitPrice:1000,pumpData:{raw_flow:30,raw_head:30,flow_unit:'m3h',head_unit:'m'},pricingSource:{product_family:'KV',manual_override:true}});
       window.qaHistorical='Original manual **text**\nHistorical wording';
       quoteItemRow({model:'Historic System',description:qaHistorical,descriptionManuallyEdited:true,qty:1,unitPrice:555,pricingSource:{product_family:'ASSEMBLY',carried_final_price:true}},{restored:true});
       showPage('quotation');setAllItemsCollapsed(false);
     });
     const row=page.locator('.quote-item').first();
     const toggle=row.locator('.item-display-capacity');assert(await toggle.isVisible());assert(!(await toggle.isChecked()));
     assert.equal(await row.locator('.item-capacity-value').inputValue(),'30');assert(await row.locator('.item-capacity-value').isDisabled());
     await toggle.check();console.log('Capacity after enable',await row.evaluate(r=>({model:r.querySelector('.item-model').value,description:r.querySelector('.item-description').value,state:quoteCapacityState(r)})));assert.equal(await row.locator('.item-model').inputValue(),'New System -- 30 m³/hr @ 30 Mtr','after enabling');
     assert.match(await row.locator('.item-description').inputValue(),/^Capacity: 30 m³\/hr @ 30 Mtr/);
     await toggle.uncheck();assert.equal(await row.locator('.item-model').inputValue(),'New System');assert(!(/^Capacity:/).test(await row.locator('.item-description').inputValue()));
     assert.equal(await row.locator('.item-capacity-value').inputValue(),'30');
     await toggle.check();
     const flow=row.locator('.item-capacity-value'),head=row.locator('.item-head-value');
     await flow.fill('');await flow.pressSequentially('30.');assert.equal(await flow.inputValue(),'30.');
     await flow.pressSequentially('25');await head.fill('');await head.pressSequentially('0.125');
     await row.locator('.item-capacity-unit').selectOption('L/min');await row.locator('.item-head-unit').selectOption('bar');
     assert.equal(await flow.inputValue(),'30.25');assert.equal(await head.inputValue(),'0.125');
     assert.match(await row.locator('.item-description').inputValue(),/^Capacity: 30.25 L\/min @ 0.125 bar/);
     const geometry=await row.locator('.quote-capacity-row').evaluate(e=>({display:getComputedStyle(e).display,overflow:getComputedStyle(e).overflowX,center:[...e.children].slice(0,4).map(x=>Math.round(x.getBoundingClientRect().top+x.getBoundingClientRect().height/2))}));assert.equal(geometry.display,'flex');assert.equal(geometry.overflow,'auto');assert(Math.max(...geometry.center)-Math.min(...geometry.center)<=2);
     await flow.fill('30');await head.fill('30');await row.locator('.item-capacity-unit').selectOption('m³/hr');await row.locator('.item-head-unit').selectOption('Mtr');
     const kv=page.locator('.quote-item').nth(1);assert.equal(await kv.locator('.item-capacity-value').inputValue(),'30');assert.equal(await kv.locator('.item-head-value').inputValue(),'30');
     const historic=page.locator('.quote-item').nth(2);assert.equal(await historic.locator('.item-description').inputValue(),'Original manual **text**\nHistorical wording');
     await page.evaluate(()=>{const saved=[...document.querySelectorAll('.quote-item')].map(completeQuoteItemData);setQuoteItems(JSON.parse(JSON.stringify(saved)));setAllItemsCollapsed(false);});
     assert.equal(await page.locator('.quote-item').first().locator('.item-model').inputValue(),'New System -- 30 m³/hr @ 30 Mtr','after save/reopen fixture');
     assert.equal(await page.locator('.quote-item').nth(2).locator('.item-description').inputValue(),'Original manual **text**\nHistorical wording');
     if(out)await page.screenshot({path:path.join(out,isWebkit?'webkit-quotation-capacity.png':'quotation-capacity.png'),fullPage:false});
     return {systemCapacity:'30 m³/hr @ 30 Mtr',toggleRetainsValues:true,rawKVSelection:true,restoredHistoricalExact:true};
    }finally{await page.close();}
  });
  await check('Stock Check/Movement/SN Search actual browser interaction',async()=>{
   const snap=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/v50115-browser-state.json'),'utf8'));
   const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(origin+'/stock-fixture');
    await page.evaluate(s=>{
      document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');
      window.KEYSUITE_ACCESS={company_id:'test-links'};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async()=>({data:s,error:null})})};
    },snap);
    await page.addScriptTag({url:origin+'/keystock-v100.js'});
    await page.evaluate(()=>{document.dispatchEvent(new Event('DOMContentLoaded'));document.querySelectorAll('.page.active').forEach(x=>x.classList.remove('active'));document.getElementById('keyStock').classList.add('active');return KeyStock.refresh()});
    const pos=snap.ledger.positions.find(r=>r.serials?.includes('0005R')),cfg=snap.configurations.find(c=>c.id===pos.configuration_id);
    await page.locator('[data-stock-detail="'+cfg.item_key+'"]').click();
    const bucket=page.locator('[data-bucket]').first();await bucket.click();
    assert(await page.locator('.stock-configuration-batches th').allTextContents().then(x=>x.includes('Label')));
    assert.equal(await page.locator('[data-row-action="cannibalise"]').first().textContent(),'C');
    const blue=await page.locator('[data-row-action="cannibalise"]').first().evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(blue,'rgb(204, 228, 250)');
    await page.locator('[data-detail-section="critical"] > summary').click();assert.match(await page.locator('[data-detail-section="critical"]').textContent(),/Critical Cover/);
    assert(!(await page.locator('summary').allTextContents()).includes('Physical Component Availability'));
    const edit=page.locator('#stockEdit');await edit.scrollIntoViewIfNeeded();const rect=await edit.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.waitForTimeout(3100);await page.mouse.up();
    assert.match(await edit.textContent(),/Done Editing/);assert(await page.locator('[data-edit-position]').count()>0);
    await edit.click();
    // Navigate from the actual row actions and make sure each carries its selected batch.
    for(const action of ['receive','reserve','cannibalise']){
      await page.locator('[data-row-action="'+action+'"][data-position="'+pos.id+'"]').click();
      if(action==='reserve'){
        assert.equal(await page.locator('#stockReservationForm [name="configuration_id"]').inputValue(),pos.configuration_id);
        assert.equal(await page.locator('#stockReservationForm [name="po_no"]').count(),1);
        assert.equal(await page.locator('#stockReservationForm [name="invoice_no"]').count(),0);
      }else{
        assert.equal(await page.locator('#stockMovementAction').inputValue(),action);
        assert.equal(await page.locator('#stockMovementForm [name="position_id"]').inputValue(),pos.id);
      }
      if(action==='cannibalise'){await page.locator('#stockMovementForm [name="cannibalise_mode"]').selectOption('replace');assert(await page.locator('[name="old_option"]').isVisible());assert(await page.locator('[name="spare_source"]').isVisible());}
      await page.locator('[data-tab="check"]').click();await page.locator('[data-stock-detail="'+cfg.item_key+'"]').click();
      const summary=page.locator('[data-bucket]').first();if(await summary.getAttribute('aria-expanded')!=='true')await summary.click();
    }
    const btn=page.locator('[data-row-action="issue"][data-position="'+pos.id+'"]');await btn.click();
    const input=n=>page.locator('#stockMovementForm [name="'+n+'"]');
    assert.equal(await page.locator('#stockMovementAction').inputValue(),'issue');
    assert.equal(await input('position_id').inputValue(),pos.id);
    assert.equal(await input('batch_method').inputValue(),'manual');
    assert.equal(await input('quantity').inputValue(),'');
    await input('quantity').fill('1');await input('reason').fill('Fixture long reason for checking preserved text');
    await input('customer_name').fill('Fixture very long customer');await input('invoice_no').fill('INV-123');
    await input('serials').fill('0005R');
    assert.match(await page.locator('[data-serial-count]').textContent(),/1 of 1/);
    const colors=await Promise.all(['position_id','quantity','reason'].map(n=>input(n).evaluate(el=>getComputedStyle(el).backgroundColor)));
    assert.deepEqual(colors,['rgb(255, 243, 191)','rgb(223, 240, 216)','rgb(251, 226, 226)']);
    await page.locator('#stockMovementAction').selectOption('reserve');
    assert.equal(await input('position_id').inputValue(),pos.id);assert.equal(await input('quantity').inputValue(),'1');
    assert.equal(await input('reason').inputValue(),'Fixture long reason for checking preserved text');
    assert.equal(await input('customer_name').inputValue(),'Fixture very long customer');assert.equal(await input('invoice_no').count(),0);assert.equal(await input('po_no').inputValue(),'');
    await page.locator('#stockMovementAction').selectOption('issue');assert.equal(await input('invoice_no').inputValue(),'INV-123');
    await page.locator('#stockMovementAction').selectOption('write_off');
    assert(await input('reason').evaluate(e=>e.required));
    assert.equal(await input('position_id').inputValue(),pos.id);
    assert.equal(await input('quantity').inputValue(),'1');
    assert.equal(await page.locator('.stock-log-bottom thead th').count(),15);assert.match(await page.locator('.stock-log-bottom tbody').textContent(),/Fixture Operator/);
    const nowrap=await page.locator('.stock-log-bottom tbody td').first().evaluate(e=>getComputedStyle(e).whiteSpace);
    assert.equal(nowrap,'nowrap');
    assert(await page.evaluate(()=>document.getElementById('stockMovementFormPanel').compareDocumentPosition(document.getElementById('stockMovementTime'))&Node.DOCUMENT_POSITION_FOLLOWING));
    const scroll=await page.evaluate(async()=>{const a=document.querySelector('.stock-log-top'),b=document.querySelector('.stock-log-bottom .stock-scroll');a.scrollLeft=80;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return [a.scrollLeft,b.scrollLeft]});
    assert.equal(scroll[0],scroll[1]);assert(scroll[0]>0);
    const beforeCount=await page.locator('.stock-log-bottom tbody tr').count();await page.locator('#stockMovementTime summary').click();await page.locator('#stockMovementTime [data-period]').selectOption('custom');await page.locator('#stockMovementTime [data-date=from] + .stock-date-text').fill('10 Dec 2026');await page.locator('#stockMovementTime [data-date=to] + .stock-date-text').fill('10 Dec 2026');await page.locator('#stockMovementTime [data-date=to] + .stock-date-text').blur();assert(await page.locator('.stock-log-bottom tbody tr').count()<beforeCount);
    if(out)await page.screenshot({path:path.join(out,isWebkit?'webkit-stock-movement.png':'stock-movement.png'),fullPage:false});
    await page.locator('[data-tab="serial"]').click();await page.locator('#stockSerialSearch').fill('0003r');
    assert.match(await page.locator('#stockSerialResults').textContent(),/0003R.*Stock Out/);
    await page.locator('#stockSerialSearch').fill('000');
    const serialRows=await page.locator('#stockSerialResults > details > summary').allTextContents();
    assert(serialRows.some(x=>/0001R.*Reserved/.test(x)));
    assert(serialRows.some(x=>/0002R.*Not Complete/.test(x)));
    assert(serialRows.some(x=>/0003R.*Stock Out/.test(x)));
    assert(serialRows.some(x=>/0005R.*On Hand/.test(x)));
    assert.equal(serialRows.length,5);
    assert.match(await page.locator('#stockSerialResults').textContent(),/Cannibalise Stock/);
    assert.match(await page.locator('#stockSerialResults').textContent(),/Transfer Location/);
    await page.locator('#stockSerialSearch').fill('0003r');

    const nav=await page.locator('#stockTabs button').evaluateAll(nodes=>nodes.map(b=>b.dataset.tab));
    assert.equal(nav[nav.indexOf('history')+1],'serial');
    assert.deepEqual(errors,[]);
    if(out)await page.screenshot({path:path.join(out,isWebkit?'webkit-sn-search.png':'sn-search.png'),fullPage:false});
    return {labels:true,prefilled:pos.id,colors,logColumns:15,scroll,serial:'0003R Stock Out'};
   }finally{await page.close();}
  });
  await check('Critical suboptions four-column UI and quantity breakdown',async()=>{
   const snap=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/v50115-browser-state.json'),'utf8'));
   const part=snap.parts.find(x=>x.label==='Impeller'&&x.suboptions?.length===3);
   assert(part);
   const attr=part.suboptions[0].group_id;
   const modelCfg=snap.configurations.find(c=>c.selections[attr]===part.suboptions[0].option_id);
   assert(modelCfg);
   const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(origin+'/stock-fixture');
    await page.evaluate(s=>{
      document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');
      window.KEYSUITE_ACCESS={company_id:'test-links'};
      window.KeySuitePermissions={level:()=> 'full'};
      window.qaSuboptionCalls=[];
      window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async(_,{p_action,p_payload})=>{
       if(p_action==='critical_suboptions_save'){
         window.qaSuboptionCalls.push(p_payload);
         const p=s.parts.find(x=>x.id===p_payload.part_id);
         p.suboptions=p_payload.suboptions;p.revision+=1;
         return {data:{id:p.id,revision:p.revision},error:null};
       }
       return {data:s,error:null};
      }})};
    },snap);
    await page.addScriptTag({url:origin+'/keystock-v100.js'});
    await page.evaluate(()=>{document.dispatchEvent(new Event('DOMContentLoaded'));document.querySelectorAll('.page.active').forEach(x=>x.classList.remove('active'));document.getElementById('keyStock').classList.add('active');return KeyStock.refresh()});
    await page.locator('[data-stock-detail="'+modelCfg.item_key+'"]').click();
    const critical=page.locator('[data-detail-section="critical"]');await critical.locator(':scope > summary').click();
    const component=critical.locator('[data-component-availability="'+part.id+'"]');await component.locator(':scope > summary').click();
    assert.match(await component.locator(':scope > summary').textContent(),/Impeller: 15/);
    const cells=await component.locator('tbody tr').evaluateAll(rows=>rows.map(r=>[...r.cells].map(c=>c.textContent)));
    assert.deepEqual(cells.map(r=>[r[1],r[2]]),[['CI','7'],['SS','8'],['BZ','0']]);
    if(out)await page.screenshot({path:path.join(out,isWebkit?'webkit-critical-breakdown.png':'critical-breakdown.png'),fullPage:false});
    await page.locator('[data-tab="dropdowns"]').click();
    await page.locator('[data-series="ES"]').click();await page.locator('[data-grouping="critical"]').click();
    await page.locator('[data-series-option="'+part.legacy_critical_option+'"]').click();
    assert(await page.locator('#stockCriticalAdd').isDisabled());
    const edit=page.locator('#stockEdit');await edit.scrollIntoViewIfNeeded();const rect=await edit.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.waitForTimeout(3100);await page.mouse.up();
    assert(await page.locator('#stockCriticalAdd').isEnabled());
    if(out)await page.screenshot({path:path.join(out,isWebkit?'webkit-critical-suboptions.png':'critical-suboptions.png'),fullPage:false});
    await page.locator('[data-critical-edit="2"]').click();await page.locator('#stockCriticalSuboptionForm [name="label"]').fill('Brass alias');
    await page.locator('#stockCriticalSuboptionForm button[type="submit"], #stockCriticalSuboptionForm button.btn:not([type])').click();
    await page.waitForFunction(()=>window.qaSuboptionCalls.length===1);
    await page.getByText('Brass alias',{exact:true}).waitFor();
    page.once('dialog',d=>d.accept());await page.locator('[data-critical-delete="2"]').click();
    await page.waitForFunction(()=>window.qaSuboptionCalls.length===2);
    await page.locator('#stockCriticalAdd').click();const form=page.locator('#stockCriticalSuboptionForm');
    await form.locator('[name="label"]').fill('BZ');await form.locator('[name="option_id"]').selectOption(part.suboptions[2].option_id);
    await form.locator('button.btn:not([type])').click();await page.waitForFunction(()=>window.qaSuboptionCalls.length===3);
    const calls=await page.evaluate(()=>window.qaSuboptionCalls);assert.deepEqual(calls.map(c=>c.suboptions.length),[3,2,3]);assert.equal(calls[2].suboptions[2].label,'BZ');
    assert.deepEqual(errors,[]);
    return {rows:cells.map(r=>[r[1],r[2]]),holdProtection:true,editDeleteAdd:true};
   }finally{await page.close();}
  });
 }finally{await browser.close();if(out)fs.writeFileSync(path.join(out,process.argv.includes('--webkit')?'webkit-results.json':'browser-results.json'),JSON.stringify(report,null,2));}
 if(report.some(r=>r.status==='FAIL'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
