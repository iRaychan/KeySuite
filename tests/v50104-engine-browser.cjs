'use strict';
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), origin='https://keysuite-fixture.invalid';
const output=process.env.KEYSUITE_TEST_OUTPUT;
const correctiveOutput=process.env.KEYSUITE_CORRECTIVE_OUTPUT;
const scriptOnly=/<script\b[^>]*>[\s\S]*?<\/script>/gi;
async function assertEngineAlignment(page,family){
  assert(await page.locator('#productBaseplateEngine').evaluate(node=>{
    const check=node.getBoundingClientRect(),label=node.nextElementSibling.getBoundingClientRect();
    return check.width>0&&label.left>=check.right&&Math.abs(label.top+label.height/2-check.top-check.height/2)<1;
  }));
  console.log(`PASS ${family} Baseplate Engine checkbox and label are centered on one row`);
}

async function selectorTests(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/selector-es/index.html');
  await page.evaluate(()=>{
    $('flow').value='30';$('head').value='30';$('flowUnit').value='m3h';$('headUnit').value='m';run();
  });
  const before=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current())}));
  const motor=page.getByLabel('Motor HP',{exact:true});
  await motor.selectOption('0.75');
  assert.match(await motor.locator('option:checked').textContent(),/\(-[\d.]+% SF\)/);
  const style=node=>{const css=getComputedStyle(node);return [css.color,css.backgroundColor,css.borderColor,css.backgroundImage]};
  const red=await motor.evaluate(style);
  assert(await motor.evaluate(node=>node.classList.contains('motor-hp-alert')));
  await motor.selectOption({index:0});
  assert.equal(before.payload.speed_rpm,2900);
  assert.deepEqual(await page.evaluate(()=>{
    const validate=data=>KeySuiteValidateSelectorDriver(data,()=>{});
    return [validate({motor_model:'3BM10-2'}),validate({}),validate({keysuite_bare_shaft:true}),
      validate({driver_type:'engine',pole:2,engine_id:'engine-bwc-4n55e'}),
      validate({driver_type:'engine',pole:4,engine_id:'engine-bwc-4n55e'}),
      validate({driver_type:'engine',pole:2,engine_undersized:true,engine_id:'engine-bwc-4n55e'})];
  }),[true,false,true,true,false,false]);
  assert(before.report.includes('tech-page'));
  await page.locator('#engineDriven').check();
  const air=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current())}));
  assert.equal(air.payload.driver_type,'engine');
  assert.equal(air.payload.speed_rpm,2900);
  assert(air.payload.engine_id);
  const rpm=page.getByLabel('Engine Speed (RPM)',{exact:true});
  assert.equal(await rpm.inputValue(),String(air.payload.speed_rpm));
  assert(await rpm.evaluate(node=>node.readOnly));
  assert(!await page.locator('#manualFrequency').isVisible());
  assert(!await page.locator('#voltage').isVisible());
  await page.getByLabel('Engine model',{exact:true}).selectOption('engine-bwc-3n25g');
  const water=await page.evaluate(()=>({payload:currentSelection(),report:buildReport(current()),head:current().performance.headM}));
  assert.equal(water.payload.speed_rpm,2900);
  assert.equal(water.payload.engine_rpm,3000);
  assert.equal(water.head,before.payload.head_m);
  assert.deepEqual(water.payload.duty_points,before.payload.duty_points);
  assert.equal(water.payload.motor_hp,undefined);
  assert.equal(await rpm.inputValue(),'2900');
  assert(!await page.getByLabel('Engine model',{exact:true}).evaluate(node=>node.classList.contains('motor-hp-alert')));
  await page.getByLabel('Engine model',{exact:true}).selectOption('engine-bac-40');
  assert(await page.getByText(/Selected Engine 4.7 HP is below/).isVisible());
  assert.deepEqual(await page.getByLabel('Engine model',{exact:true}).evaluate(style),red);
  if(output)await page.screenshot({path:path.join(output,'Engine-undersized-RPM.png')});
  await page.locator('#bareShaft').check();
  assert.equal(await page.locator('#engineDriven').isChecked(),false);
  assert.equal(await page.evaluate(()=>currentSelection().keysuite_bare_shaft),true);
  const bare=await page.evaluate(()=>buildReport(current()));
  await page.locator('#bareShaft').uncheck();
  const restored=await page.evaluate(()=>currentSelection());
  assert.equal(restored.speed_rpm,2900);
  assert(!restored.driver_type);
  assert(await page.locator('#manualFrequency').isVisible());
  assert(await page.locator('#voltage').isVisible());
  const low=await page.evaluate(()=>{
    const pump=ES_SELECTOR_DB.pumps.find(row=>row.pole===4);
    const q=pump.flow_lps.find(value=>value>0), perf=ESCore.performance(pump,ESCore.dmax(pump),q,1);
    const result=ESCore.buildMultiResult(pump,'trim',[{label:'D1',totalFlowLps:q,headM:perf.headM*.85,pumps:1}],{});
    if(!result)throw Error('4-pole fixture is outside the duty envelope');
    state={...state,results:[result],selectedIndex:0,duties:result.dutyPoints,rawFlow:q*3.6,rawHead:perf.headM*.85};
    $('engineDriven').checked=true;renderAll();
    return {payload:currentSelection(),report:buildReport(current())};
  });
  assert.equal(low.payload.speed_rpm,1450);
  assert.equal(await rpm.inputValue(),'1450');
  for(const [name,r,header] of [['automatic',air,air.payload.engine_rpm+'rpm'],['water-3000',water,'3000rpm'],['water-1500',low,'1500rpm']]){
    assert.equal((r.report.match(/<section /g)||[]).length,1);
    assert(r.report.includes('<div>'+header+'</div>'));
    assert(!r.report.includes('<section class="tech-page">'));
    assert.equal((r.report.match(/<div class="chart chart-/g)||[]).length,4);
    if(output)await print(page,r.report,'Engine-Performance-'+name+'.pdf');
  }
  if(output){
    await print(page,before.report,'Motor-Performance-regression.pdf');
    await print(page,bare,'Bare-Shaft-Performance-regression.pdf');
  }
  await page.locator('#engineDriven').uncheck();
  await page.evaluate(()=>{$('flow').value='80';$('head').value='90';run();});
  await page.locator('#engineDriven').check();
  await page.getByLabel('Engine model',{exact:true}).selectOption('engine-bwc-3n25g');
  assert.equal(await page.evaluate(()=>current().engineRequiredHp),await page.evaluate(()=>current().motor.requiredKw/.746*1.10));
  assert.equal(await rpm.inputValue(),'2900');
  assert(await page.getByLabel('Engine model',{exact:true}).evaluate(node=>node.classList.contains('motor-hp-alert')));
  if(output)await page.screenshot({path:path.join(output,'ES-65-26-undersized.png')});
  const switchTest=await page.evaluate(()=>{
    const driver=$('engineDriven');
    const change=checked=>{driver.checked=checked;driver.dispatchEvent(new Event('change'));};
    change(false);
    $('flow').value='80';$('head').value='80';run();
    const pump=ES_SELECTOR_DB.pumps.find(row=>row.model==='65-26'&&row.rpm===2900);
    const result=ESCore.buildMultiResult(pump,'trim',state.duties,{});
    if(!result)throw Error('ES 65-26 fixture could not solve the required duty');
    state.results=[result];state.selectedIndex=0;renderAll();
    const snapshot=()=>{
      const r=current(),p=r.performance;
      const html=new DOMParser().parseFromString(buildReport(r),'text/html');
      return {model:r.pump.model,impeller:r.impellerMm,speed:p.rpm,head:p.headM,
        efficiency:p.efficiencyPct,shaft:p.bhp,npshr:p.npshrM,frequency:r.frequencyHz,
        charts:[...html.querySelectorAll('.chart')].map(x=>x.innerHTML)};
    };
    const original=snapshot(),autoHp=current().motor.motorHp,required=current().motor.requiredKw/.746*1.10;
    change(true);
    const pick=$('summary').querySelector('[aria-label="Engine model"]');
    pick.value='';pick.dispatchEvent(new Event('change'));
    const engine=snapshot(),rated=currentSelection().engine_rpm,engineHp=current().engineDriver.hp;
    const payload=currentSelection();
    change(false);change(true);change(false);
    const repeated=snapshot();
    const repeatHp=current().motor.motorHp;
    const format=window.KeySuiteDriverSafetyFactor;
    const sf=[format(50,[{pumps:2,performance:{bhp:36.6}},{pumps:3,performance:{bhp:40}}]),
      format(30,[{performance:{bhp:40}}]),format(50,[{performance:{bhp:0}}])];
    return {original,engine,repeated,autoHp,repeatHp,required,engineHp,rated,payload,sf};
  });
  assert.deepEqual(switchTest.original,switchTest.engine);
  assert.deepEqual(switchTest.original,switchTest.repeated);
  assert.equal(switchTest.original.model,'65-26');
  assert.equal(switchTest.original.impeller,245);
  assert.equal(switchTest.original.speed,2900);
  assert.equal(switchTest.autoHp,switchTest.repeatHp);
  assert.equal(switchTest.rated,3000);
  assert.equal(switchTest.engineHp,55);
  assert.deepEqual(switchTest.sf,[' (25.0% SF)',' (-25.0% SF)','']);
  const {charts,...hydraulic}=switchTest.original;
  console.log('ES 80/80 hydraulic fixture',JSON.stringify({...hydraulic,motorHp:switchTest.autoHp,
    requiredEngineHp:switchTest.required,engineHp:switchTest.engineHp,engineRatedRpm:switchTest.rated}));
  await page.goto(origin+'/selector-iso/index.html');
  const iso=await page.evaluate(()=>{
    const pump=ISO_SELECTOR_DB.pumps.find(row=>row.pole===2&&row.flow_lps.some(value=>value>0));
    const q=pump.flow_lps.find(value=>value>0), perf=ESCore.performance(pump,ESCore.dmax(pump),q,1);
    const result=ESCore.buildMultiResult(pump,'trim',[{label:'D1',totalFlowLps:q,headM:perf.headM*.85,pumps:1}],{});
    if(!result)throw Error('ISO fixture is outside the duty envelope');
    state={...state,results:[result],selectedIndex:0,duties:result.dutyPoints,rawFlow:q*3.6,rawHead:perf.headM*.85};
    $('engineDriven').checked=true;renderAll();
    return {payload:currentSelection(),report:buildReport(current())};
  });
  assert.equal(iso.payload.driver_type,'engine');
  assert.equal((iso.report.match(/<section /g)||[]).length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS ES and ISO selectors. Real solved duties, 2900/3000/1500 RPM, bare-shaft exclusivity, undersizing, and one-page Engine report HTML.');
}

async function print(page,html,name) {
  const report=await page.context().newPage();
  try{
    await report.goto(origin+'/selector-es/index.html');
    await report.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));
    await report.pdf({path:path.join(output,name),preferCSSPageSize:true,printBackground:true});
  }finally{await report.close();}
}

async function hscTests(page) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/selector-es/index.html?family=HSC');
  const hydraulic=await page.evaluate(()=>{
    const p=KeySuiteHscData.pumps[0], q=800/3.6;
    const ratio=442/530, speed=.9;
    const ref=ESCore.performance(p,530,q,1);
    const trim=ESCore.performance(p,442,q*ratio,1);
    const varied=ESCore.performance({...p,flowMultiplier:1.4},442,q*ratio**1.4*speed,speed);
    $('flow').value='800';$('head').value='85';run();
    const r=current(), selection=currentSelection();
    const dims=KeySuiteHscGeometry.motorDimensions(r.pump.model,{hp:selection.motor_hp,
      pole:4,efficiencyClass:'IE3',voltage:415,phase:'3Ph',hz:50});
    return {ref,trim,varied,dims,selection,html:buildReport(r),count:KeySuiteHscData.products.length};
  });
  assert.equal(hydraulic.count,63);
  const starts=await page.evaluate(()=>{
    const atStart=svg=>{
      const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
      const [x,y]=doc.querySelector('polyline').getAttribute('points').split(' ')[0].split(',').map(Number);
      const scale=[...doc.querySelectorAll('text[text-anchor="end"]')].map(n=>Number(n.textContent));
      const height=Number(doc.documentElement.getAttribute('viewBox').split(' ').at(-1));
      return {x,value:(height-46-y)*Math.max(...scale)/(height-46-18)};
    };
    const result={...current(),impellerMm:530,speedRatio:1};
    const measure=pump=>atStart(chartBundle({...result,pump},true).power);
    return {screen:measure(result.pump),pdf:atStart(chartBundle(result,false,'pdf').power),
      variant:measure({...result.pump,zeroFlowPowerMultiplier:.5}),
      missing:measure({...result.pump,zeroFlowPowerMultiplier:null})};
  });
  // Independently fit workbook row 47: degree 2 for head and degree 6 for efficiency.
  const secondKiloWatts=9.80665*(100/3600)*108.24705294705298/.26733031674208142;
  assert.equal(starts.screen.x,72);
  assert(Math.abs(starts.screen.value-secondKiloWatts*.68)<.15,JSON.stringify(starts));
  assert(Math.abs(starts.pdf.value-secondKiloWatts*.68/.745699872)<.2,JSON.stringify(starts));
  assert(Math.abs(starts.variant.value-secondKiloWatts*.5)<.15,JSON.stringify(starts));
  assert(starts.missing.x>72);
  console.log('PASS HSC Power SVG in kW and PDF SVG in HP at zero flow',JSON.stringify(starts));
  assert(Math.abs(hydraulic.ref.headM-92.11068931068928)<1e-8);
  assert(Math.abs(hydraulic.ref.efficiencyPct-84)<2);
  assert(Math.abs(hydraulic.ref.npshrM-3.8)<.4);
  assert(Math.abs(hydraulic.trim.headM-hydraulic.ref.headM*(442/530)**2)<1e-9);
  assert(Math.abs(hydraulic.varied.headM-hydraulic.ref.headM*(442/530)**2*.9**2)<1e-9);
  assert(Math.abs(hydraulic.varied.referenceFlowLps-800/3.6)<1e-9);
  assert.equal(hydraulic.selection.product,'HSC');
  assert.equal(hydraulic.selection.speed_rpm,1450);
  assert.equal(hydraulic.selection.model,'HSC 250-200-520');
  assert(hydraulic.dims.available,JSON.stringify(hydraulic.dims));
  const {longitudinal:l,width:w}=hydraulic.dims.dimensions, m=hydraulic.dims.motor.dimension;
  assert.equal(l.L6,Math.ceil(655+.5*480+6+(m.BB-m.B)/2+m.B+m.C+m.E));
  assert.equal(w.W1,Math.max(326,770+2*hydraulic.dims.baseplate.gap,m.AB+2*hydraulic.dims.baseplate.gap));
  assert.equal(w.W,Math.max(1100,w.W1,m.AB+2*hydraulic.dims.baseplate.gap));
  assert.equal(hydraulic.selection.motor_hp,420);
  assert.equal(hydraulic.selection.motor_kw,315);
  assert.equal(hydraulic.selection.motor_model,'3BM420-4');
  assert.equal(hydraulic.dims.dimensions.overall.estimatedPumpsetWeightKg,3798);
  assert(hydraulic.html.includes('420 HP 4P'));
  const dimensions=await page.evaluate(()=>{
    const widths=()=>[document.documentElement.scrollWidth,innerWidth];
    const rects=['headChart','effChart','powerChart','npshChart'].map(id=>$(id).getBoundingClientRect().right);
    return {widths:widths(),rects,dpr:devicePixelRatio,ua:navigator.userAgent};
  });
  assert(dimensions.widths[0]<=dimensions.widths[1],JSON.stringify(dimensions));
  assert(dimensions.rects.every(right=>right<=dimensions.widths[1]),JSON.stringify(dimensions));
  console.log('HSC layout at default browser zoom',JSON.stringify(dimensions));
  if(output&&!process.argv.includes('--webkit'))await page.screenshot({path:path.join(output,'HSC-Selector.png')});
  assert(hydraulic.html.includes('3BM420-4'));
  assert(hydraulic.html.includes('hsc-dimension.png'));
  assert(hydraulic.html.includes('DN250 PN16'));
  assert(!hydraulic.html.includes('undefined mm'));
  if(output&&!process.argv.includes('--webkit'))await print(page,hydraulic.html,'HSC-Motor-Performance.pdf');

  await page.evaluate(()=>{
    const allowance=current().motor.requiredKw;
    current().motor.requiredKw=316;
    renderAll();
    if(currentSelection().motor_model!==null||!document.querySelector('.motor-warning')?.textContent.includes('No compatible Motor'))
      throw Error('An insufficient catalogue was reported as a valid motor recommendation');
    current().motor.requiredKw=allowance;
    renderAll();
  });
  await page.getByLabel('Motor HP',{exact:true}).selectOption('335');
  assert.equal(await page.evaluate(()=>currentSelection().motor_model),'3BM335-4');
  await page.getByLabel('Motor HP',{exact:true}).selectOption('270');
  assert((await page.locator('.motor-warning').innerText()).includes('below pump BHP'));
  await page.getByLabel('Motor HP',{exact:true}).selectOption('auto');
  const settings=await page.evaluate(async()=>{
    localStorage.setItem('ks_selector_display_es',JSON.stringify({screenBep:true}));
    document.getElementById('screenBep').checked=false;
    document.getElementById('saveEsDisplay').click();
    return [JSON.parse(localStorage.getItem('ks_selector_display_es')).screenBep,
      JSON.parse(localStorage.getItem('ks_selector_display_hsc')).screenBep];
  });
  assert.deepEqual(settings,[true,false]);
  await page.locator('#engineDriven').check();
  const driver=await page.evaluate(()=>({payload:currentSelection(),html:buildReport(current()),
    hp:current().engineRequiredHp,motorKw:current().motor.requiredKw}));
  assert.equal(await page.getByLabel('Engine Speed (RPM)').inputValue(),'1450');
  assert(driver.payload.engine_rpm>0);
  assert.equal(driver.hp,driver.motorKw/.746*1.10);
  for(const field of ['speed_rpm','impeller_mm','efficiency','npshr','shaft_kw','flow_m3h','head_m'])
    assert.equal(driver.payload[field],hydraulic.selection[field],field);
  assert.equal(await page.getByLabel('Battery & Cable').inputValue(),'0');
  const battery=page.getByLabel('Battery & Cable');
  assert.deepEqual(await battery.locator('option:enabled').evaluateAll(options=>options.map(option=>option.value)),['0','12','24']);
  for(const voltage of ['12','24','0']){
    await battery.selectOption(voltage);
    assert.equal(await battery.inputValue(),voltage);
    assert.equal(await page.evaluate(()=>currentSelection().battery_voltage),Number(voltage)||null);
  }
  assert(!driver.html.includes('<section class="tech-page">'));
  if(output&&!process.argv.includes('--webkit'))await print(page,driver.html,'HSC-Engine-Performance.pdf');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({duty:hydraulic.selection.required_flow_m3h,impeller:hydraulic.selection.impeller_mm,
    motorHp:hydraulic.selection.motor_hp,engineHpRequired:driver.hp,
    dims:hydraulic.dims.dimensions,rev:driver.payload.engine_rpm},null,2));
}

async function quickSelectionTests(page){
  await page.goto(origin+'/index.html');
  await page.evaluate(()=>{
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('dashboard').classList.add('active');
    const brand={id:'bgr',brand_name:'B.G.Reich',brand_type:'master'};
    window.KeySuiteV391={state:{coreReady:true,brands:[brand]},
      brandFamilies:()=>[{family:'ES',label:'ES'},{family:'HSC',label:'HSC'},{family:'ISO',label:'ISO'},{family:'CHC',productGroup:'CHC_G2',label:'CHC C6'},
        {family:'ENGINE',label:'Engine'},{family:'MOTOR',label:'Motor'}]};
    window.KeySuiteAuthority={state:{loaded:true,access:{role:'owner'}},isBrandSeriesAllowed:()=>true};
    localStorage.setItem('keysuite-v39442-quick-pref-local',JSON.stringify({keys:['bgr|ENGINE','bgr|MOTOR','bgr|ES']}));
  });
  for(const file of ['customer-selection.js','pricing.js','v388-dashboard-keycore.js','product-family-registry-v50047.js','v50033-series-registry.js','v40201-quick-selection.js'])
    await page.addScriptTag({url:origin+'/'+file});
  await page.locator('#ks39442Pref summary').click();
  const grid=page.locator('#ks39442PrefGrid');
  await grid.locator('[data-pref-key="bgr|ES"]:checked').waitFor();
  assert.equal(await grid.locator('[data-pref-key="bgr|ENGINE"],[data-pref-key="bgr|MOTOR"]').count(),0);
  await page.getByRole('button',{name:'Select All Allowed',exact:true}).click();
  await page.getByRole('button',{name:'Save Preference',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('keysuite-v39442-quick-pref-local')).keys),['bgr|ES','bgr|HSC','bgr|ISO','bgr|CHC_G2']);
  if(output)await grid.screenshot({path:path.join(output,'Quick-Pump-eligible-series.png')});
  await grid.locator('[data-pref-key="bgr|ISO"]').uncheck();
  await grid.locator('[data-pref-key="bgr|HSC"]').uncheck();
  await grid.locator('[data-pref-key="bgr|CHC_G2"]').uncheck();
  await page.locator('#ksDashFlow').fill('30');
  await page.locator('#ksDashHead').fill('30');
  await page.locator('#ks42704IncludeCold').check();
  await page.locator('#ksDashSelect').click();
  const firstEs=page.locator('#ksV39442Results .ks39442-model').first();
  await firstEs.waitFor({timeout:15000});
  assert(!(await page.locator('#ksV39442Results').innerText()).includes('Engine'));
  await firstEs.getByText('Cold Item',{exact:true}).waitFor();
  const pumpName=await firstEs.locator('.ks39442-model-name b').textContent();
  await page.evaluate(model=>{KeySuitePricing.syncPriceListSettings({esProducts:[{
    id:model,model,variants:[{material:'CI / SS / SS / MS',priceUsd:450,rarity:'many'}]
  }]});},pumpName);
  await page.locator('#ksDashSelect').click();
  await firstEs.getByText('Cold Item',{exact:true}).waitFor({state:'hidden'});
  await grid.locator('[data-pref-key="bgr|ES"]').uncheck();
  await grid.locator('[data-pref-key="bgr|HSC"]').check();
  await page.locator('#ksDashFlow').fill('800');
  await page.locator('#ksDashHead').fill('85');
  await page.locator('#ksDashSelect').click();
  const result=page.locator('#ksV39442Results .ks39442-model').filter({hasText:'HSC 250-200-520'});
  await result.waitFor({timeout:15000});
  assert(await result.getByText('Cold Item',{exact:true}).isVisible());
  await page.evaluate(()=>{
    window.KeySuiteHSC={hasSourcePrice:(id,material)=>id==='hsc-250-200-520'&&material==='CI / SS / SS / MS'};
  });
  for(const enabled of [false,true]){
    await page.locator('#ks42704IncludeCold').setChecked(enabled);
    await page.locator('#ksDashSelect').click();
    await result.waitFor({timeout:15000});
    assert.equal(await result.getByText('Cold Item',{exact:true}).count(),0);
  }
  await grid.locator('[data-pref-key="bgr|HSC"]').uncheck();
  await grid.locator('[data-pref-key="bgr|CHC_G2"]').check();
  await page.locator('#ksDashFlow').fill('32');
  await page.locator('#ksDashHead').fill('48');
  await page.evaluate(()=>{
    const customer={id:'fixture',pricingCategoryId:'usd-only'};
    window.KeySuiteApp={getPricingCustomer:()=>customer};
    KeySuitePricing.syncPriceListSettings({
      categories:[{id:'usd-only',productRules:{CHC_G2:{currencies:['USD'],margin:.15}}}],
      products:['CHC 32-40','CHC 32-40-2'].map(model=>({id:model,model,pricesByCurrency:{RMB:{CHC:3468}}}))
    });
  });
  const chc=page.locator('#ksV39442Results .ks39442-model-name b');
  let hotOrder;
  for(const enabled of [true,false]){
    await page.locator('#ks42704IncludeCold').setChecked(enabled);
    await page.locator('#ksDashSelect').click();
    for(const model of ['CHC 32-40','CHC 32-40-2']){
      const result=chc.getByText(model,{exact:true});
      await result.waitFor({timeout:20000});
      assert.equal(await result.locator('..').getByText('Cold Item',{exact:true}).count(),0);
    }
    const models=await chc.allTextContents();
    if(enabled){
      assert(models.length>2);
      assert(await page.locator('#ksV39442Results').getByText('Cold Item',{exact:true}).count()>0);
      hotOrder=models.filter(name=>['CHC 32-40','CHC 32-40-2'].includes(name));
    }else assert.deepEqual(models,hotOrder);
  }
  assert.equal(await page.evaluate(()=>KeySuitePricing.findPrice('CHC 32-40')),null);
  console.log('PASS CHC C6 at 32 m³/h @ 48 m with RMB prices and USD-only customer, both checkbox settings, no automatic costing.');
  await grid.locator('[data-pref-key="bgr|CHC_G2"]').uncheck();
  await grid.locator('[data-pref-key="bgr|HSC"]').check();
  await page.locator('#ksDashFlow').fill('800');
  await page.locator('#ksDashHead').fill('85');
  await page.locator('#ksDashSelect').click();
  await result.waitFor({timeout:15000});
  await page.evaluate(()=>{
    window.KeySuiteApp={showPage:id=>{
      document.querySelector('.page.active')?.classList.remove('active');
      document.getElementById(id)?.classList.add('active');
    }};
  });
  await page.addScriptTag({url:origin+'/v40001-product-series-overhaul.js'});
  await result.click();
  await page.locator('#selectorHsc.active').waitFor();
  const frame=page.frameLocator('#selectorHscFrame');
  await frame.locator('#summary h1').getByText('HSC 250-200-520',{exact:true}).waitFor();
  assert.equal(await frame.locator('#run').textContent(),'Select');
  assert(await frame.locator('#npshChart').evaluate(node=>node.getBoundingClientRect().right<=window.innerWidth));
  assert.equal(await page.locator('[data-nav-group="selectorMenu"] > .nav-submenu > button[data-page="selectorHsc"]').count(),0);
  await page.evaluate(()=>{window.KEYSUITE_ACCESS={role:'owner'};});
  await page.addScriptTag({url:origin+'/v40001-multibrand.js'});
  const series=await page.evaluate(()=>{
    const registry=KeySuiteV391;
    registry.state.brands=[{id:'bgr',brand_name:'B.G.Reich',brand_key:'b.g.reich',brand_type:'master',active:true}];
    registry.renderSelectorTree();
    return [...document.querySelectorAll('#v41222SelectorBrandTree [data-brand-id="bgr"] .v391-family-btn')].map(b=>b.textContent);
  });
  assert.deepEqual(series.slice(series.indexOf('ES'),series.indexOf('ES')+3),['ES','HSC','ISO']);
  assert.equal(series.filter(s=>s==='HSC').length,1);
  console.log('PASS Quick Pump Selection preferences, priced and unpriced ES and HSC configurations, both Cold Item states, HSC opening, and B.G.Reich Selection navigation.');
}

async function productTests(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.goto(origin+'/index.html');
  await page.evaluate(()=>{
    window.KEYSUITE_ACCESS={email:'owner@fixture.invalid',role:'owner',company_id:'fixture',quotation_prefix:'QA'};
    window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS};
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('loginView').classList.add('hidden');
    window.KEYSUITE_SECURE_DATA={categories:[],users:[]};
  });
  for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','motor.js','coupling.js','hsc-data.js','hsc-geometry.js','configuration-price-grid.js','costing-hold.js','baseplate.js','assembly.js','engine-catalogue.js','engine.js','quotation-templates.js'])
    await page.addScriptTag({url:origin+'/'+file});
  await page.addScriptTag({url:origin+'/component-prices-v50011.js'});
  await page.evaluate(async()=>{
    const category={id:'category',productRules:{HSC:{currencies:['USD','STOCK'],margin:.2,useFuelCharge:false},ENGINE:{currencies:['USD','RMB','MYR','STOCK'],margin:.2,useFuelCharge:false},
      BASEPLATE:{currencies:['MYR'],margin:.2,useFuelCharge:false},
      ES:{currencies:['MYR'],margin:.2,useFuelCharge:false},
      COUPLING:{currencies:['MYR'],margin:.2,useFuelCharge:false}}};
    const c={id:'fixture-customer',company:'Engine test customer',pricingCategoryId:category.id,contacts:[{name:'Test contact'}]};
    store.set('ks_customers',[c]);
    refreshCustomers();applyQuotationCustomerSelection(c.id,{refreshPrices:false});
    Object.assign(KEYSUITE_SECURE_DATA,{categories:[category],productMultipliers:{ENGINE:{USD:5,RMB:.5,MYR:1}}});
    KEYSUITE_SECURE_DATA.esProducts=['ES 65-26','ES 80-26'].map(model=>({id:model,model,
      variants:[{material:'CI / SS / SS',priceMyr:8000}]}));
    KeySuitePricing.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteCoupling.init({categories:[category],couplingProducts:[{id:'fcl200',model:'FCL 200',componentType:'pin_bush',priceMyr:330}]},KEYSUITE_ACCESS);
    window.enginePriceFixture={
      ks_hsc_price_overrides:[],
      ks_engine_catalogue:[{id:'engine-bwc-3n25g',starting_voltages:[12,24]}],ks_engine_battery_prices:[{voltage:12,price:null},{voltage:24,price:null}],ks_baseplate_tank_prices:[{tank_size:'S',price:null}],
      ks_engine_prices:[{product_id:'engine-bwc-3n25g',currency:'USD',price:1170,rarity:'common'},
        {product_id:'engine-bwc-4n60e',currency:'USD',price:1494,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'RMB',price:9000,rarity:'common'},
        {product_id:'engine-bwc-3n25g',currency:'MYR',price:6150,rarity:'common'}]
    };
    window.assemblyFixture=[];
    enginePriceFixture.ks_engine_prices.push({product_id:'engine-bwc-4n55e',currency:'USD',price:1400,rarity:'common'});
    window.baseplateFixture={};
    window.baseplateSaveControl={count:0,delay:0,fail:false};
    window.KeySuiteAuth={getClient:()=>({rpc:async(name,args)=>{
      if(name==='keysuite_can_view_costing_breakdown_v50031')return {data:true};
      if(name==='keysuite_save_es_configurations_v50110'){
        const product=KEYSUITE_SECURE_DATA.esProducts.find(p=>p.id===args.p_product_id);
        const property={USD:'priceUsd',RMB:'priceRmb',MYR:'priceMyr'}[args.p_currency];
        return {data:product.variants.map(v=>{
          const edit=args.p_edits.find(edit=>edit.material===v.material);
          return edit?{...v,[property]:edit.price,rarity:edit.rarity}:v;
        })};
      }
      if(name==='keysuite_list_assemblies_v218')return {data:assemblyFixture};
      if(name==='keysuite_save_assembly_v218'){assemblyFixture=[args.p_assembly];return {data:assemblyFixture};}
      if(name.startsWith('keysuite_save_')&&name.includes('baseplate_costing')){
        baseplateSaveControl.count++;
        if(baseplateSaveControl.delay)await new Promise(resolve=>setTimeout(resolve,baseplateSaveControl.delay));
        if(baseplateSaveControl.fail)return {error:{message:'Fixture write rejected'}};
        baseplateFixture[args.p_costing.family]=structuredClone(args.p_costing);
        return {data:structuredClone(args.p_costing)};
      }
      return {data:null};
    },from:table=>({
      select:()=>{
        if(table==='ks_hsc_baseplate_costing')return {eq:()=>({maybeSingle:async()=>({data:null})})};
        const rows=enginePriceFixture[table]||[];
        if(table==='ks_hsc_price_overrides'){
          const query={order:()=>query,range:async(start,end)=>({data:rows.slice(start,end+1)})};
          return query;
        }
        return Promise.resolve({data:rows});
      },


      upsert:async payload=>{
        const rows=enginePriceFixture[table];
        for(const row of Array.isArray(payload)?payload:[payload]){
          const i=rows.findIndex(existing=>row.tank_size?existing.tank_size===row.tank_size:
            row.voltage?existing.voltage===row.voltage:existing.product_id===row.product_id&&existing.currency===row.currency&&existing.material===row.material);
          if(i<0)rows.push(row);else rows[i]=row;
        }
        return {};
      }})})};
    await KeySuiteEngine.load();
    window.priceCustomer=c;
  });
  for(const file of ['iso-products-v50011.js','v40205-motor-baseplate-data.js','v40205-motor-baseplate.js'])
    await page.addScriptTag({url:origin+'/'+file});
  await page.addScriptTag({url:origin+'/hsc.js'});
  await page.evaluate(async()=>{
    window.KeySuiteV40001={defaultPricingBrand:()=> 'bgr',brandContext:()=>({id:'bgr',name:'B.G.Reich'})};
    await KeySuiteHSC.load();
  });
  assert.deepEqual(await page.evaluate(()=>{
    const opts={customer:priceCustomer};
    const price=KeySuiteHSC.findPrice('hsc-250-200-520','CI / SS / SS / MS',opts);
    return [price.calc.sourcePrice,price.calc.multiplier,price.calc.baseMyr,
      KeySuiteHSC.findPrice('hsc-100-80-240','CI / SS / SS / MS',opts)];
  }),[4954,6.18,4954*6.18,null]);
  await page.addScriptTag({url:origin+'/v40001-product-series-overhaul.js'});
  await page.addScriptTag({url:origin+'/costing-audit-v50032.js'});
  await page.evaluate(()=>KeySuiteCostingAudit.enhance());
  await page.evaluate(()=>KeySuiteApp.showPage('productHSC'));
  await page.locator('#hscSeries [data-hsc-series="200"]').click();
  assert.equal(await page.locator('#hscProducts [data-action="Curve"]').count(),1);
  assert.equal(await page.locator('#hscProducts [data-action="Curve"]:enabled').count(),1);
  assert.deepEqual(await page.locator('#hscProducts .product-model-row').first().locator('button').allTextContents(),['Cost','Assembly','Quote']);
  assert.equal(await page.locator('#hscCount').textContent(),await page.evaluate(()=>KeySuiteHscData.products.filter(p=>Number(p.model.split('-')[1])===200).length+' models'));
  assert(await page.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#hscSeries [data-hsc-series]')];
    const groups=[...new Set(KeySuiteHscData.products.map(p=>Number(p.model.split('-')[1])))].sort((a,b)=>a-b);
    return buttons.map(b=>Number(b.dataset.hscSeries)).join()===groups.join();
  }));
  await page.locator('#hscMaterial').selectOption('CI / BR / SS');
  await page.locator('#hscSealType').selectOption('Gland Packing');
  await page.evaluate(()=>KeySuiteApp.showPage('hscPriceList'));
  await page.locator('#hscPriceSearch').fill('250-200-520');
  const hscPriceRow=page.locator('#hscPriceRows tr').first();
  assert.equal(await hscPriceRow.locator('input').count(),6);
  assert.equal(await hscPriceRow.getByLabel('HSC 250-200-520 CI / SS / SS / MS USD price',{exact:true}).inputValue(),'4,954.00');
  const hscInputs=hscPriceRow.locator('input'),hscRarities=hscPriceRow.locator('select');
  const rarities=['many','common','rare','fixed','common','many'];
  const values=['1,000,000.00','0','','4954','200','300'];
  for(let i=0;i<6;i++){await hscInputs.nth(i).fill(values[i]);await hscRarities.nth(i).selectOption(rarities[i]);}
  await hscPriceRow.getByRole('button',{name:'Save HSC 250-200-520'}).click();
  await page.getByText('HSC prices and rarity saved.',{exact:true}).waitFor();
  await page.evaluate(()=>KeySuiteHSC.load());
  assert.deepEqual(await hscInputs.evaluateAll(nodes=>nodes.map(node=>node.value)),['1,000,000.00','0.00','','4,954.00','200.00','300.00']);
  assert.deepEqual(await hscRarities.evaluateAll(nodes=>nodes.map(node=>node.value)),rarities);
  assert.equal(await page.evaluate(()=>KeySuiteHSC.findPrice('hsc-250-200-520','CI / SS / SS / MS',{customer:priceCustomer}).calc.rarity),'fixed');
  await page.evaluate(()=>{document.getElementById('hscPriceTopScroll').scrollLeft=120;});
  await page.waitForFunction(()=>document.getElementById('hscPriceTableWrap').scrollLeft===120);
  await page.evaluate(()=>{document.getElementById('hscPriceTableWrap').scrollLeft=220;});
  await page.waitForFunction(()=>document.getElementById('hscPriceTopScroll').scrollLeft===220);
  await page.locator('#hscPriceList summary').click();
  await page.locator('#hscCurrency').selectOption('RMB');
  assert.deepEqual(await hscInputs.evaluateAll(nodes=>nodes.map(node=>node.value)),Array(6).fill(''));
  await page.locator('#hscCurrency').selectOption('USD');
  assert.equal(await hscInputs.first().inputValue(),'1,000,000.00');
  if(correctiveOutput)await page.locator('#hscPriceList').screenshot({path:path.join(correctiveOutput,'HSC-Price-Grid.png')});
  await page.addScriptTag({url:origin+'/pricelist.js'});
  await page.evaluate(()=>{
    window.fixtureEsMaterials=['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507'];
    KEYSUITE_SECURE_DATA.esProducts.push({id:'matrix-es',model:'ES Matrix Fixture',rarity:'common',
      variants:fixtureEsMaterials.map(material=>({material,priceMyr:900,priceUsd:null,priceRmb:null}))});
    KeySuitePriceList.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    KeySuiteApp.showPage('esPriceList');
  });
  await page.locator('#esPriceList summary').first().click();
  await page.locator('#esPriceCurrency').selectOption('MYR');
  await page.locator('#esPriceSearch').fill('Matrix Fixture');
  const matrix=page.locator('#esPriceRows tr').first();
  const esInputs=matrix.locator('input[data-es-price]:not([disabled])');
  const esRarities=matrix.locator('select[data-original-rarity]:not([disabled])');
  assert.equal(await esInputs.count(),8);
  for(let i=0;i<8;i++){
    await esInputs.nth(i).fill(i===0?'1,000,000.00':i===1?'0':i===2?'':String(100+i));
    await esRarities.nth(i).selectOption(['many','common','rare','fixed'][i%4]);
  }
  await matrix.getByRole('button',{name:'Save ES Matrix Fixture'}).click();
  await page.getByText('ES Matrix Fixture MYR prices and rarity saved.',{exact:true}).waitFor();
  await page.evaluate(()=>KeySuitePriceList.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS));
  assert.deepEqual(await esInputs.evaluateAll(nodes=>nodes.map(n=>n.value)),['1,000,000.00','0.00','','103.00','104.00','105.00','106.00','107.00']);
  assert.deepEqual(await esRarities.evaluateAll(nodes=>nodes.map(n=>n.value)),['many','common','rare','fixed','many','common','rare','fixed']);
  const materialRarity=await page.evaluate(()=>KeySuitePricing.findEsPrice('matrix-es','CI / CI / SS / GP',{customer:priceCustomer}).calc.rarity);
  assert.equal(materialRarity,'fixed');
  await page.locator('#esPriceCurrency').selectOption('USD');
  assert.deepEqual(await esInputs.evaluateAll(nodes=>nodes.map(n=>n.value)),Array(8).fill(''));
  await page.evaluate(()=>{KEYSUITE_SECURE_DATA.esProducts.pop();});
  console.log('PASS ES eight and HSC six configuration groups, independent rarity and source prices, reload, blank/zero/large values, and synchronized HSC scrollbars.');
  await page.evaluate(async()=>{enginePriceFixture.ks_hsc_price_overrides=[];await KeySuiteHSC.load();KeySuiteApp.showPage('productHSC');});
  if(correctiveOutput)await page.locator('#productHSC').screenshot({path:path.join(correctiveOutput,'HSC-Product.png')});
  await page.locator('#hscProducts [data-action="Curve"]:enabled').click();
  await page.frameLocator('#selectorHscFrame').locator('#summary h1').waitFor();
  assert.equal(await page.frameLocator('#selectorHscFrame').locator('#summary h1').textContent(),'HSC 250-200-520');
  const hscFrame=page.frame({url:/family=HSC/});
  await hscFrame.waitForFunction(()=>document.body.classList.contains('ks3963-product-es'));
  assert.equal(await hscFrame.locator('#material').inputValue(),'CI / BR / SS');
  assert.equal(await hscFrame.locator('#sealType').inputValue(),'Gland Packing');
  assert(await hscFrame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
    ['headChart','effChart','powerChart','npshChart'].every(id=>document.getElementById(id).getBoundingClientRect().right<=innerWidth)));
  assert.equal(await hscFrame.locator('#run').textContent(),'Plot');
  await hscFrame.getByRole('button',{name:'Cost',exact:true}).waitFor();
  assert.deepEqual(await hscFrame.locator('.top .actions button').allTextContents(),['Cost','PDF','Assembly','Quote']);
  for(const width of [1280,1536,1920]){
    await page.setViewportSize({width,height:1120});
    const check=await hscFrame.evaluate(()=>{
      const elements=[...document.querySelectorAll('.top .actions button,.kpi-core,#headChart,#effChart,#powerChart,#npshChart')];
      return {innerWidth,scroll:document.documentElement.scrollWidth,scale:visualViewport.scale,
        bounds:elements.map(node=>Math.ceil(node.getBoundingClientRect().right))};
    });
    assert.equal(check.scale,1);
    assert(check.scroll<=check.innerWidth&&check.bounds.every(right=>right<=check.innerWidth),JSON.stringify(check));
  }
  await page.setViewportSize({width:1536,height:1120});
  if(correctiveOutput)await page.locator('#selectorHsc').screenshot({path:path.join(correctiveOutput,'HSC-Product-Curve-after.png')});
  const curveHeader=await page.evaluate(()=>{
    const title=document.getElementById('hscSelectorTitle').getBoundingClientRect();
    const actions=document.getElementById('hscCurveActions').getBoundingClientRect();
    const host=document.querySelector('#selectorHsc .product-curve-selector-head').getBoundingClientRect();
    return {gap:actions.left-title.right,end:host.right-actions.right};
  });
  assert(curveHeader.gap>50&&Math.abs(curveHeader.end)<3,JSON.stringify(curveHeader));
  await page.locator('#hscCurveBack').click();
  assert.equal(await page.locator('#hscSeries .active').textContent(),'HSC 200');
  await page.locator('#hscSearch').fill('250-200-320');
  assert.equal(await page.locator('#hscProducts .product-model-row').count(),1);
  assert.equal(await page.locator('#hscProducts [data-action="Curve"]').count(),0);
  await page.locator('#hscSearch').fill('');
  await page.evaluate(()=>{
    const model=KeySuiteHscData.products.find(p=>p.model==='HSC 250-200-520');
    KeySuiteHscData.products.push({...model,id:'fixture-future',model:'HSC 250-210-520'});
  });
  await page.locator('#hscSearch').fill('250-210-520');
  assert.equal(await page.locator('#hscSeries .active').textContent(),'HSC 210');
  assert.equal(await page.locator('#hscProducts [data-action="Curve"]').count(),0);
  await page.evaluate(()=>KeySuiteHscData.pumps.push({...KeySuiteHscData.pumps[0],model:'250-210-520'}));
  await page.locator('#hscSearch').fill('HSC 250-210-520');
  assert.equal(await page.locator('#hscProducts [data-action="Curve"]').count(),1);
  await page.evaluate(()=>{KeySuiteHscData.products.pop();KeySuiteHscData.pumps.pop();});
  await page.locator('#hscSearch').fill('');
  for(const file of ['bsw-data-v50027.js','bsw-v50027.js'])await page.addScriptTag({url:origin+'/'+file});
  await page.evaluate(()=>KeySuiteApp.showPage('productBsw'));
  assert.equal(await page.locator('#bswProductGrid .product-model-row').filter({hasText:'50F10-2T'}).locator('[data-bsw-curve]').count(),1);
  assert.equal(await page.locator('#bswProductGrid .product-model-row').filter({hasText:'50F15-2T'}).locator('[data-bsw-curve]').count(),0);
  await page.evaluate(()=>KeySuiteApp.showPage('productHSC'));
  assert.equal(await page.locator('#hscSealType').inputValue(),'Gland Packing');
  await page.evaluate(()=>{
    KeySuiteApp.showPage('selectorHsc');
    window.scrollTo(0,0);
  });
  await hscFrame.waitForFunction(()=>document.getElementById('run').textContent==='Select');
  await hscFrame.evaluate(()=>{$('flow').value='800';$('head').value='85';run();});
  if(correctiveOutput)await page.screenshot({path:path.join(correctiveOutput,'HSC-Selection-after.png')});
  await page.evaluate(()=>KeySuiteApp.showPage('selectorEs'));
  const esFrame=await (await page.locator('#selectorEsFrame').elementHandle()).contentFrame();
  assert(esFrame);
  await esFrame.evaluate(()=>{$('flow').value='30';$('head').value='30';run();});
  if(correctiveOutput)await page.screenshot({path:path.join(correctiveOutput,'ES-Selection-reference.png')});
  await page.evaluate(()=>{
    window.selectionRoutes=[];
    window.addEventListener('message',event=>{
      if(event.data?.type==='KEYSUITE_ADD_SELECTION'&&event.source===document.getElementById('selectorEsFrame').contentWindow){
        selectionRoutes.push(event.data);
        event.stopImmediatePropagation();
      }
    },true);
  });
  await esFrame.evaluate(()=>{$('flow').value='80';$('head').value='80';run();});
  await esFrame.locator('#engineDriven').check();
  await esFrame.locator('#keysuiteAddToQuotation').click();
  await esFrame.locator('#keysuiteAddToAssembly').click();
  await page.waitForFunction(()=>selectionRoutes.length===2);
  assert.deepEqual(await page.evaluate(()=>selectionRoutes.map(({route,payload})=>[route,payload.driver_type,
    payload.engine_hp,payload.engine_rpm,payload.pump_operating_rpm,payload.battery_voltage,payload.motor_model??null])),
    [['quotation','engine',55,3000,2900,null,null],['assembly','engine',55,3000,2900,null,null]]);
  assert.equal(await page.evaluate(()=>KeySuiteEngine.findPrice('BAC 40',{customer:priceCustomer})),null);
  assert.deepEqual(await page.evaluate(()=>{
    const options={customer:priceCustomer,category:KEYSUITE_SECURE_DATA.categories[0]};
    const item=KeySuiteEngine.makeItem('BWC 3N25G',{...options,standalone:true});
    const found=KeySuiteEngine.findPrice('BWC 3N25G',options);
    return [item.model,item.description,found.calc.sourceCurrency,found.calc.baseMyr,found.calc.brandMargin];
  }),['BWC 3N25G','B.G.Reich 25HP 3000rpm Water Cooled Engine','MYR',6150,0]);
  await page.evaluate(()=>KeySuiteApp.showPage('enginePriceList'));
  await page.locator('#enginePriceCooling').selectOption('Air Cooled');
  assert.equal(await page.locator('#enginePriceRows tr').count(),6);
  const price=page.locator('#enginePriceRows tr').first().locator('input');
  await price.fill('1,250.00');
  await page.getByRole('button',{name:'Save BAC 40',exact:true}).click();
  await page.evaluate(()=>KeySuiteEngine.load());
  assert.equal(await price.inputValue(),'1,250.00');
  assert.equal(await page.evaluate(()=>KeySuiteEngine.findPrice('BAC 40',{customer:priceCustomer})?.calc.baseMyr),6250);
  await page.evaluate(()=>KeySuiteApp.showPage('enginePriceList'));
  const tankS=page.getByLabel('Tank S',{exact:true});
  assert.equal(await page.locator('#engineTankUnlock').count(),0);
  assert.equal(await tankS.evaluate(node=>node.readOnly),false);
  for(const [size,amount] of Object.entries({S:'350.00',M:'400.00',L:'525.00',XL:'0.00',XXL:'1,250.00'}))
    await page.getByLabel('Tank '+size,{exact:true}).fill(amount);
  for(const [size,rarity] of Object.entries({S:'rare',M:'common',L:'many',XL:'fixed',XXL:''}))
    await page.getByLabel('Tank '+size+' Rarity',{exact:true}).selectOption(rarity);
  await page.locator('#engineTankSave').click();
  await page.getByText('Tank costing saved.',{exact:true}).waitFor();
  const layout=await page.evaluate(()=>{
    return ['engineTankPriceRows','engineBatteryPriceRows'].map(id=>{
      const input=document.getElementById(id).querySelector('input'),box=input.parentElement.getBoundingClientRect();
      return [box.left,box.width,getComputedStyle(input).textAlign];
    });
  });
  assert.deepEqual(layout[0],layout[1]);
  assert.equal(layout[0][1],144);
  assert.equal(layout[0][2],'right');
  assert(await page.getByLabel('Tank S',{exact:true}).evaluate(input=>{
    const style=getComputedStyle(input),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    ctx.font=style.font;
    return input.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)>ctx.measureText('1,000,000.00').width;
  }));
  assert.equal(await page.locator('#engineTankSave').textContent(),'Save');
  assert.equal(await page.locator('#engineBatterySave').textContent(),'Save');
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getBatteryPrice('BWC 3N25G',12)),null);
  assert.equal(await page.locator('#engineBatteryUnlock').count(),0);
  assert.equal(await page.getByLabel('12V Battery & Cable',{exact:true}).evaluate(e=>e.readOnly),false);
  assert.deepEqual(await page.locator('#enginePriceList .engine-accessory-cost-table').first().evaluate(table=>{
    const style=selector=>getComputedStyle(table.querySelector(selector)).textAlign;
    return [style('th:nth-child(2)'),style('th:nth-child(3)'),style('select'),style('input[data-engine-price]')];
  }),['center','center','center','right']);
  await page.getByLabel('12V Battery & Cable',{exact:true}).fill('0');
  await page.getByLabel('24V Battery & Cable',{exact:true}).fill('275');
  await page.getByLabel('12V Battery & Cable Rarity',{exact:true}).selectOption('fixed');
  await page.getByLabel('24V Battery & Cable Rarity',{exact:true}).selectOption('common');
  await page.locator('#engineBatterySave').click();
  await page.getByText('Battery & Cable costing saved.',{exact:true}).waitFor();
  if(correctiveOutput){
    const panels=page.locator('#enginePriceList .engine-accessory-cost-table');
    await panels.first().screenshot({path:path.join(correctiveOutput,'Tank-Costing-after.png')});
    await panels.last().screenshot({path:path.join(correctiveOutput,'Battery-Costing.png')});
  }
  await page.evaluate(()=>KeySuiteEngine.load());
  for(const [name,rarity] of Object.entries({'Tank S':'rare','Tank M':'common','Tank L':'many','Tank XL':'fixed','Tank XXL':'',
    '12V Battery & Cable':'fixed','24V Battery & Cable':'common'}))
    assert.equal(await page.getByLabel(name+' Rarity',{exact:true}).inputValue(),rarity);
  assert.deepEqual(await page.evaluate(()=>{
    const id='BWC 3N25G',options={customer:priceCustomer};
    const base=KeySuiteEngine.findPrice(id,options),add=KeySuiteEngine.findPrice(id,{...options,batteryVoltage:24});
    const item=KeySuiteEngine.makeItem(id,{...options,batteryVoltage:24});
    return [KeySuiteEngine.getBatteryPrice(id,12),KeySuiteEngine.getBatteryPrice('BAC 40',12),
      add.calc.adjustedBase-base.calc.adjustedBase,item.pricingSource.battery_cost_myr,
      item.description.split('\n').at(-1)];
  }),[0,0,275,275,'c/w\t24V Battery & Cable']);
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getTankPrice('BWC 3N25G')),350);
  await page.evaluate(()=>{
    const category=KEYSUITE_SECURE_DATA.categories[0];
    Object.assign(category.productRules.ENGINE,{normal:.1,rare:.2});
    Object.assign(category.productRules.BASEPLATE,{normal:.1,rare:.2});
    for(const row of enginePriceFixture.ks_baseplate_tank_prices)row.rarity='rare';
    for(const row of enginePriceFixture.ks_engine_battery_prices)row.rarity='rare';
  });
  await page.evaluate(()=>KeySuiteEngine.load());
  const fixed=await page.evaluate(async()=>{
    const category=KEYSUITE_SECURE_DATA.categories[0];
    category.productRules.ENGINE.useFuelCharge=true;
    category.productRules.BASEPLATE.useFuelCharge=true;
    for(const row of enginePriceFixture.ks_engine_battery_prices){row.rarity='fixed';row.price=row.voltage===12?1500:2500;}
    for(const row of enginePriceFixture.ks_baseplate_tank_prices){row.rarity='fixed';if(row.tank_size==='S')row.price=500;if(row.tank_size==='M')row.price=800;}
    await KeySuiteEngine.load();
    const options={customer:priceCustomer,category};
    const id='BWC 3N25G';
    const drive=v=>KeySuiteEngine.makeItem(id,{...options,batteryVoltage:v});
    const motor=v=>KeySuiteEngine.findPrice(id,{...options,batteryVoltage:v}).calc;
    const config={family:'ES',engineProductId:id,L3:1706,W1:730,cChannel:'2½" x 5"'};
    const baseplate=size=>KeySuitePricing.findBaseplatePrice({...config,tankSizeOverride:size},options);
    const modes=['assembly','quotation'].map(pricingMode=>[0,12,24].map(v=>KeySuiteEngine.findPrice(id,{...options,pricingMode,batteryVoltage:v}).calc.finalPrice));
    const quoteTotals=[0,12,24].map(v=>KeySuitePricing.priceAssemblyForQuotation([drive(v)],options).total);
    const bom=[0,12,24].map(v=>KeySuitePricing.priceAssemblyRowsForDisplay([drive(v)],options).fuelComparison);
    return {modes,quoteTotals,shared:bom.map(v=>v.shared.final),nonShared:bom.map(v=>v.nonShared.final),
      fuel:bom.map(v=>v.shared.fuel),sourceDelta:motor(12).adjustedBase-motor(0).adjustedBase,
      tankDelta:baseplate('M').calc.finalPrice-baseplate('S').calc.finalPrice};
  });
  for(const prices of [...fixed.modes,fixed.quoteTotals,fixed.shared,fixed.nonShared]){
    assert.deepEqual([prices[1]-prices[0],prices[2]-prices[0],prices[2]-prices[1]],[1500,2500,1000],JSON.stringify(fixed));
  }
  assert.equal(new Set(fixed.fuel).size,1);
  assert.equal(fixed.sourceDelta,0);
  assert.equal(fixed.tankDelta,300);
  await page.evaluate(async()=>{
    const id='BWC 3N25G',options={customer:priceCustomer};
    const engine=KeySuiteEngine.makeItem(id,{...options,batteryVoltage:12});
    const base=KeySuitePricing.findBaseplatePrice({
      family:'ES',engineProductId:id,L3:1706,W1:730,cChannel:'2½" x 5"',tankSizeOverride:'M'
    },options);
    await KeySuiteCostingAudit.open([engine,{model:'ES Baseplate',qty:1,unitPrice:base.calc.finalPrice,
      pricingSource:KeySuitePricing.sourceSnapshot(base)}]);
  });
  const audit=page.locator('#costingAuditDialog');
  for(const [label,amount] of [['Fixed Battery & Cable','+1,500.00'],['Fixed Tank Size M','+800.00']]){
    const row=audit.locator('tr').filter({hasText:label});
    assert.equal(await row.count(),1);
    assert((await row.textContent()).includes(amount));
  }
  await audit.getByRole('button',{name:'Close',exact:true}).click();
  console.log('PASS Fixed accessories preserve exact selling-price deltas in Individual, Assembly, quotation and fuel comparisons.');
  await page.evaluate(async()=>{
    const category=KEYSUITE_SECURE_DATA.categories[0];
    category.productRules.ENGINE.useFuelCharge=false;category.productRules.BASEPLATE.useFuelCharge=false;
    for(const row of enginePriceFixture.ks_engine_battery_prices){row.rarity='rare';row.price=row.voltage===12?0:275;}
    for(const row of enginePriceFixture.ks_baseplate_tank_prices){row.rarity='rare';if(row.tank_size==='S')row.price=350;if(row.tank_size==='M')row.price=400;}
    await KeySuiteEngine.load();
  });
  const rarity=await page.evaluate(()=>{
    const tank=KeySuiteEngine.getTankPrice('BWC 3N25G','S');
    const none=KeySuiteEngine.findPrice('BWC 3N25G').calc;
    const addon=KeySuiteEngine.findPrice('BWC 3N25G',{batteryVoltage:24}).calc;
    return [tank,addon.afterRare-none.afterRare];
  });
  assert(Math.abs(rarity[0]-350/.9/.8)<1e-8);
  assert(Math.abs(rarity[1]-275/.8/.9/.8)<1e-8);
  await page.evaluate(async()=>{
    const category=KEYSUITE_SECURE_DATA.categories[0];
    for(const key of ['ENGINE','BASEPLATE'])Object.assign(category.productRules[key],{normal:0,rare:0});
    for(const table of ['ks_baseplate_tank_prices','ks_engine_battery_prices'])for(const row of enginePriceFixture[table])row.rarity=null;
    await KeySuiteEngine.load();
  });
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getTankPrice('BAC 40')),0);
  assert.equal(await page.evaluate(()=>KeySuiteEngine.getTankPrice('BWC 6I300W')),0);
  await page.evaluate(()=>KeySuiteApp.showPage('baseplatePriceList'));
  const hold=async id=>{
    await page.locator('#'+id).scrollIntoViewIfNeeded();
    const rect=await page.locator('#'+id).boundingBox();
    await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
    await page.mouse.down();
    await page.waitForTimeout(3100);
    await page.mouse.up();
  };
  const sharedResult=await page.evaluate(()=>{
    const config=KeySuiteBaseplate.defaults(),master=structuredClone(config.cChannels),size='2½" x 5"';
    const setups=['ES','ISO','HSC'].flatMap((family,index)=>[false,true].map(engine=>({
      L3:2000,W1:800,cChannel:size,family,engineProductId:engine?'engine-bwc-4n60e':null,
      settings:{...config,family,general:{...config.general,paintPrice:150+10*index},
        engineGeneral:{...config.general,paintPrice:200+10*index}}
    })));
    const read=sharedCChannelCosting=>{
      KeySuiteBaseplate.init({...KEYSUITE_SECURE_DATA,sharedCChannelCosting},KEYSUITE_ACCESS);
      return setups.map(setup=>KeySuiteBaseplate.calculateCost(setup));
    };
    const prior=read(master);
    master[size].pricePerStock=0;
    master[size].labour+=10;
    master[size].misc+=5;
    const zero=read(master);
    master[size].pricePerStock=null;
    const blank=read(master);
    return prior.every((row,i)=>row.available&&row.paint===15+(i%2)*5+Math.floor(i/2)&&
      zero[i].available&&zero[i].material===0&&zero[i].labour===row.labour+10&&zero[i].misc===row.misc+5&&!blank[i].available);
  });
  assert(sharedResult);
  const references=await page.evaluate(()=>{
    KeySuiteBaseplate.init(KEYSUITE_SECURE_DATA,KEYSUITE_ACCESS);
    const base={family:'ES',L3:1706,W1:730,cChannel:'2½" x 5"'};
    return [base,KeySuiteBaseplate.calculateCost(base).total];
  });
  assert.equal(await page.locator('#bp_engine_paintPrice').evaluate(input=>input.readOnly),true);
  await hold('baseplateUnlockEngineGeneral');
  await page.locator('#bp_engine_paintPrice').fill('200');
  await page.evaluate(()=>Object.assign(baseplateSaveControl,{delay:300,fail:true}));
  await page.locator('#saveEngineBaseplatePricing').click();
  assert.equal(await page.locator('#saveEngineBaseplatePricing').textContent(),'Saving…');
  await page.evaluate(()=>document.getElementById('saveEngineBaseplatePricing').click());
  await page.getByText(/Fixture write rejected/).waitFor();
  assert.equal(await page.locator('#bp_engine_paintPrice').inputValue(),'200');
  assert.equal(await page.evaluate(()=>baseplateSaveControl.count),1);
  await page.evaluate(()=>Object.assign(baseplateSaveControl,{delay:0,fail:false}));
  await page.locator('#saveEngineBaseplatePricing').click();
  await page.waitForFunction(()=>baseplateFixture.ES?.general.paintPrice===200);
  assert.deepEqual(await page.evaluate(([base,before])=>{
    KeySuiteBaseplate.init({baseplateCosting:baseplateFixture.ES},KEYSUITE_ACCESS);
    return [KeySuiteBaseplate.calculateCost(base).total-before,
      KeySuiteBaseplate.calculateCost({...base,engineProductId:'engine-bwc-4n60e'}).total-before];
  },references),[5,5]);
  await hold('baseplateUnlockEngineGeneral');
  await page.locator('#bp_engine_paintPrice').fill('150');
  await page.locator('#saveEngineBaseplatePricing').click();
  await page.waitForFunction(()=>baseplateFixture.ES?.general.paintPrice===150);
  await page.evaluate(()=>{KeySuiteApp.showPage('productBaseplate');KeySuiteBaseplate.pageShown('productBaseplate');});
  await page.locator('#productBaseplateEsButton').click();
  await assertEngineAlignment(page,'ES');
  await page.locator('#productBaseplateEsSeries').selectOption('65');
  await page.locator('#productBaseplateEsModel').selectOption('65-26');
  assert.equal(await page.locator('#productBaseplateEngine').isChecked(),false);
  await page.locator('#productBaseplateEngine').check();
  await page.locator('#productBaseplateEngineRpm').selectOption('3000');
  await page.locator('#productBaseplateEngineHp').selectOption('60');
  assert.equal(await page.locator('#productBaseplateEngineModel').inputValue(),'engine-bwc-4n60e');
  assert.equal(await page.locator('#productBaseplateCalcL3').inputValue(),'1706');
  await page.locator('#productBaseplateCalcLengthQty').fill('3');
  await page.locator('#productBaseplateEngineTank').selectOption('XL');
  assert.equal(await page.evaluate(()=>KeySuiteBaseplate.getProductConfiguration().tankSizeOverride),'XL');
  await page.locator('#productBaseplateEngine').uncheck();
  assert(await page.locator('#productBaseplateCalcLengthQty').evaluate(input=>input.readOnly));
  await page.locator('#productBaseplateEngine').check();
  assert.equal(await page.locator('#productBaseplateCalcLengthQty').inputValue(),'3');
  assert.equal(await page.locator('#productBaseplateEngineTank').inputValue(),'XL');
  await page.evaluate(()=>{
    const real=KeySuiteAssembly.addItem;
    KeySuiteAssembly.addItem=item=>{window.manualBaseplateFixture=item;return true;};
    try{document.getElementById('productBaseplateAssembly').click();}
    finally{KeySuiteAssembly.addItem=real;}
  });
  assert.equal(await page.evaluate(()=>manualBaseplateFixture.pricingSource.configuration.l3Members),3);
  assert.equal(await page.evaluate(()=>manualBaseplateFixture.pricingSource.configuration.tankSizeOverride),'XL');
  assert.doesNotMatch(await page.evaluate(()=>manualBaseplateFixture.description),/Tank|XL/);
  await page.locator('#productBaseplateEngineType').selectOption('Air Cooled');
  assert(!await page.locator('#productBaseplateEngineTank').isVisible());
  await page.evaluate(()=>{
    const es=KeySuiteBaseplate.getSettings('ES');
    const iso={...structuredClone(es),family:'ISO',general:{...es.general,paintPrice:190},
      engineGeneral:{...es.engineGeneral,paintPrice:180}};
    KeySuiteBaseplate.init({baseplateCosting:es,isoBaseplateCosting:iso},KEYSUITE_ACCESS);
  });
  await page.locator('#productBaseplateBack').click();
  await page.locator('#productBaseplateIsoButton').click();
  await assertEngineAlignment(page,'ISO');
  const model=await page.evaluate(()=>KEYSUITE_ISO_PRODUCTS.find(row=>KeySuiteMotorBaseplateV40205.lookupIsoPump(row.model).available).model);
  await page.locator('#productBaseplateEsSeries').selectOption(model.split('-')[1]);
  await page.locator('#productBaseplateEsModel').selectOption(model);
  await page.locator('#productBaseplateEngine').check();
  await page.locator('#productBaseplateEngineRpm').selectOption('3000');
  await page.locator('#productBaseplateEngineHp').selectOption('60');
  const isoConfig=await page.evaluate(()=>KeySuiteBaseplate.getProductConfiguration());
  assert.equal(isoConfig.engineProductId,'engine-bwc-4n60e');
  assert.equal(isoConfig.family,'ISO');
  assert(isoConfig.L3>0&&isoConfig.W1>0);
  assert.notEqual(await page.locator('#productBaseplateCalcTotal').textContent(),'—');
  assert.deepEqual(await page.evaluate(()=>[KeySuiteBaseplate.getSettings('ISO').engineGeneral.paintPrice,
    KeySuiteBaseplate.getSettings('ES').engineGeneral.paintPrice]),[180,150]);
  await page.evaluate(()=>{
    KeySuiteApp.showPage('baseplatePriceList');
    KeySuiteBaseplate.setPriceFamily('ISO');
  });
  const conflicts=[];
  const captureConflict=dialog=>{if(dialog.type()==='confirm')conflicts.push(dialog.message());};
  page.on('dialog',captureConflict);
  await hold('baseplateUnlockEngineGeneral');
  await page.locator('#bp_engine_paintPrice').fill('220');
  await page.locator('#bp_engine_defaultDrillingQty').fill('7');
  await page.locator('#saveEngineBaseplatePricing').click();
  await page.waitForFunction(()=>baseplateFixture.ISO?.general.paintPrice===220);
  assert(conflicts.some(message=>message.includes('Motor 190, Engine 180, proposed 220')));
  page.off('dialog',captureConflict);
  await hold('baseplateUnlockGeneral');
  await page.locator('#bp_defaultDrillingQty').fill('3');
  await page.locator('#saveBaseplatePricing').click();
  await page.waitForFunction(()=>baseplateFixture.ISO?.general.defaultDrillingQty===3);
  assert.deepEqual(await page.evaluate(()=>{
    const book=baseplateFixture.ISO;
    KeySuiteBaseplate.init({baseplateCosting:baseplateFixture.ES,isoBaseplateCosting:book},KEYSUITE_ACCESS);
    const base={family:'ISO',L3:1706,W1:730,cChannel:'2½" x 5"'};
    const motor=KeySuiteBaseplate.calculateCost(base);
    const engine=KeySuiteBaseplate.calculateCost({...base,engineProductId:'engine-bwc-4n60e'});
    return [motor.paint,engine.paint,motor.drilling,engine.drilling,
      Object.hasOwn(book.engineGeneral,'paintPrice'),KeySuiteBaseplate.getSettings('ES').general.paintPrice];
  }),[22,22,15,35,false,150]);
  console.log('PASS ES and ISO Baseplate shared unit prices, independent drilling quantities, conflict disclosure, local reload, geometry, and Water/Air controls.');
  await page.evaluate(()=>KeySuiteApp.showPage('enginePriceList'));
  for(const [size,amount] of Object.entries({S:'350.00',M:'400.00',L:'525.00',XL:'0.00',XXL:'1,250.00'}))
    assert.equal(await page.getByLabel('Tank '+size,{exact:true}).inputValue(),amount);
  if(output){
    await page.evaluate(()=>KeySuiteApp.showPage('enginePriceList'));
    await page.locator('#engineTankPriceRows').locator('xpath=../../../..').screenshot({path:path.join(output,'Shared-tank-prices.png')});
  }
  await page.evaluate(async()=>{
    if(!KeySuiteEngineCatalogue.recommend(2,()=>25)?.model.includes('3N25'))throw Error('25 HP water priority');
    for(const pole of [3,5,6])if(KeySuiteEngineCatalogue.compatible(pole).length)throw Error('Unsupported pole accepted');
    const row=KeySuiteEngineCatalogue.find('BWC 3N30G');
    const geom=KeySuiteEngineCatalogue.baseplate(row,{A:80,F:280,M1:240,N1:240,h1:132,h2:160,shaft:32,kg:40});
    if(geom.frame!==100||geom.lengthMm!==1316||geom.L3!==1356||geom.W1!==700||
      geom.shaftHeightDifferenceMm!==0||geom.weightKg!==null)throw Error(JSON.stringify(geom));
    const base={family:'ES',...geom}, priceOpts={customer:priceCustomer,category:KEYSUITE_SECURE_DATA.categories[0]};
    const regular=KeySuitePricing.findBaseplatePrice(base,priceOpts);
    const withTank=KeySuitePricing.findBaseplatePrice({...base,engineProductId:row.id},priceOpts);
    if(!(regular&&withTank)||withTank.calc.baseMyr-regular.calc.baseMyr!==350)throw Error('Tank charge was not added exactly once.');
    const air=KeySuitePricing.findBaseplatePrice({...base,engineProductId:'engine-bac-40'},priceOpts);
    if(air.calc.baseMyr!==regular.calc.baseMyr||air.sourceExtra.incomplete_baseplate_cost)throw Error('Built-in tank was charged.');
    window.confirm=()=>true;
    const engine=KeySuiteEngine.makeItem('BWC 3N25G',{customer:priceCustomer});
    if(!await KeySuiteAssembly.addItem(engine,{type:'pumpset',section:'motor'}))throw Error('Add Engine failed');
    const copy=()=>KeySuiteAssembly.getCurrentDraft().items.filter(row=>row.section==='motor');
    if(copy().length!==1||copy()[0].engineData?.id!==engine.engineData.id)throw Error('Engine did not occupy the Motor position');
    const motor={model:'3BM7.5-2',description:'c/w\t7.5HP 2Pole IE3 Motor',motorData:{hp:7.5,pole:2,efficiencyClass:'IE3'},
      section:'motor',qty:1,unitPrice:100,pricingSource:{product_family:'MOTOR'}};
    window.confirm=()=>false;
    if(await KeySuiteAssembly.addItem(motor,{type:'pumpset',section:'motor'})||!copy()[0].engineData)throw Error('Cancel did not preserve Engine');
    window.confirm=()=>true;
    await KeySuiteAssembly.addItem(motor,{type:'pumpset',section:'motor'});
    if(copy().length!==1||!copy()[0].motorData||copy()[0].engineData)throw Error('Motor did not replace Engine');
    await KeySuiteAssembly.addItem(engine,{type:'pumpset',section:'motor'});
    if(copy().length!==1||copy()[0].motorData||!copy()[0].engineData)throw Error('Engine did not replace Motor');
    await KeySuiteAssembly.addItem(KeySuiteEngine.makeItem('BAC 40',{customer:priceCustomer}),{type:'pumpset',section:'motor'});
    if(copy().length!==1||copy()[0].engineData.model!=='BAC 40')throw Error('Engine did not replace prior Engine');
  });
  await page.waitForFunction(()=>assemblyFixture.some(draft=>draft.items.some(item=>item.engineData?.model==='BAC 40')));
  const cases=await page.evaluate(async()=>{
    const driver=KeySuiteEngine.makeItem('BWC 4N60E',{customer:priceCustomer});
    const pump=model=>{
      const found=KeySuitePricing.findEsPrice(model,null,{pricingMode:'assembly'});
      return {section:'pump',model,qty:1,unitPrice:found.calc.finalPrice,productFamily:'ES',
        pumpData:{product:'ES',model,pole:2},pricingSource:KeySuitePricing.sourceSnapshot(found)};
    };
    window.engineTestPump=pump;
    const results=['ES 65-26','ES 80-26'].map(model=>{
      const d=KeySuiteAssembly.previewEngineSet(pump(model),driver);
      const coupling=d.items.find(row=>row.section==='coupling');
      const base=d.items.find(row=>row.section==='baseplate');
      return {model,shaft:KeySuiteCoupling.contextFromItems(d.items).pumpShaft,driveShaft:driver.engineData.shaftMm,
        coupling:coupling.model,couplingPrice:coupling.unitPrice,description:coupling.description,
        reasons:coupling.couplingData.validationReasons,base:base.baseplateData,
        audit:KeySuiteAssembly.auditBomPricing(d)};
    });
    const m=enginePriceFixture.ks_baseplate_tank_prices.find(row=>row.tank_size==='M');
    m.price=null;
    await KeySuiteEngine.load();
    const pending=KeySuiteAssembly.previewEngineSet(pump('ES 80-26'),driver);
    const item=pending.items.find(row=>row.section==='baseplate');
    if(!(item.unitPrice>0&&item.baseplateData.fabricationCost>0&&item.baseplateData.pricingIssue.includes('Tank M')))
      throw Error(JSON.stringify(item));
    if(!KeySuiteAssembly.auditBomPricing(pending).incompleteReason)throw Error('Missing tank price was presented as complete');
    m.price=400;
    await KeySuiteEngine.load();
    await KeySuiteAssembly.addItem(pump('ES 80-26'),{type:'pumpset',section:'pump',replacePumpset:true,components:[driver]});
    return results;
  });
  console.log('Reported pump and Engine case results',JSON.stringify(cases.map(({audit,...row})=>({...row,total:audit.total,incomplete:audit.incompleteReason}))));
  for(const row of cases){
    assert.deepEqual([row.shaft,row.driveShaft,row.base.frame,row.base.W1,row.base.shaftHeightDifferenceMm,row.base.tankPrice],[32,55,125,730,0,400]);
    assert(row.couplingPrice>0,JSON.stringify(row.reasons));
    assert(!row.audit.incompleteReason,row.audit.incompleteReason);
  }
  const accessory=page.locator('.assembly-engine-battery');
  assert.equal(await page.locator('.assembly-section-motor h2').textContent(),'Engine');
  assert.deepEqual(await page.locator('.assembly-engine-options label').allTextContents(),
    ['Engine Type','Engine RPM','Engine HP','Engine Model','Battery & Cable']);
  const batteryBounds=await accessory.evaluate(select=>{
    const panel=select.closest('.assembly-item').getBoundingClientRect(),box=select.getBoundingClientRect();
    return {panel:panel.toJSON(),box:box.toJSON()};
  });
  assert(batteryBounds.box.bottom<batteryBounds.panel.bottom&&batteryBounds.box.left>=batteryBounds.panel.left&&batteryBounds.box.right<=batteryBounds.panel.right,JSON.stringify(batteryBounds));
  if(correctiveOutput)await page.locator('.assembly-section-motor').screenshot({path:path.join(correctiveOutput,'Engine-BOM-after.png')});
  const componentSnapshot=()=>page.evaluate(()=>KeySuiteAssembly.getCurrentDraft().items.filter(item=>item.section!=='motor').map(item=>
    [item.id,item.model,item.baseplateData?.tankSizeOverride,item.unitPrice]));
  const priorComponents=await componentSnapshot();
  const originalDriver=await page.evaluate(()=>{
    window.replaceAlerts=[];
    window.confirm=message=>{replaceAlerts.push(message);return true;};
    const item=KeySuiteAssembly.getCurrentDraft().items.find(row=>row.engineData);
    return {id:item.id,model:item.model,qty:item.qty};
  });
  for(const [voltage,cost] of [[12,0],[24,275],[12,0],[0,0],[24,275],[0,0],[0,0]]){
    await accessory.selectOption(String(voltage));
    assert.deepEqual(await page.evaluate(()=>{
      const item=KeySuiteAssembly.getCurrentDraft().items.find(row=>row.engineData);
      return {id:item.id,model:item.model,qty:item.qty,voltage:item.engineData.batteryVoltage,cost:item.pricingSource.battery_cost_myr,alerts:replaceAlerts};
    }),{...originalDriver,voltage:voltage||null,cost,alerts:[]});
    assert.deepEqual(await componentSnapshot(),priorComponents);
  }
  await page.locator('.assembly-engine-hp').selectOption('55');
  await page.waitForFunction(()=>KeySuiteAssembly.getCurrentDraft().items.some(item=>item.engineData?.hp===55));
  assert.match(await page.evaluate(()=>replaceAlerts[0]),/Replace BWC 4N60E with BWC 4N55E/);
  await page.locator('.assembly-engine-hp').selectOption('60');
  await page.waitForFunction(()=>KeySuiteAssembly.getCurrentDraft().items.some(item=>item.engineData?.hp===60));
  const stages=await page.evaluate(()=>{
    const old=window.KeySuiteV391;
    let rate=0;
    window.KeySuiteV391={defaultPricingBrand:()=> 'fixture-brand',customerBrandMargin:()=>rate};
    try {
      const input={customer:priceCustomer,associated_pump_brand_id:'fixture-brand',pricingMode:'assembly'};
      const atZero=KeySuiteEngine.findPrice('BWC 4N60E',input).calc;
      rate=.1;
      const atTen=KeySuiteEngine.findPrice('BWC 4N60E',input).calc;
      return [atZero.brandMargin,atZero.afterBrand,atTen.brandMargin,atTen.afterBrand];
    }finally{window.KeySuiteV391=old;}
  });
  assert.deepEqual(stages,[0,7470,.1,8300]);
  await page.evaluate(async()=>{
    const tank=enginePriceFixture.ks_baseplate_tank_prices.find(row=>row.tank_size==='M');
    tank.price=null;
    await KeySuiteEngine.load();
    KeySuiteAssembly.refreshAutomaticPanel();
  });
  assert((await page.locator('#assemblyTotal').innerText()).includes('Incomplete'));
  assert.equal(await page.locator('#assemblyQuoteUnitPrice').inputValue(),'');
  if(output)await page.locator('.assembly-section-baseplate').screenshot({path:path.join(output,'Fabrication-with-unpriced-tank.png')});
  assert.equal(await page.evaluate(async()=>{
    await KeySuiteAssembly.toSystem();
    return KeySuiteAssembly.getCurrentDraft().assembly_type;
  }),'pumpset');
  await page.evaluate(async()=>{
    enginePriceFixture.ks_baseplate_tank_prices.find(row=>row.tank_size==='M').price=400;
    await KeySuiteEngine.load();
    KeySuiteAssembly.refreshAutomaticPanel();
  });
  const routes=await page.evaluate(async()=>{
    const pump=engineTestPump('ES 80-26'),driver=KeySuiteEngine.makeItem('BWC 4N60E',{customer:priceCustomer});
    const manual=KeySuiteManualPrice.quote,originAlert=window.alert;
    const oldScope=window.KeySuiteV40001CustomerBrandSettings,oldBrand=window.KeySuiteV40001;
    window.KeySuiteV40001={state:{brands:[{id:'BGR',brand_name:'B.G.Reich'}]}};
    const keys=new Set(['BGR:ENGINE','BGR:ES','KEYLARGO:BASEPLATE','KEYLARGO:COUPLING']);
    pump.brandId='BGR';
    const accessRequests=[];
    window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async(brand,group,id)=>{
      accessRequests.push(brand+':'+group);
      return id===priceCustomer.id&&keys.has(brand+':'+group);
    }};
    const captured=[];
    KeySuiteManualPrice.quote=async(item,reason,options)=>{
      if(!await KeySuiteManualPrice.check(item,options.customerId))return null;
      captured.push({item,reason});
      return item;
    };
    try {
      const preview=KeySuiteAssembly.previewEngineSet(pump,driver);
      const price=KeySuiteAssembly.auditBomPricing(preview).total;
      const direct=await KeySuiteAssembly.quotePumpsetSelection([pump,driver]);
      if(!direct||captured.at(-1)?.reason||captured.at(-1)?.item.unitPrice!==price)
        throw Error('Direct Quote and Cost differ: '+JSON.stringify({price,quote:captured.at(-1)?.item.unitPrice,reason:captured.at(-1)?.reason}));
      const directKeys=accessRequests.splice(0);
      await KeySuiteAssembly.addItem(pump,{type:'pumpset',section:'pump',replacePumpset:true,components:[driver]});
      await KeySuiteAssembly.toQuotation();
      if(captured.length!==2||captured.at(-1)?.item.unitPrice!==price||
        JSON.stringify(accessRequests.splice(0).sort())!==JSON.stringify(directKeys.sort()))
        throw Error('Product Assembly quote did not check the same keys and price as Direct Quote');
      keys.delete('BGR:ENGINE');
      window.alert=()=>{};
      if(await KeySuiteAssembly.quotePumpsetSelection([pump,driver])||captured.length!==2)
        throw Error('Unauthorized Engine was accepted');
      await KeySuiteAssembly.toQuotation();
      if(captured.length!==2)throw Error('Unauthorized Assembly Engine was accepted');
      keys.add('BGR:ENGINE');
      const current=KeySuiteAssembly.getCurrentDraft();
      if(KeySuiteAssembly.auditBomPricing(current).total!==price)throw Error('Pumpset and Cost differ');
      await KeySuiteAssembly.toSystem();
      const system=KeySuiteAssembly.getCurrentDraft();
      const transferred=system.items.find(row=>row.section==='pumpset');
      if(transferred?.unitPrice!==price)throw Error('System carry differs: '+JSON.stringify(transferred));
      await KeySuiteAssembly.toQuotation();
      if(captured.at(-1)?.reason||!captured.at(-1)?.item.description.includes('Flexible Coupling')||
        captured.at(-1)?.item.unitPrice!==price*transferred.qty)
        throw Error('System Quote handoff failed');
      if(/Tank M|Tank Size/.test(captured.at(-1).item.description))throw Error('Internal tank selection leaked to quote');
      await KeySuiteAssembly.open('pumpset');
      return {price,systemPumpsetUnitPrice:transferred.unitPrice,systemQuoteUnitPrice:captured.at(-1).item.unitPrice};
    }finally{KeySuiteManualPrice.quote=manual;window.alert=originAlert;
      window.KeySuiteV40001CustomerBrandSettings=oldScope;window.KeySuiteV40001=oldBrand;}
  });
  console.log('ES pricing routes',JSON.stringify(routes));
  const selectTank=page.locator('#assemblyBuilder').getByLabel('Tank Size',{exact:true});
  assert.equal(await selectTank.inputValue(),'M');
  await selectTank.selectOption('L');
  const getBase=()=>KeySuiteAssembly.getCurrentDraft().items.find(row=>row.section==='baseplate').baseplateData;
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),525);
  await page.waitForFunction(()=>assemblyFixture[0]?.items.some(row=>row.pricingSource?.configuration?.tankSizeOverride==='L'));
  await page.evaluate(()=>KeySuiteAssembly.open('pumpset'));
  assert.equal(await selectTank.inputValue(),'L');
  if(output)await page.locator('.assembly-section-baseplate').screenshot({path:path.join(output,'Engine-BOM-tank-override.png')});
  await selectTank.selectOption('XL');
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),0);
  await page.evaluate(async()=>{
    const pump=engineTestPump('ES 65-26'),driver=KeySuiteEngine.makeItem('BWC 4N60E',{customer:priceCustomer});
    await KeySuiteAssembly.addItem(pump,{type:'pumpset',section:'pump',replacePumpset:true,components:[driver]});
    await KeySuiteAssembly.addItem(manualBaseplateFixture,{type:'pumpset',section:'baseplate'});
    const bases=KeySuiteAssembly.getCurrentDraft().items.filter(item=>item.section==='baseplate');
    if(bases.length!==1||bases[0].baseplateData.l3Members!==3||
      bases[0].baseplateData.tankPrice!==0||bases[0].baseplateData.fabricationCost!==
      KeySuiteBaseplate.calculateCost(manualBaseplateFixture.pricingSource.configuration).total)
      throw Error('Manual standalone overrides were not carried into a single Engine Baseplate BOM row');
  });
  await selectTank.selectOption('S');
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),350);
  await selectTank.selectOption('XXL');
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),1250);
  await selectTank.selectOption('M');
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),400);
  await selectTank.selectOption('L');
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),525);
  await page.locator('.assembly-engine-hp').selectOption('25');
  assert.equal(await page.locator('.assembly-engine-model').inputValue(),'engine-bwc-3n25g');
  assert.equal(await selectTank.inputValue(),'S');
  await page.locator('.assembly-engine-battery').selectOption('24');
  await page.waitForFunction(()=>KeySuiteAssembly.getCurrentDraft().items.some(item=>item.engineData?.batteryVoltage===24));
  const batteryBom=await page.evaluate(()=>KeySuiteAssembly.getCurrentDraft());
  assert.equal(batteryBom.items.filter(item=>item.section==='motor').length,1);
  assert.equal(batteryBom.items.find(item=>item.engineData).pricingSource.battery_cost_myr,275);
  assert.equal(batteryBom.items.find(item=>item.section==='baseplate').baseplateData.tankPrice,350);
  assert.match(batteryBom.description,/24V Battery & Cable/);
  await page.locator('.assembly-engine-type').selectOption('Air Cooled');
  await page.waitForFunction(()=>KeySuiteAssembly.getCurrentDraft().items.some(item=>item.engineData?.cooling==='Air Cooled'));
  assert.equal(await page.locator('.assembly-engine-model').inputValue(),'engine-bvac-250');
  await page.locator('.assembly-engine-hp').selectOption('4.7');
  assert.equal(await page.locator('.assembly-engine-model').inputValue(),'engine-bac-40');
  assert.equal(await page.locator('.assembly-engine-battery').inputValue(),'24');
  assert.equal(await selectTank.count(),0);
  assert.equal(await page.evaluate(getBase).then(base=>base.tankPrice),0);
  await page.evaluate(async()=>{
    const engine=KeySuiteEngine.makeItem('BWC 3N25G',{customer:priceCustomer,standalone:true});
    setQuoteItems([]);
    KeySuiteApp.addExternalQuoteItem(engine);
    KeySuiteApp.addExternalQuoteItem(KeySuiteEngine.makeItem('BAC 40',{customer:priceCustomer,standalone:true}));
    setQuoteItems(JSON.parse(JSON.stringify(getQuoteItems())));
    const logo=document.createElement('canvas');logo.width=220;logo.height=64;
    const g=logo.getContext('2d');g.font='bold 28px Arial';g.fillText('TESK TEST',10,43);
    localStorage.setItem('ks_v218_quotation_templates_fixture',JSON.stringify([{
      id:'tesk-test',company_id:'fixture',template_name:'TESK Engine fixture',template_scope:'company',
      status:'active',settings:{companyName:'TESK Pump (test fixture)',priceColumns:'amount-only',logoData:logo.toDataURL()}
    }]));
    await KeySuiteTemplates.init(KEYSUITE_ACCESS);
    setQuoteNoValue('QA-2612-0001');
    $('qPrintedCompany').value='Engine test customer';
    buildPrintQuotation();
  });
  const doc=await page.locator('#printQuotationDocument').textContent();
  assert(doc.includes('B.G.Reich 25HP 3000rpm Water Cooled Engine'));
  assert(doc.includes('B.G.Reich 4.7HP 2900rpm Air Cooled Engine'));
  assert.equal(await page.locator('#printQuotationDocument .print-cover').count(),1);
  if(output){
    await page.emulateMedia({media:'print'});
    await page.evaluate(()=>document.body.classList.add('print-complete'));
    await page.pdf({path:path.join(output,'Engine-Quotation-Keylargo.pdf'),preferCSSPageSize:true,printBackground:true});
    await page.evaluate(()=>{KeySuiteTemplates.selectForCustomer('tesk-test',{applyDefaults:true});buildPrintQuotation();});
    assert((await page.locator('#printQuotationDocument').textContent()).includes('TESK Pump (test fixture)'));
    await page.pdf({path:path.join(output,'Engine-Quotation-TESK.pdf'),preferCSSPageSize:true,printBackground:true});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS standalone Engine descriptions, currency comparison, price save/reload, all tank writes, one Motor-position driver with confirm/cancel, draft persistence, and Keylargo/TESK quotation layouts in local fixture.');
  if(process.argv.includes('--v50111')){
    await require('./v50111-corrective.cjs')({page,origin,output});
    assert.deepEqual(errors,[]);
  }
}

(async()=>{
  const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try {
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1536,height:1120}});
    await context.route('**/*',route=>{
      const uri=new URL(route.request().url()), file=path.resolve(root,'.'+uri.pathname);
      if(uri.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      if(/^\/selector-(es|iso)\/index\.html$/.test(uri.pathname)){
        const body=fs.readFileSync(file,'utf8').replace(' window.KeySuiteInstallEngineSelector?.({',`
 Object.assign(window,{$,run,renderAll,chartBundle:typeof chartBundle==='function'?chartBundle:null});
 for(const [name,get] of Object.entries({current:()=>current,currentSelection:()=>currentSelection,buildReport:()=>buildReport}))
   Object.defineProperty(window,name,{get,configurable:true});
 Object.defineProperty(window,'state',{get:()=>state,set:value=>{state=value;},configurable:true});
 window.KeySuiteInstallEngineSelector?.({`);
        return route.fulfill({contentType:'text/html',body});
      }
      return uri.pathname==='/index.html'?route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(scriptOnly,'')}):route.fulfill({path:file});
    });
    if(process.argv.includes('--hsc')){await hscTests(await context.newPage());return;}
    await selectorTests(await context.newPage());
    await quickSelectionTests(await context.newPage());
    await productTests(await context.newPage());
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
