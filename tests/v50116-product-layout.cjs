'use strict';
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://phase002-product.invalid',out=process.env.KEYSUITE_TEST_OUTPUT;
const targets=[['C4','productSelectorFrame','CHC 1-2'],['BGF','productBgfSelectorFrame','BGF 350M'],['KV','productKvSelectorFrame','KV 10-70']];
(async()=>{
 for(const [engine,type] of [['Chromium',chromium],['WebKit',webkit]]){
  const browser=await type.launch(engine==='Chromium'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{});
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   const file=path.resolve(root,'.'+u.pathname);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
   if(u.pathname==='/index.html')return r.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')});
   return r.fulfill({path:file});
  });
  for(const [family,id,model] of targets){
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
   try{
    await page.goto(origin+'/index.html');
    await page.evaluate(()=>{
     document.getElementById('loginView').classList.add('hidden');document.getElementById('appView').classList.remove('hidden');
     window.KeySuitePermissions={can:()=>true};window.KeySuiteManualPrice={checkHscComponents:async()=>true};
     window.qaMessages=[];window.qaReports=[];
     window.KeySuiteTechnicalPdf={openReport:(_w,html,filename)=>qaReports.push({html,filename})};
     addEventListener('message',e=>{if(e.data?.type==='KEYSUITE_ADD_SELECTION')qaMessages.push(e.data)});
    });
    await page.addScriptTag({url:origin+'/v40001-product-series-overhaul.js'});
    if(family==='BGF'){
     await page.addScriptTag({url:origin+'/bgf-curve-v50021.js'});
     await page.evaluate(()=>KeySuiteBGFCurves.open('BGF 350M'));
    }else if(family==='KV'){
     await page.addScriptTag({url:origin+'/supabase/functions/shared-kv/kv-data.js'});
     await page.addScriptTag({url:origin+'/kv-product-v50017.js'});
     await page.evaluate(()=>{
      KeySuiteKVProduct.render();
      document.querySelector('[data-kv-series="KV 10"]').click();
      document.querySelector('[data-kv-curve="KV 10-70"]').click();
     });
    }else{
     await page.evaluate(()=>{
      const frame=document.getElementById('productSelectorFrame'),host=document.getElementById('productCurveHost'),dialog=document.getElementById('productCurveDialog');
      host.append(frame);frame.dataset.active='1';frame.style.display='block';dialog.showModal();
      frame.src='selector-g1/product.html?product=1&v=50116';
      frame.addEventListener('load',()=>frame.contentWindow.postMessage({type:'KEYSUITE_PRODUCT_MODEL',model:'CHC 1-2',action:'view'},'*'),{once:true});
     });
    }
    await page.waitForFunction(({id,model})=>document.getElementById(id)?.contentDocument?.querySelector('.selection-model')?.textContent.includes(model),{id,model},{timeout:15000});
    await page.addScriptTag({url:origin+'/costing-audit-v50032.js'});await page.evaluate(()=>KeySuiteCostingAudit.enhance());
    const iframe=page.frameLocator('#'+id);
    const measure=()=>iframe.locator('body').evaluate(()=>{
     const buttons=[...document.querySelectorAll('.keysuite-header-actions button')].filter(b=>b.offsetWidth>0);
     return {viewport:innerWidth,main:Math.round(document.querySelector('main').getBoundingClientRect().width),input:Math.round(document.querySelector('aside.inputs').getBoundingClientRect().width),logo:Math.round(document.querySelector('.brand-logo').getBoundingClientRect().height),overflow:document.documentElement.scrollWidth-innerWidth,buttons:buttons.map(b=>[b.innerText.trim(),b.getBoundingClientRect().right]),plot:document.querySelector('#go').textContent.trim(),chart:!!document.querySelector('.chart-main svg')};
    });
    const geometry=await measure();assert.equal(geometry.buttons.length,4,JSON.stringify(geometry));assert(geometry.buttons.every(b=>b[1]<=geometry.viewport+1));assert(geometry.overflow<=1,JSON.stringify(geometry));assert.equal(geometry.plot,'Plot');assert(geometry.chart);
    await iframe.locator('#keysuiteAddToAssembly').click();await iframe.locator('#keysuiteAddToQuotation').click();
    await page.waitForFunction(()=>qaMessages.length>=2);assert.deepEqual(await page.evaluate(()=>qaMessages.slice(-2).map(m=>m.route)),['assembly','quotation']);
    await iframe.locator('#keysuitePdf').click();await page.waitForFunction(()=>qaReports.length>0);assert(await page.evaluate(()=>qaReports[0].html.length>1000));
    await iframe.locator('.keysuite-cost-button').click();await page.locator('#costingAuditDialog[open]').waitFor();await page.locator('#costingAuditDialog .dialog-close').click();
    if(family==='BGF'){
     assert.match(await iframe.locator('body').innerText(),/ISO 9906.*Grade 3B/i);
     const frame=await page.locator('#'+id).elementHandle();const w=await frame.contentFrame();
     await page.evaluate(()=>KeySuiteBGFCurves.open('BGF 350E',3000));await page.waitForFunction(()=>document.getElementById('productBgfSelectorFrame')?.contentDocument?.querySelector('.selection-model')?.textContent.includes('BGF 350E'));
     assert.equal(await w.locator('#bgfDrive').inputValue(),'ENGINE');await w.locator('#bgfEngineRpm').fill('3000');await w.locator('#flow').fill('8');await w.locator('#head').fill('20');await w.locator('#go').click();
     assert.match(await w.locator('.selection-model').first().textContent(),/BGF 350E/);assert.equal((await w.evaluate(()=>window.__KEYSUITE_CURRENT_SELECTION())).speed_rpm,3000);
     // Restore original Product reference for screenshot.
     await page.evaluate(()=>KeySuiteBGFCurves.open('BGF 350M'));await page.waitForFunction(()=>document.getElementById('productBgfSelectorFrame')?.contentDocument?.querySelector('.selection-model')?.textContent.includes('BGF 350M'));
    }
    if(out)await page.screenshot({path:path.join(out,engine+'-Product-'+family+'.png')});
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS',engine,family,model,JSON.stringify(geometry));
   }catch(e){console.error('FAIL',engine,family,e.message);process.exitCode=1}
   finally{await page.close()}
  }
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
