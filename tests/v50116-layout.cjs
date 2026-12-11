'use strict';
const {chromium,webkit}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=path.resolve(root,'../development-v50115'),origin='https://keysuite-phase002.invalid';
const targets=[['C6','selector/index.html','60','60'],['C4','selector-g1/index.html','30','30'],['BGF','selector-bgf/index.html','8','20'],['CR','selector-cr/index.html','30','30'],['KV','selector-kv/index.html','10','60']];
const out=process.env.KEYSUITE_TEST_OUTPUT;
(async()=>{
 for(const [name,browserType] of [['Chromium',chromium],['WebKit',webkit]]){
  const browser=await browserType.launch(name==='Chromium'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{});
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/fixture'){
    return route.fulfill({contentType:'text/html',body:'<!doctype html><style>*{box-sizing:border-box}body{margin:0;display:grid;grid-template-columns:210px minmax(0,1fr)}main{padding:24px;min-width:0}iframe{display:block;width:100%;height:1900px;border:0;max-width:100%;min-width:0;contain:inline-size}</style><aside>KeySuite</aside><main><iframe src="'+url.searchParams.get('src')+'"></iframe></main>'});
   }
   const base=url.pathname.startsWith('/baseline/')?baseline:root;
   const pathname=url.pathname.replace(/^\/baseline\//,'/');
   const file=path.resolve(base,'.'+pathname);
   if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
   return route.fulfill({path:file});
  });
  for(const [family,file,q,h] of targets){
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(origin+'/fixture?src='+encodeURIComponent('/'+file+'?v=50116'));
    const iframe=page.frames()[1];
    await iframe.locator('#flow').waitFor();
    await page.evaluate(()=>{
      window.KeySuitePermissions={can:()=>true};
      window.KeySuiteManualPrice={checkHscComponents:async()=>true};
      window.qaMessages=[];window.qaReports=[];
      window.addEventListener('message',e=>{if(e.data?.type==='KEYSUITE_ADD_SELECTION')qaMessages.push(e.data)});
      window.KeySuiteTechnicalPdf={openReport:(_window,html,filename)=>qaReports.push({html,filename})};
    });
    await page.addScriptTag({url:origin+'/costing-audit-v50032.js'});
    await page.evaluate(()=>KeySuiteCostingAudit.enhance());
    await iframe.locator('.keysuite-cost-button').waitFor({timeout:5000});
    const measure=()=>iframe.evaluate(()=>{
     const buttons=[...document.querySelectorAll('.keysuite-header-actions button')].filter(el=>el.offsetWidth>0);
     return {viewport:innerWidth,main:Math.round(document.querySelector('main').getBoundingClientRect().width),
      overflow:document.documentElement.scrollWidth-innerWidth,actions:buttons.map(b=>({text:b.innerText.trim(),left:b.getBoundingClientRect().left,right:b.getBoundingClientRect().right})),
      inputWidth:Math.round(document.querySelector('aside.inputs').getBoundingClientRect().width),
      logo:Math.round(document.querySelector('.brand-logo').getBoundingClientRect().height)};
    });
    const before=await measure();
    assert.equal(before.actions.length,4,JSON.stringify(before));assert(before.actions.every(b=>b.left>=0&&b.right<=before.viewport+1),JSON.stringify(before));
    await iframe.locator('#flow').fill(q);await iframe.locator('#head').fill(h);await iframe.locator('#go').click();
    await iframe.waitForTimeout(250);
    const after=await measure();
    const selected=await iframe.locator('.selection-model').first().textContent();
    assert(selected);assert(after.actions.every(b=>b.right<=after.viewport+1));assert(after.overflow<=1,JSON.stringify(after));assert.equal(errors.length,0,errors.join(', '));
    await iframe.locator('#keysuiteAddToAssembly').click();await iframe.locator('#keysuiteAddToQuotation').click();
    await page.waitForFunction(()=>qaMessages.length===2);
    const messages=await page.evaluate(()=>qaMessages.map(m=>({route:m.route,model:m.payload.model||m.payload.quotation_model})));
    assert.deepEqual(messages.map(m=>m.route),['assembly','quotation']);assert(messages.every(m=>m.model));
    await iframe.locator('#keysuitePdf').click();await page.waitForFunction(()=>qaReports.length===1);
    const report=await page.evaluate(()=>({length:qaReports[0].html.length,filename:qaReports[0].filename}));
    assert(report.length>1000&&report.filename);
    await iframe.locator('.keysuite-cost-button').click();await page.locator('#costingAuditDialog[open]').waitFor();
    await page.locator('#costingAuditDialog .dialog-close').click();
    if(out)await page.screenshot({path:path.join(out,name+'-Selection-'+family+'.png')});
    await page.setViewportSize({width:1024,height:800});await page.waitForTimeout(150);
    const narrow=await measure();
    assert(narrow.actions.every(b=>b.left>=0&&b.right<=narrow.viewport+1),JSON.stringify(narrow));assert(narrow.overflow<=1,JSON.stringify(narrow));
    if(family==='BGF'){
      await iframe.locator('#bgfDrive').selectOption('ENGINE');await iframe.locator('#bgfEngineRpm').fill('3000');await iframe.locator('#go').click();
      assert.match(await iframe.locator('.selection-model').first().textContent(),/BGF 350E/);
      const payload=await iframe.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());assert.equal(payload.speed_rpm,3000);assert.equal(payload.drive_type,'Engine');assert.equal(payload.frequency_hz,null);
      assert((await measure()).actions.every(b=>b.right<=(narrow.viewport+1)));
      await iframe.locator('#bgfDrive').selectOption('MOTOR');await iframe.locator('#go').click();assert.match(await iframe.locator('.selection-model').first().textContent(),/BGF 350M/);
      const motor=await iframe.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION());assert.equal(motor.speed_rpm,2900);assert.equal(motor.frequency_hz,50);
      console.log('PASS '+name+' BGF motor fixed 2900RPM and engine selectable 3000RPM with distinct model payloads');
    }
    assert.equal(errors.length,0,errors.join(', '));
    console.log('PASS',name,family,JSON.stringify({before,after,selected,messages,report,narrow}));
   }catch(e){console.error('FAIL',name,family,e.message);process.exitCode=1}
   finally{await page.close()}
  }
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
