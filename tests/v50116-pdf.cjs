const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),output=process.env.KEYSUITE_TEST_OUTPUT;
const phase3=process.argv.includes('--phase3');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:950},serviceWorkers:'block'});
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),file=path.join(root,u.pathname);
   if(u.hostname!=='keysuite.test')return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')});
   return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
  });
  await page.goto('https://keysuite.test/');
  await page.evaluate(asset=>{
   window.KEYLARGO_LOGO_DATA=asset;
   window.KEYSUITE_ACCESS={email:'test@example.invalid',role:'owner',company_id:'isolated',quotation_prefix:'QA'};
   window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS,display_name:'Test Signatory',signatory_name:'Test Signatory'};
   window.KEYSUITE_SECURE_DATA={categories:[],users:[]};
  },'data:image/png;base64,'+fs.readFileSync(path.join(root,'keylargo-logo.png')).toString('base64'));
  for(const file of ['permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','commercial-duty-v50116.js','app.js','quotation-templates.js','costing-audit-v50032.js','assembly.js',...(phase3?['pricing.js','manual-price-v50011.js']:[])])await page.addScriptTag({url:'/'+file});
  await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=250;canvas.height=100;
   const label=canvas.getContext('2d');label.font='42px serif';label.fillText('TESK TEST',12,65);
   const logoData=canvas.toDataURL();
   localStorage.setItem('ks_v218_quotation_templates_isolated',JSON.stringify([{id:'tesk-fixture',company_id:'isolated',template_name:'TESK test fixture',template_scope:'company',status:'active',settings:{logoData,companyName:'TESK Pump (test fixture)',registration:'',address:'Test address',phone:'',fax:'',email:'',priceColumns:'amount-only'}}]));
   await KeySuiteTemplates.init(KEYSUITE_ACCESS);
   setQuoteNoValue('QA-2611-0092');
   document.getElementById('qPrintedCompany').value='Example Customer';
   document.getElementById('qDate').value='2026-11-26';
  });
  if(phase3){
   await page.evaluate(()=>{
    KeySuiteTemplates.selectForCustomer('tesk-fixture',{applyDefaults:true});
    KeySuiteApp.getPricingCustomerId=()=> 'fixed-customer';
    KeySuiteApp.ensureQuotationPricingContext=()=>true;
    KeySuiteApp.canEditQuotation=()=>true;
    window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
    setQuoteItems([{model:'Existing item',description:'Existing item',unitPrice:10,qty:1,manualItem:true}]);
    window.manualProposal={model:'BGJ 2L',description:'O.K. Pump Self Priming Pump Model: BGJ 2L',qty:2,
      commercialIdentity:{brandId:'fixture-ok',brand:'O.K. Pump',model:'BGJ 2L',brandSelection:'named'},
      productFamily:'BGJ',pricingSource:{product_family:'BGJ',product_id:'bgj-2l',material:'CI / DI / SS / MS'}};
    void KeySuiteManualPrice.offer(window.manualProposal,'No enabled costing source is available.');
   });
   const modal=page.locator('dialog').filter({has:page.locator('input[name=price]')});
   await modal.getByRole('button',{name:'Cancel'}).click();
   await modal.waitFor({state:'detached'});
   assert.deepEqual(await page.evaluate(()=>getQuoteItems().map(item=>item.model)),['Existing item']);
   await page.evaluate(()=>{void KeySuiteManualPrice.offer(window.manualProposal,'No enabled costing source is available.');});
   await modal.getByRole('spinbutton').fill('1234.56');
   await modal.getByRole('button',{name:'Add to quotation'}).click();
   await modal.waitFor({state:'detached'});
   const result=await page.evaluate(()=>{
    const saved=JSON.parse(JSON.stringify(getQuoteItems()));
    setQuoteItems(saved);
    KeySuitePricing.refreshQuotePrices();
    buildPrintQuotation();
    const item=getQuoteItems()[1];
    return {item,template:KeySuiteTemplates.getSelectedId(),pdf:document.querySelector('#printQuotationDocument').textContent};
   });
   assert.equal(result.template,'tesk-fixture');
   assert.equal(result.item.unitPrice,1234.56);
   assert.equal(result.item.qty,2);
   assert.equal(result.item.pricingSource.manual_override,true);
   assert.equal(result.item.commercialIdentity.brand,'O.K. Pump');
   assert(result.pdf.includes('2,469.12'));
   console.log('PASS shared selling-price dialog through actual quote row, cancel with existing item, JSON reopen and refresh preserve price/brand, TESK total and selected template.');
  }
  for(const template of ['standard:isolated','tesk-fixture']){
   const result=await page.evaluate(template=>{
    KeySuiteTemplates.selectForCustomer(template,{applyDefaults:true});
    setQuoteItems([]);
    KeySuiteApp.addExternalQuoteItem({model:'MODEL-2P',description:'c/w 30HP 6P Motor\nc/w 50HP 8P Motor',unitPrice:100});
    KeySuiteApp.addExternalQuoteItem({model:'Manual',description:'50HP 2P manual wording',unitPrice:100,manualItem:true});
    buildPrintQuotation();
    return {model:getQuoteItems()[0].model,pdf:document.querySelector('#printQuotationDocument').textContent};
   },template);
   assert.equal(result.model,'MODEL-2P');
   assert.match(result.pdf,/30HP 6Pole Motor/);
   assert.match(result.pdf,/50HP 8Pole Motor/);
   assert.match(result.pdf,/50HP 2P manual wording/);
  }
  for(const [template,key] of [['standard:isolated','Keylargo'],['tesk-fixture','TESK']]){
   for(const [name,count,pages] of [['short',1,2],['mixed',5,2],['long',27,null]]){
    const result=await page.evaluate(({template,count,phase3})=>{
     KeySuiteTemplates.selectForCustomer(template,{applyDefaults:true});
     const description='Wide first line '.repeat(9)+'ending\n'+'Available text width on subsequent lines '.repeat(3).trim();
     const types=['SYSTEM','PUMPSET','PUMPSET_DIRECT_ES','ASSEMBLY','MANUAL'];
     setQuoteItems(Array.from({length:count},(_,i)=>({
      model:i===0?'BGJ 2L':'Test Item '+(i+1),qty:phase3&&i===0?2:1,unit:'set',unitPrice:phase3&&i===0?1234.56:100+i,
      description:i===0?'B.G.Reich Self Priming Pump Model: BGJ 2L\nc/w\t15HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)\nc/w\tBaseplate with Pulley & Belt\nSuction & Discharge: DN50 x DN50\nPump Material: CI / DI / SS / Mechanical Seal':description,
      manualItem:i%5===4,displayHeader:(i%4&2)>0,itemHeader:'Header '+(i+1),
      displayCapacity:(i%4&1)>0,capacityValue:'30',headValue:'30',
      pricingSource:{product_family:types[i%5]==='MANUAL'?'MANUAL':'ASSEMBLY',source_kind:types[i%5],...(phase3&&i===0?{manual_override:true}:{})}
     })));
     buildPrintQuotation();
     const pages=[...document.querySelectorAll('#printQuotationDocument .print-page')];
     return {count:pages.length,coverText:pages[0].textContent,coverTable:!!pages[0].querySelector('table'),
      schedule:pages.slice(1).map(p=>({text:p.textContent,items:p.querySelectorAll('.print-quote-line').length,first:p.querySelector('tbody tr td')?.textContent,totals:!!p.querySelector('.grand')})),
      descriptions:[...pages[1].querySelectorAll('.print-item-desc')].map(n=>n.textContent),
      bold:pages[1].querySelector('.print-item-desc strong')?.textContent};
    },{template,count,phase3});
    assert.equal(result.coverTable,false);
    for(const expected of ['We like to thank you','Delivery','Term','Validity','Price Basis','Your sincerely','Page 1 of'])assert(result.coverText.includes(expected),expected);
    assert.equal(result.schedule[0].first,'1');
    // V5.01.15 Bug 002 supersedes the former BGJ bold model rule.
    assert(!result.bold||/^Header /.test(result.bold));
    if(phase3)assert(result.schedule[0].text.includes('2,469.12'));
    assert(result.descriptions[0].includes('c/w\t15HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)\nc/w\tBaseplate with Pulley & Belt'));
    assert(result.schedule.every((p,i)=>p.items>0&&p.totals===(i===result.schedule.length-1)&&!p.text.includes('Your sincerely')));
    if(pages)assert.equal(result.count,pages);else assert(result.count>2);
    if(name==='mixed')for(let i=0;i<4;i++){
     assert.equal(result.descriptions[i].includes('Header '+(i+1)),(i&2)>0);
     assert.equal(result.descriptions[i].includes('Capacity:'),(i&1)>0);
    }
    if(output&&(phase3?name==='short':((key==='Keylargo'&&name!=='short')||(key==='TESK'&&name==='short')))){
     const base64=await page.evaluate(async()=>{
      const root=document.querySelector('#printQuotationDocument');
      root.querySelectorAll('img:not([data-template-logo])').forEach(img=>{if(img.id!=='pSignatureImage')img.src=KEYLARGO_LOGO_DATA});
      await Promise.all([...root.querySelectorAll('img[src]')].map(img=>img.decode()));
      const coverLogo=root.querySelector('#pTemplateLogo');
      if([...root.querySelectorAll('.print-items-logo')].some(img=>img.src!==coverLogo.src))throw Error('Schedule logo differs from cover logo');
      const blob=await quotationPdfBlob(root,quotationPrintCss(),()=>{});
      return new Promise((resolve,reject)=>{
       const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);
      });
     });
     fs.writeFileSync(path.join(output,`${'V5.01.16'}-${key}-${name}.pdf`),Buffer.from(base64,'base64'));
    }
   }
  }
  const pumpset=await page.evaluate(async()=>{
   const items=[
    {section:'pump',productFamily:'ES',model:'ES 50-26G',brand:'B.G.Reich',description:'B.G.Reich End Suction Pump Model: ES 50-26G\nSuction & Discharge: DN65 x DN50\nPump Material: CI / SS / SS / Mech Seal'},
    {section:'motor',description:'c/w B.G.Reich 50HP 2Pole IE3 Motor (415V / 3Ph / 50Hz) Model: 3BM50-2'},
    {section:'coupling',model:'FCL 250',couplingData:{selectionMode:'flexible'}},{section:'baseplate',model:'Keylargo Baseplate'}
   ];
   const format=entries=>KeySuiteAssembly.formatPumpsetDescription({assembly_type:'pumpset',items:entries});
   const description=format(items);
   const tyre=format(items.map(item=>item.section==='coupling'?{...item,model:'F90',couplingData:{selectionMode:'tyre'}}:item));
   const bare=format(items.slice(0,1));
   let direct;
   if(window.KeySuiteManualPrice){
    const forward=KeySuiteManualPrice.quote;
    const oldCustomer=KeySuiteApp.getPricingCustomerId,oldAlert=window.alert;
    const marginCheck=KeySuitePricing.pricingSourceMarginBlockReason;
    KeySuiteManualPrice.quote=async item=>{direct=item;return item};
    KeySuiteApp.getPricingCustomerId=()=> 'fixed-customer';
    KeySuitePricing.pricingSourceMarginBlockReason=()=> '';
    window.alert=message=>{throw Error(message)};
    try{
     await KeySuiteAssembly.quotePumpsetSelection(items,{model:'ES 50-26G',
      capacity:{capacityValue:'80',capacityUnit:'m³/hr',headValue:'80',headUnit:'Mtr'}});
    }finally{
     KeySuiteManualPrice.quote=forward;KeySuiteApp.getPricingCustomerId=oldCustomer;window.alert=oldAlert;
     KeySuitePricing.pricingSourceMarginBlockReason=marginCheck;
    }
   }
   const manual='Customer-supplied wording\nRetain this second line';
   setQuoteItems([{model:'ES 50-26G',description,qty:1,unit:'set',unitPrice:32460,displayCapacity:true,capacityValue:'80',capacityUnit:'m³/hr',headValue:'80',headUnit:'Mtr',pricingSource:{product_family:'ASSEMBLY'}},
    {model:'ES 80-26',description:manual,descriptionManuallyEdited:true,qty:1,unitPrice:100,pricingSource:{product_family:'ASSEMBLY'}}]);
   const saved=JSON.parse(JSON.stringify(getQuoteItems()));
   setQuoteItems(saved);
   buildPrintQuotation();
   document.getElementById('appView').classList.remove('hidden');
   document.getElementById('loginView').classList.add('hidden');
   showPage('quotation');setAllItemsCollapsed(false);
   return {reopened:getQuoteItems().map(item=>item.description),description,manual,tyre,bare,direct,
    print:[...document.querySelectorAll('#printQuotationDocument .print-item-desc')].map(node=>node.textContent)};
  });
  const approved=['B.G.Reich End Suction Pump Model: ES 50-26G','c/w\t50HP 2Pole IE3 Motor (415V / 3Ph / 50Hz)',
    '\t\tBaseplate with Flexible Coupling','Suction & Discharge: DN65 x DN50','Pump Material: CI / SS / SS / Mech Seal'].join('\n');
  assert.equal(pumpset.description,approved);
  if(phase3){
   assert.equal(pumpset.direct.description,'Capacity: 80 m³/hr @ 80 Mtr\n'+approved);
   assert.equal(pumpset.direct.pricingSource.source_kind,'PUMPSET_DIRECT_ES');
  }
  assert.equal(pumpset.reopened[0].replace(/^Capacity: .*\n/,''),approved);
  assert.equal(pumpset.reopened[1],pumpset.manual);
  assert.match(pumpset.tyre,/Baseplate with Tyre Coupling\nSuction & Discharge:/);
  assert.doesNotMatch(pumpset.bare,/c\/w|Baseplate|Coupling/);
  assert.equal(pumpset.print[0],'Capacity: 80 m³/hr @ 80 Mtr\n'+approved.replace(/^\t{2,}/gm,'\t'));assert.equal(pumpset.print[1],pumpset.reopened[1]);
  if(output)await page.locator('#quoteItems .quote-item').first().screenshot({path:path.join(output,'pumpset-description-after.png')});
  const button=await page.evaluate(async()=>{
   KeySuitePermissions.can=()=>true;
   const list=document.getElementById('quoteItems');
   const row=quoteItemRow({model:'Test Cost',qty:1,unitPrice:100,pricingSource:{fuel_comparison:{details:[]},assembly_items:[]}});
   const body=row.querySelector('.item-body-actions');
   document.body.append(body);
   KeySuiteCostingAudit.enhance();
   row.append(body);
   document.body.append(row);row.classList.remove('collapsed');
   KeySuiteCostingAudit.enhance();
   const buttons=[...body.querySelectorAll('button')];
   const dimensions=b=>[b.getBoundingClientRect().width,b.getBoundingClientRect().height,getComputedStyle(b).fontSize,getComputedStyle(b).borderRadius];
   const measure={labels:buttons.map(b=>b.textContent),cost:dimensions(buttons[0]),del:dimensions(buttons.at(-1))};row.remove();return measure;
  });
  assert.deepEqual(button.labels,['Cost','Clone','Copy','Remarks','Delete']);
  assert.deepEqual(button.cost,button.del);
  assert(button.cost[0]>0&&button.cost[1]>0);
  console.log('PASS six PDF layouts, both template paths, all Header/Capacity combinations, serialized and reopened pumpset descriptions (generated and manual) in PDF print content, identical Cost and Delete sizing');
  if(phase3){
    const history=await page.evaluate(async()=>{
      const historicalDate='2026-11-26', historicalText='Historical manual wording — do not reprice';
      const savedPump={product:'ES',model:'ES 80-26',flow_m3h:47.25,head_m:34.5,efficiency:62.1,motor_hp:15,impeller_mm:259};
      const id='fixture-history-phase004',q={id,no:'QA-2611-0092',date:historicalDate,originalDate:historicalDate,companyId:currentCompanyId(),createdByEmail:currentEmail(),updatedByEmail:currentEmail(),status:'sealed',documentType:'Quotation',printedCompany:'Example Customer',createdAt:'2026-11-26T00:00:00Z',updatedAt:'2026-11-26T01:00:00Z',items:[{model:'ES 80-26',description:historicalText,descriptionManuallyEdited:true,qty:1,unitPrice:1234,pumpData:savedPump,pricingSource:{product_family:'ASSEMBLY',carried_final_price:true}}],total:1234,quotationTemplateId:window.KeySuiteTemplates.getSelectedId(),quotationTemplateSnapshot:window.KeySuiteTemplates.getSelectedSnapshot()};
      quotationSyncMode='local';secureQuotes=[q];refreshQuotes();
      const row=document.querySelector('[data-open-q="'+id+'"]');if(!row)throw Error('Historical row absent');
      const rowText=row.closest('tr').textContent;row.click();const date=document.getElementById('qDate').value,items=getQuoteItems();
      await openHistoryQuotationPdfModal(id);
      const modal=document.getElementById('keyhqPdfModal');if(!modal?.open)throw Error('Sealed history PDF preview not open');
      const content=modal.querySelector('iframe').srcdoc,title=document.getElementById('keyhqPdfTitle').textContent;modal.close();
      await reviseQuotation();
      const clone=currentQuote();
      return {date,items:items.map(i=>[i.description,i.unitPrice]),rowText,title,cover:content.includes('We like to thank you'),schedule:content.includes(historicalText),before:q.date,after:quotes().find(x=>x.id===id).date,
        savedPump,openedPump:items[0].pumpData,clone:{revisionOf:clone.revisionOf,no:clone.no,pump:clone.items[0].pumpData,price:clone.items[0].unitPrice}};
    });
    assert.equal(history.date,'2026-11-26');assert.deepEqual(history.items,[['Historical manual wording — do not reprice',1234]]);
    assert(history.rowText.includes('QA-2611-0092'));assert(history.title.includes('261126'));assert(history.cover&&history.schedule);assert.equal(history.before,history.after);
    assert.deepEqual(history.openedPump,history.savedPump);
    assert.deepEqual(history.clone.pump,history.savedPump);
    assert.equal(history.clone.price,1234);
    assert.equal(history.clone.revisionOf,'fixture-history-phase004');
    assert.equal(history.clone.no,'QA-2611-0092-R1');
    console.log('PASS historical sealed quotation listing, reopen, original PDF preview and exact engineering and price snapshot after cloning');
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
