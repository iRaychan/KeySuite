'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const evidence=process.env.KEYSUITE_EVIDENCE;
const read=(dir,name)=>fs.readFileSync(path.join(dir,name),'utf8');
const sample='Capacity: 20 m³/hr @ 30 Mtr\nc/w\tKeyPLC Control Panel (Indoor Type)\n\t\tPump Controller & HMI Touch Screen @ 1 Lot\n\t\tWiring for pumps & pressure transmitter within pump skid @ 1 Lot\nc/w\tBaseplate in mild steel, GI manifold';

async function fixture(browser,dir,markupOnly){
  const ctx=await browser.newContext({viewport:{width:1350,height:900},serviceWorkers:'block'});
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url()), file=path.resolve(dir,'.'+url.pathname);
    if(url.hostname!=='keysuite-fixture.invalid'||!file.startsWith(dir+path.sep)||!fs.existsSync(file))return route.abort();
    if(markupOnly&&url.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:read(dir,'index.html')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')});
    return route.fulfill({path:file});
  });
  return ctx;
}

async function check(dir,browser,label){
  const ctx=await fixture(browser,dir,true),page=await ctx.newPage();
  await page.goto('https://keysuite-fixture.invalid/index.html');
  for(const asset of ['configuration-price-grid.js','pricelist.js'])await page.addScriptTag({content:read(dir,asset)});
  const metrics=await page.evaluate(()=>{
    window.KeySuitePermissions={level:()=> 'full'};
    const make=(series,n)=>Array.from({length:n},(_,id)=>({id:series+id,model:series+' '+id,common:100,variants:[{material:'SS304',usd_price:100,rarity:'rare'}]}));
    const data={products:make('CHC',170),esProducts:make('ES',130),gwsProducts:make('GWS',60),keyplcProducts:make('KeyPLC',40)};
    function show(id){document.querySelectorAll('.page.active').forEach(p=>p.classList.remove('active'));document.getElementById(id).classList.add('active')}
    function time(run){const t=performance.now();run();return +(performance.now()-t).toFixed(1)}
    function visit(id){show(id);return time(()=>KeySuitePriceList.pageShown(id))}
    const n=document.getElementById('appView');n.classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    show('dashboard');
    const initialize=time(()=>KeySuitePriceList.init(data,{role:'owner'}));
    const hub=visit('priceListDashboard'), es=visit('esPriceList'),chc=visit('chcPriceList'),warm=visit('esPriceList');
    return {initialize,hub,es,chc,warm,esRows:document.getElementById('esPriceRows').rows.length,chcRows:document.getElementById('chcPriceRows').rows.length,
      esText:document.getElementById('esPriceRows').textContent.replace(/\s+/g,' ').trim()};
  });
  console.log(label,JSON.stringify({...metrics,esText:undefined}));
  await ctx.close();
  return metrics;
}

async function checkStock(browser,dir,label){
  const ctx=await fixture(browser,dir,true),page=await ctx.newPage();
  page.setDefaultTimeout(7000);
  await page.goto('https://keysuite-fixture.invalid/index.html');
  const data=require('./fixtures/v50115-browser-state.json');
  await page.evaluate(data=>{
    data.stock_workflows_version='v50118';
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    window.KeySuiteApp={showPage(id){document.querySelectorAll('main .page').forEach(p=>p.classList.toggle('active',p.id===id));window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:id}}))}};
    window.KEYSUITE_ACCESS={company_id:'fixture',role:'owner'};
    window.KeySuitePermissions={level:()=> 'full',can:()=>true};
    window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-user'}}),getClient:()=>({rpc:async(_name,args)=>{
      if(args.p_action==='ledger_receive'){
        (window.receiptRequests??=[]).push(args.p_payload);
        if(window.failReceipt)return {error:new Error('Fixture receipt rejected')};
        return {data:{ok:true}};
      }
      if(args.p_report==='summary')return {data:{series:[{family:'ES',quantity:498,value:653734.88,unvalued_quantity:1},{family:'BFI',quantity:0,value:0,unvalued_quantity:0}],unvalued:[{family:'ES',model:'ES 100-16',quantity:1,kind:'Incomplete pump',record_id:'example'}]}};
      return {data};
    }})};
  },data);
  await page.addScriptTag({content:read(dir,'keystock-v100.js')});
  await page.evaluate(()=>KeySuiteApp.showPage('keyStock'));
  await page.locator('[data-tab=summary]').click();
  const value=page.locator('.stock-summary-totals');
  await value.waitFor();
  assert.equal((await value.textContent()).includes('known cost'),label==='before');
  assert.match(await page.locator('#stockSummaryResults').textContent(),/without a reliable landed value/);
  if(evidence)await page.locator('#stockContent').screenshot({path:path.join(evidence,'006-stock-summary-'+label+'.png')});
  await page.locator('[data-tab=receive]').click();
  const form=page.locator('#stockReceiveForm'),series=form.locator('[name=family]');
  await series.selectOption('ES');
  await form.locator('[name=supplier_id]').selectOption(data.suppliers[0].id);
  await form.locator('[name=date]').evaluate(input=>{input.value='2026-12-10';input.dispatchEvent(new Event('change',{bubbles:true}))});
  await form.locator('[name=reference]').fill('Fixture PO');
  await form.locator('#receiptVariant').selectOption({label:'CI / CI / SS / MS'});
  await form.locator('#stockReceiptConfig select').selectOption({label:'Square Housing'});
  await form.locator('[name=model]').fill('ES 100-16');
  await form.locator('[name=quantity]').fill('2');
  await form.locator('[name=location_id]').evaluate((input,id)=>{input.value=id;input.dispatchEvent(new Event('change',{bubbles:true}))},data.locations[0].id);
  const save=form.getByRole('button',{name:'Save Receiving'});
  await page.evaluate(()=>window.failReceipt=true);
  await save.click();
  await page.getByText('Fixture receipt rejected',{exact:true}).waitFor();
  assert.equal(await form.locator('[name=model]').inputValue(),'ES 100-16');
  await page.evaluate(()=>window.failReceipt=false);
  await save.click();
  await page.getByText('Saved successfully.',{exact:true}).waitFor();
  assert.equal(await form.locator('[name=model]').inputValue(),'');
  assert.equal(await series.inputValue(),label==='after'?'ES':'');
  if(evidence)await page.locator('#stockContent').screenshot({path:path.join(evidence,'005-add-stock-after-save-'+label+'.png')});
  if(label==='after'){
    assert.equal(await form.locator('[name=reference]').inputValue(),'Fixture PO');
    assert.equal(await form.locator('[name=date]').inputValue(),'2026-12-10');
    assert.equal(await form.locator('[name=supplier_id]').inputValue(),data.suppliers[0].id);
    assert.equal(await form.locator('[name=configuration]').inputValue(),await form.locator('#receiptVariant').inputValue());
    assert.match(await form.locator('[name=label]').inputValue(),new RegExp(data.options[0].id));
    await page.locator('#stockResetReceipt').click();
    assert.equal(await series.inputValue(),'');
    assert.equal(await form.locator('[name=reference]').inputValue(),'');
    assert.equal(await page.evaluate(()=>window.receiptRequests.length),2);
  }
  console.log(label,'receiving save/fail and Stock Summary display');
  await ctx.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const baseline=path.resolve(root,'../development-v50205');
    for(let i=0;i<3;i++){
      const before=await check(baseline,browser,'baseline');
      const after=await check(root,browser,'candidate');
      assert.equal(after.esText,before.esText);
      assert.equal(after.chcRows,before.chcRows);
    }
    for(const [dir,label] of [[baseline,'before'],[root,'after']]){
      await checkStock(browser,dir,label);
      const ctx=await fixture(browser,dir,false),page=await ctx.newPage();
      await page.setViewportSize({width:1130,height:970});
      for(const [family,flow,head] of [['es',37,8],['iso',133.2,56.5]]){
        await page.goto('https://keysuite-fixture.invalid/selector-'+family+'/index.html');
        await page.locator('#flow').fill(String(flow));await page.locator('#head').fill(String(head));
        await page.locator('#run').click();
        const selector=page.locator('#manualCouplingType');
        await selector.waitFor();
        const result=await selector.evaluate(node=>{
          const card=node.closest('.hero').getBoundingClientRect(),control=node.getBoundingClientRect();
          return {overflow:Math.round(control.right-card.right),motor:document.querySelector('#manualMotorHp').selectedOptions[0].textContent};
        });
        console.log(label,family,JSON.stringify(result));
        if(label==='after')assert.ok(result.overflow<=0&&!result.motor.includes('Recommended'));
        if(evidence)await page.locator('.hero').screenshot({path:path.join(evidence,'009-'+family+'-'+label+'.png')});
      }
      await ctx.close();
    }
    const ctx=await fixture(browser,root,true),page=await ctx.newPage();
    await page.goto('https://keysuite-fixture.invalid/index.html');
    await page.addScriptTag({content:read(root,'quotation-description.js')});
    const css=await page.evaluate(()=>Array.from(document.styleSheets).flatMap(sheet=>{
      try{return Array.from(sheet.cssRules).filter(rule=>rule.cssText.includes('ks-description')).map(rule=>rule.cssText)}catch{return []}
    }).join('\n'));
    const html=await page.evaluate(sample=>KeySuiteQuotationDescription.alignedLines(sample,text=>text.replace(/&/g,'&amp;')),sample);
    await page.setContent('<style>body{font:16px Arial}.print-item-desc{width:360px}'+css+'</style><div class="print-item-desc">'+html+'</div>');
    const positions=await page.locator('.ks-description-indent').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().left+parseFloat(getComputedStyle(n).paddingLeft)));
    assert.equal(new Set(positions).size,1);
    assert.ok(positions[0]>40);
    console.log('description body x coordinates',positions);
    if(evidence){await page.screenshot({path:path.join(evidence,'003-description-hanging-indent.png')});await page.pdf({path:path.join(evidence,'003-description-fixture.pdf')});}
    await ctx.close();
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
