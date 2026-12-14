'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.join(root,name);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404).end();return;
  }
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  if(/^\/selector-(es|iso)\/index\.html$/.test(name)){
    res.end(fs.readFileSync(file,'utf8').replace(/( renderSummary\(\);\s*)(\}\)\(\);\s*<\/script>)/,
      '$1window.testSelector={ESCore,chartBundle,get state(){return state;},curveDb:typeof curveDb==="undefined"?window.ISO_SELECTOR_DB:curveDb};\n$2'));
    return;
  }
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1100},serviceWorkers:'block'});
    page.on('dialog',dialog=>dialog.dismiss());
    const failures=[];
    page.on('pageerror',error=>failures.push(error.message));
    await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await page.goto(base+'/selector-es/index.html');
    await page.locator('#flow').fill('198');
    await page.locator('#head').fill('60');
    await page.locator('#rpm').selectOption('2900');
    await page.locator('#run').click();
    const primary=page.locator('[data-pump="es-100-26g-2900"]');
    if(await primary.isVisible())await primary.click();
    assert.equal(await page.locator('#esVariantSelector').count(),0);
    await page.locator('[data-pump="es-100-26h-2900"]').click();
    assert.match(await page.locator('#summary h1').textContent(),/ES 100-26H/);
    assert.equal(await page.locator('#flow').inputValue(),'198');
    for(const url of ['/selector-es/index.html','/selector-iso/index.html','/selector-es/index.html?family=HSC']){
      await page.goto(base+url);
      const result=await page.evaluate(()=>{
        const {ESCore,chartBundle,state,curveDb}=window.testSelector;
        const choose=curveDb.pumps.flatMap(p=>{
          const d=ESCore.dmax(p);
          const ratio=urlSearchIsHsc()?1.2:1;
          const points=ESCore.curvePoints(p,d,ratio);
          const cut=ESCore.allowableFlow(p,d,ratio)*3.6;
          const endpoint=points.at(-1)?.flowM3h;
          const reference=ESCore.curvePoints(p,d,1);
          const sample=reference.find(pt=>pt.flowM3h>cut*.60);
          if(!(cut<endpoint*.985)||!sample)return [];
          const duties=[{label:'D1',totalFlowLps:sample.flowM3h/3.6,headM:sample.headM*.94,pumps:1}];
          const referenceResult=ESCore.buildMultiResult(p,'flex',duties,{});
          const r=ratio===1?referenceResult:ESCore.applyFlexibleSetting(referenceResult,d,ratio*50);
          return r?[{r,duties}]:[];
        })[0];
        function urlSearchIsHsc(){return location.search.includes('family=HSC');}
        if(!choose)return null;
        state.duties=choose.duties;
        const reads=cfg=>['head','eff','power','npsh'].map(k=>cfg[k].includes('#8b949e'));
        const screen=reads(chartBundle(choose.r,true,'screen'));
        const pdf=reads(chartBundle(choose.r,false,'pdf'));
        KeySuiteVelocityEnvelope.setEnabled(false);
        const full=reads(chartBundle(choose.r,true,'screen'));
        KeySuiteVelocityEnvelope.setEnabled(true);
        return {screen,pdf,full};
      });
      assert.deepEqual(result,{screen:[true,true,true,true],pdf:[true,true,true,true],full:[false,false,false,false]},url);
    }
    assert.deepEqual(failures,[]);
    console.log('PASS real browser ES variant selection and all four on/off curves for ES, ISO and HSC, including PDF chart generation.');
  }finally{await browser.close();await new Promise(done=>server.close(done));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
