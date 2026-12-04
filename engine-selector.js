/* Shared ES and ISO frame integration. Uses the existing variable-speed solver. */
window.KeySuiteInstallEngineSelector = api => {
  const {$,esc,renderAll,syncTopOptionAlerts,ESCore}=api;
  'use strict';
  const catalogue=window.KeySuiteEngineCatalogue;
  const bare=$('bareShaft');
  const option=document.createElement('label');
  option.className='bare-shaft-option';
  option.innerHTML='<span>Engine</span><span class="bare-check"><input id="engineDriven" type="checkbox">Engine</span>';
  bare.closest('label').after(option);
  const toggle=$('engineDriven');
  const selectionByPump=new Map();
  const baseline=new WeakMap();
  const resultCache=new WeakMap();
  const original={current:api.current,renderSummary:api.renderSummary,renderDetails:api.renderDetails,
    refreshManualSetting:api.refreshManualSetting,pumpsetDataV40205:api.pumpsetDataV40205,
    motorChoice:api.motorChoice,applyOperatingControls:api.applyOperatingControls,
    currentSelection:api.currentSelection,esAlternativeList:api.esAlternativeList,buildReport:api.buildReport,
    sendCurrentSelection:api.sendCurrentSelection,exportPDF:api.exportPDF};
  const enabled=()=>toggle.checked&&!bare.checked;
  const frequency=$('manualFrequency');
  const frequencyField=frequency.closest('label');
  const voltageField=$('voltage').closest('.field');
  const speedField=document.createElement('label');
  speedField.textContent='Engine Speed (RPM)';
  const speed=document.createElement('input');
  speed.type='text';
  speed.readOnly=true;
  speed.setAttribute('aria-label','Engine Speed (RPM)');
  speedField.append(speed);
  speedField.style.display='none';
  frequencyField.after(speedField);

  function match(result) {
    if(!result)return result;
    const raw=baseline.get(result)||result;
    if(!enabled())return raw;
    const manual=selectionByPump.get(raw.pump.id)||'';
    const saved=resultCache.get(raw);
    if(saved?.manual===manual)return saved.result;
    const perRpm=new Map();
    function atSpeed(rpm) {
      if(!perRpm.has(rpm)){
        const equivalentHz=50*rpm/Number(raw.pump.rpm);
        perRpm.set(rpm,ESCore.applyFlexibleSetting(raw,raw.impellerMm,equivalentHz));
      }
      return perRpm.get(rpm);
    }
    const required=rpm=>{
      const setting=atSpeed(rpm);
      if(!setting)return Infinity;
      return Math.max(...setting.dutyPoints.map(duty=>duty.motor.requiredKw))/.746;
    };
    const auto=catalogue.recommend(raw.pump.pole,required);
    const record=manual?catalogue.compatible(raw.pump.pole).find(row=>row.id===manual):auto;
    const calculated=record&&atSpeed(record.rpm);
    const adjusted=calculated?{...calculated,engineDriver:record,
      engineRequiredHp:required(record.rpm),engineAutomatic:!manual}:null;
    if(adjusted)baseline.set(adjusted,raw);
    resultCache.set(raw,{manual,result:adjusted});
    return adjusted;
  }

  api.current=function(){return match(original.current());};
  api.motorChoice=function(r){
    const choice=original.motorChoice(r);
    return r?.engineDriver?{...choice,hp:r.engineDriver.hp,kw:r.engineDriver.hp*.746,
      undersizedBhp:false,efficiencyClass:''}:choice;
  };
  api.applyOperatingControls=function(){
    if(!enabled())return original.applyOperatingControls();
    const raw=baseline.get(original.current())||original.current();
    const diameter=Number($('manualImpeller').value);
    if(!raw||!Number.isFinite(diameter))return;
    const adjusted=ESCore.applyFlexibleSetting(raw,Math.max(ESCore.dmin(raw.pump),
      Math.min(ESCore.dmax(raw.pump),Math.round(diameter))),raw.frequencyHz);
    if(adjusted){api.state.results[api.state.selectedIndex]=adjusted;renderAll();}
  };
  $('manualImpeller').removeEventListener('change',original.applyOperatingControls);
  $('manualImpeller').addEventListener('change',api.applyOperatingControls);
  api.esAlternativeList=function(){
    const alternatives=original.esAlternativeList();
    return enabled()?alternatives.map(match).filter(row=>row?.meetsAllDuties&&!row.torqueExceeded).map(row=>{
      const endpoint=ESCore.bepData(row.pump,row.impellerMm,row.speedRatio)?.end?.headM;
      if(Number.isFinite(endpoint))row._keysuiteAltEndHead=endpoint;
      return row;
    }):alternatives;
  };
  api.pumpsetDataV40205=function(r,sm){
    return enabled()?null:original.pumpsetDataV40205(r,sm);
  };
  api.refreshManualSetting=function(){
    original.refreshManualSetting();
    const engineMode=enabled();
    frequency.disabled=engineMode;
    frequencyField.style.display=engineMode?'none':'';
    voltageField.style.display=engineMode?'none':'';
    speedField.style.display=engineMode?'':'none';
    speed.value=engineMode?api.current()?.engineDriver?.rpm??'':'';
  };
  api.renderSummary=function(){
    original.renderSummary();
    if(!enabled())return;
    const raw=original.current(), r=api.current();
    if(!r){
      $('summary').innerHTML='<div class="alert">'+(raw&&catalogue.compatible(raw.pump.pole).length?
        'No Engine can be recommended for this duty. Select another pump or change the duty.':
        raw?'Engine drive is available only for 2 Pole and 4 Pole pumps.':'Select a pump to choose an Engine.')+'</div>';
      return;
    }
    for(const id of ['manualMotorHp','manualMotorEfficiencyClass','manualCouplingType'])$(id)?.remove();
    const inline=$('summary').querySelector('.motor-inline');
    const input=document.createElement('select');
    input.setAttribute('aria-label','Engine model');
    input.innerHTML='<option value="">Recommended Engine</option>'+catalogue.compatible(r.pump.pole)
      .map(row=>`<option value="${row.id}">${esc(row.model)} · ${row.hp} HP · ${row.rpm} rpm</option>`).join('');
    input.value=selectionByPump.get(r.pump.id)||'';
    input.options[0].textContent=r.engineAutomatic?`Recommended · ${r.engineDriver.hp} HP · ${r.engineDriver.rpm} rpm`:'Recommended Engine';
    input.onchange=()=>{
      if(input.value)selectionByPump.set(r.pump.id,input.value);
      else selectionByPump.delete(r.pump.id);
      renderAll();
    };
    inline?.append(input);
    const summary=$('summary');
    summary.querySelector('.model-pole')?.remove();
    summary.querySelectorAll('.badges .badge').forEach(node=>{
      if(/Hz$/.test(node.textContent))node.textContent=r.engineDriver.rpm+' rpm';
    });
    summary.querySelectorAll('.motor-warning').forEach(node=>{if(/Selected motor/.test(node.textContent))node.remove();});
    if(r.engineDriver.hp+1e-9<r.engineRequiredHp){
      input.classList.add('motor-hp-alert');
      const warn=document.createElement('div');
      warn.className='motor-warning';
      warn.textContent=`Selected Engine ${r.engineDriver.hp} HP is below the required ${r.engineRequiredHp.toFixed(1)} HP.`;
      summary.append(warn);
    }
    summary.querySelectorAll('.kpi').forEach(node=>{if(/Motor size|Impeller \/ Hz/i.test(node.textContent))node.remove();});
    for(const node of summary.querySelectorAll('.summary-extra > .alert')){
      if(/Calculated motor allowance/.test(node.textContent))node.textContent=
        `Required Engine rating ${r.engineRequiredHp.toFixed(1)} HP. ${r.engineDriver.cooling}. Flexible Coupling.`;
    }
  };
  api.renderDetails=function(){
    original.renderDetails();
    if(!enabled()||!api.current())return;
    const r=api.current();
    for(const row of $('details').querySelectorAll('tr')){
      const label=row.cells[0]?.textContent||'';
      if(/motor|frequency|voltage|efficiency class/i.test(label)&&!/^Duty/.test(label))row.remove();
      if(label==='Impeller / Hz')row.cells[0].textContent='Impeller / Speed';
    }
    const speed=document.createElement('p');
    speed.textContent='Engine speed: '+r.engineDriver.rpm+' rpm';
    $('details').prepend(speed);
  };
  api.currentSelection=function(){
    const payload=original.currentSelection();
    if(!enabled()||!payload)return payload;
    const r=api.current(), row=r.engineDriver;
    const clean=value=>{
      if(!value||typeof value!=='object')return;
      for(const key of Object.keys(value))if(/^motor|^assembly_motor|^frequency_hz$|^baseplate_detail$|^pumpset_dimension$/.test(key))delete value[key];
    };
    clean(payload);clean(payload.pumpData);
    payload.driver_type='engine';
    payload.engine_id=row.id;
    payload.engine_undersized=row.hp+1e-9<r.engineRequiredHp;
    payload.engine_meets_duty=r.meetsAllDuties!==false&&!r.torqueExceeded;
    payload.speed_rpm=row.rpm;
    payload.coupling_type='Flexible';
    payload.assembly_components=[{type:'pump',selected:true,qty:1},{type:'engine',model:row.model,selected:true,qty:1}];
    payload.description=String(payload.description||'').replace(/\nComplete pumpset[^\n]*/i,'')+
      '\nc/w\t'+catalogue.description(row);
    return payload;
  };
  window.__KEYSUITE_CURRENT_SELECTION=api.currentSelection;

  api.buildReport=function(r){
    const html=original.buildReport(r);
    if(!r?.engineDriver)return html;
    const page1End=html.indexOf('</section>',html.indexOf('<section class="report"'));
    const script=html.lastIndexOf('<script>window.onload');
    if(page1End<0||script<page1End)throw new Error('Engine report could not isolate its performance curve page.');
    return (html.slice(0,page1End+'</section>'.length)+html.slice(script))
      .replace(/<div class="drive"><div>[^<]*<\/div><div>[^<]*<\/div><\/div>/,
        `<div class="drive"><div>${r.engineDriver.hp} HP</div><div>${r.engineDriver.rpm}rpm</div></div>`)
      .replace('</head>','<style>@media print{.report{page-break-after:auto!important;break-after:auto!important}}</style></head>');
  };
  api.sendCurrentSelection=function(route){
    if(enabled()&&!api.current())return alert('Select a compatible Engine before routing this pump.');
    return original.sendCurrentSelection(route);
  };
  api.exportPDF=function(filename){
    if(enabled()&&!api.current())return alert('Select a compatible Engine before exporting the curve.');
    return original.exportPDF(filename);
  };
  $('keysuiteAddToAssembly').onclick=()=>api.sendCurrentSelection('assembly');
  $('keysuiteAddToQuotation').onclick=()=>api.sendCurrentSelection('quotation');
  $('keysuiteMobileExport').onclick=()=>api.exportPDF();
  toggle.onchange=()=>{
    if(toggle.checked)bare.checked=false;
    syncTopOptionAlerts();
    renderAll();
  };
  bare.addEventListener('change',()=>{if(bare.checked&&toggle.checked){toggle.checked=false;renderAll();}},true);
  window.addEventListener('message',event=>{
    const message=event.data||{};
    const currentModel=original.current()?.pump?.model;
    const requested=String(message.model||'').replace(/^(ES|ISO)\s+/i,'');
    if(message.type==='KEYSUITE_DASHBOARD_RESET'||
      (message.type==='KEYSUITE_PRODUCT_MODEL'&&requested&&requested!==currentModel)){
      toggle.checked=false;
      selectionByPump.clear();
    }
  },true);
};
