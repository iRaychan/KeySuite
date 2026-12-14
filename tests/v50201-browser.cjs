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
      '$1window.testSelector={ESCore,chartBundle,buildReport,get state(){return state;},curveDb:typeof curveDb==="undefined"?window.ISO_SELECTOR_DB:curveDb};\n$2'));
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
    assert.equal(await page.locator('#velocityMoreOptions').evaluate(el=>el.hidden),true);
    assert.equal(await page.locator('#headUnitRow #velocityLimit').count(),0);
    assert.deepEqual(await page.evaluate(()=>['flow','flowUnit'].map((id,i)=>
      document.getElementById(id).getBoundingClientRect().width===document.getElementById(['head','headUnit'][i]).getBoundingClientRect().width)),[true,true]);
    await page.locator('.velocity-options-toggle').click();
    assert(await page.locator('#velocityLimit').isVisible());
    assert.equal(await page.locator('#velocityLimit').isChecked(),true);
    const metrics=await page.evaluate(()=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      return {engine:box('#engineDriven').closest, controls:box('.motor-inline').right,
        badges:box('#summary .badge:last-child').right,summary:box('#esSummaryToggle').right,
        fields:[...document.querySelectorAll('#velocityMoreOptions .bare-check')].map(el=>[el.offsetWidth,el.offsetHeight]),
        labels:[...document.querySelectorAll('#summary .badges .badge')].map(el=>el.textContent)};
    });
    assert.deepEqual(metrics.fields[0],metrics.fields[1]);
    assert.equal(Math.round(metrics.controls),Math.round(metrics.summary));
    assert.equal(Math.round(metrics.badges),Math.round(metrics.summary));
    assert.match(metrics.labels[1],/Pole/);
    if(process.env.KEYSUITE_V50203_EVIDENCE)await page.screenshot({path:path.join(process.env.KEYSUITE_V50203_EVIDENCE,'selector-alignment.png')});
    await page.fill('#flow','130');await page.fill('#head','40');await page.locator('#run').click();
    const exceeded=page.locator('.velocity-least-favourable .alt');
    assert(await exceeded.count()>0);
    assert.match(await exceeded.first().textContent(),/Velocity exceeded/);
    if(process.env.KEYSUITE_V50203_EVIDENCE)await page.screenshot({path:path.join(process.env.KEYSUITE_V50203_EVIDENCE,'selector-velocity-exceeded.png'),fullPage:true});
    await page.locator('#velocityLimit').uncheck();
    assert.equal(await exceeded.count(),0);
    await page.locator('#velocityLimit').check();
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
        const limited=chartBundle(choose.r,true,'screen');
        const screen=reads(limited);
        const pdf=reads(chartBundle(choose.r,false,'pdf'));
        KeySuiteVelocityEnvelope.setEnabled(false);
        const unlimited=chartBundle(choose.r,true,'screen');
        const full=reads(unlimited);
        if(location.search||location.pathname.includes('selector')){
          const inside=chart=>[...chart.matchAll(/<polyline points="([^"]+)"/g)].every(match=>
            match[1].split(' ').every(xy=>Number(xy.split(',')[0])<=672.000001));
          if(!['head','eff','power','npsh'].every(k=>inside(limited[k])&&inside(unlimited[k])))throw new Error('Curve outside plot');
        }
        KeySuiteVelocityEnvelope.setEnabled(true);
        return {screen,pdf,full};
      });
      assert.deepEqual(result,{screen:[true,true,true,true],pdf:[true,true,true,true],full:[false,false,false,false]},url);
    }
    await page.goto(base+'/selector-es/index.html');
    const reports=await page.evaluate(()=>{
      const {ESCore,curveDb,state,buildReport,chartBundle}=window.testSelector;
      const pump=curveDb.pumps.find(p=>p.id==='es-65-20-2900');
      const d=ESCore.dmax(pump);
      const point=ESCore.curvePoints(pump,d,1).find(p=>p.flowM3h>=82);
      const duties=[{label:'D1',totalFlowLps:point.flowM3h/3.6,headM:point.headM*.97,pumps:1}];
      const r=ESCore.buildMultiResult(pump,'flex',duties,{});
      state.duties=duties;
      state.rawFlow=Number(point.flowM3h.toFixed(1));
      state.rawHead=Number(duties[0].headM.toFixed(1));
      state.rawFlowText=String(state.rawFlow);
      state.rawHeadText=String(state.rawHead);
      KeySuiteVelocityEnvelope.setEnabled(true);
      const limited=buildReport(r);
      const a=chartBundle(r,true,'screen');
      KeySuiteVelocityEnvelope.setEnabled(false);
      const unlimited=buildReport(r);
      const b=chartBundle(r,true,'screen');
      const within=()=>1, exceeds=()=>1e6;
      const condition=[KeySuiteVelocityEnvelope.showComplianceLabel(pump,within),
        KeySuiteVelocityEnvelope.showComplianceLabel(pump,exceeds)];
      KeySuiteVelocityEnvelope.setEnabled(true);
      condition.push(KeySuiteVelocityEnvelope.showComplianceLabel(pump,within),
        KeySuiteVelocityEnvelope.showComplianceLabel(pump,exceeds));
      const xGrid=chart=>[...chart.matchAll(/<line x1="([^"]+)" y1="18" x2="\1"[^>]+\/><text[^>]*>([^<]+)<\/text>/g)].map(m=>[m[1],m[2]]);
      return {limited,unlimited,condition,axes:['head','eff','power','npsh'].every(k=>JSON.stringify(xGrid(a[k]))===JSON.stringify(xGrid(b[k])))};
    });
    assert.deepEqual(reports.condition,[true,false,true,true]);
    assert(reports.axes);
    assert.match(reports.limited,/class="pdf-iso">ISO/);
    assert.doesNotMatch(reports.unlimited,/class="pdf-iso">ISO/);
    const laterPages=html=>html.slice(html.indexOf('<section class="tech-page">'));
    assert(laterPages(reports.limited).includes('TECHNICAL DATA'));
    assert(laterPages(reports.limited).includes('dimension-page'));
    assert.equal(laterPages(reports.limited),laterPages(reports.unlimited));
    if(process.env.KEYSUITE_EVIDENCE_DIR){
      const evidence=await browser.newPage();
      const withoutAutoPrint=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
      await evidence.setContent(withoutAutoPrint(reports.limited),{waitUntil:'load'});
      await evidence.pdf({path:path.join(process.env.KEYSUITE_EVIDENCE_DIR,'ES-65-20-2P-velocity-on.pdf'),printBackground:true,preferCSSPageSize:true});
      await evidence.setContent(withoutAutoPrint(reports.unlimited),{waitUntil:'load'});
      await evidence.pdf({path:path.join(process.env.KEYSUITE_EVIDENCE_DIR,'ES-65-20-2P-velocity-off.pdf'),printBackground:true,preferCSSPageSize:true});
      await evidence.close();
    }
    const prefs=await browser.newPage();
    await prefs.addInitScript(()=>{
      const uid=()=>sessionStorage.getItem('test-user')||'operator-a';
      window.KeySuiteAuth={getSession:()=>({user:{id:uid()}}),getClient:()=>({
        auth:{getUser:async()=>({data:{user:{id:uid()}}})},
        from:()=>{
          let id=uid(), family='';
          const key=()=>['test-db',id,family].join(':');
          const builder={select:()=>builder,delete:()=>builder,eq:(field,value)=>{
            if(field==='user_id')id=value;else family=value;
            return builder;
          },maybeSingle:async()=>({data:JSON.parse(localStorage.getItem(key())||'null')}),
          upsert:async row=>{localStorage.setItem(['test-db',row.user_id,row.selector_family].join(':'),JSON.stringify({settings:row.settings}));return {};},
          then(resolve){localStorage.removeItem(key());resolve({});}};
          return builder;
        }
      })};
    });
    await prefs.goto(base+'/selector-es/index.html');
    await prefs.waitForFunction(()=>document.getElementById('velocityLimit')?.checked===true);
    await prefs.evaluate(()=>{
      document.getElementById('velocityLimit').click();
      document.getElementById('screenBep').checked=false;
      document.getElementById('saveEsDisplay').click();
    });
    await prefs.waitForFunction(()=>localStorage.getItem('test-db:operator-a:ES'));
    await prefs.goto(base+'/selector-es/index.html?product=1');
    await prefs.waitForFunction(()=>document.getElementById('velocityLimit')?.checked===false&&document.getElementById('screenBep').checked===false);
    await prefs.reload();
    await prefs.waitForFunction(()=>document.getElementById('velocityLimit')?.checked===false&&document.getElementById('screenBep').checked===false);
    await prefs.evaluate(()=>sessionStorage.setItem('test-user','operator-b'));
    await prefs.reload();
    await prefs.waitForFunction(()=>document.getElementById('velocityLimit')?.checked===true&&document.getElementById('screenBep').checked===true);
    await prefs.evaluate(()=>sessionStorage.setItem('test-user','operator-a'));
    await prefs.reload();
    await prefs.waitForFunction(()=>document.getElementById('screenBep').checked===false);
    await prefs.evaluate(()=>document.getElementById('resetEsDisplay').click());
    await prefs.reload();
    await prefs.waitForFunction(()=>document.getElementById('screenBep').checked===true);
    await prefs.close();
    assert.deepEqual(failures,[]);
    console.log('PASS real browser ES variant selection and all four on/off curves for ES, ISO and HSC, including PDF chart generation.');
  }finally{await browser.close();await new Promise(done=>server.close(done));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
