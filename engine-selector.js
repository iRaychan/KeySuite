/* Shared ES and ISO driver controls. Hydraulic results belong to the pump. */
window.KeySuiteValidateSelectorDriver=function(payload, notify=window.alert.bind(window)){
  if(!payload){notify('Run a pump selection first.');return false;}
  if(payload.keysuite_bare_shaft===true)return true;
  if(payload.driver_type==='engine'){
    const engine=window.KeySuiteEngineCatalogue?.compatible(payload.pole).find(row=>row.id===payload.engine_id);
    if(!engine){notify('Select a compatible Engine for this pump speed.');return false;}
    if(payload.engine_undersized||payload.engine_meets_duty===false){
      notify('The selected Engine and pump setting must meet the duty and shaft limits before routing.');
      return false;
    }
    return true;
  }
  if(payload.motor_model)return true;
  notify('Select a compatible Motor before routing this pump.');
  return false;
};
window.KeySuiteDriverSafetyFactor = (hp, duties) => {
  const shaftHp=Math.max(0,...duties.map(duty=>Number(duty.performance?.bhp))
    .filter(value=>Number.isFinite(value)&&value>0));
  const percent=shaftHp>0&&Number(hp)>0?(Number(hp)-shaftHp)/shaftHp*100:NaN;
  return Number.isFinite(percent)?` (${percent.toFixed(1)}% SF)`:'';
};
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
  let batteryVoltage=0;
  const batteryField=document.createElement('label');
  batteryField.className='bare-shaft-option';
  batteryField.dataset.engineBattery='';
  batteryField.hidden=true;
  batteryField.innerHTML='<span>Battery &amp; Cable</span><select aria-label="Battery &amp; Cable"><option value="0">None</option><option value="12">12V</option><option value="24">24V</option></select>';
  option.after(batteryField);
  const battery=batteryField.querySelector('select');
  battery.onchange=()=>{batteryVoltage=Number(battery.value);renderAll();};
  function refreshBattery(){
    batteryField.hidden=!enabled();
    if(!enabled())batteryVoltage=0;
    battery.value=String(batteryVoltage);
  }
  battery.title='Confirm the Engine starting voltage before selecting Battery & Cable.';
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
  const style=document.createElement('style');
  style.textContent='.motor-inline{flex-wrap:wrap}.motor-inline #manualMotorHp,.motor-inline .driver-hp-options{min-width:0;width:max-content;flex:0 0 auto}[data-engine-battery][hidden]{display:none!important}';
  document.head.append(style);

  function match(result) {
    if(!result)return result;
    const raw=result;
    if(!enabled())return raw;
    const manual=selectionByPump.get(raw.pump.id)||'';
    const required=raw.motor.requiredKw/.746*1.10;
    const auto=catalogue.recommend(raw.pump.pole,()=>required);
    const record=manual?catalogue.compatible(raw.pump.pole).find(row=>row.id===manual):auto;
    return {...raw,engineDriver:record,engineRecommended:auto,engineRequiredHp:required};
  }

  api.current=function(){return match(original.current());};
  api.motorChoice=function(r){
    const choice=original.motorChoice(r);
    return r?.engineDriver?{...choice,hp:r.engineDriver.hp,kw:r.engineDriver.hp*.746,
      undersizedBhp:false,efficiencyClass:''}:choice;
  };
  api.applyOperatingControls=function(){
    if(!enabled())return original.applyOperatingControls();
    const raw=original.current();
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
    return enabled()?alternatives.map(match):alternatives;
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
    const rpm=engineMode?api.current()?.performance?.rpm:null;
    speed.value=Number.isFinite(rpm)?String(Number(rpm.toFixed(2))):'';
  };
  api.renderSummary=function(){
    original.renderSummary();
    refreshBattery();
    const r=api.current();
    if(!r)return;
    if(!enabled()){
      for(const option of $('manualMotorHp')?.options||[]){
        const hp=option.value==='auto'?original.motorChoice(r)?.recommendedHp:Number(option.value);
        const label=option.textContent.replace(/ \([^)]*% SF\)$/, '');
        option.textContent=(option.selected?label.replace(/^Recommended · /,''):label)+window.KeySuiteDriverSafetyFactor(hp,r.dutyPoints);
      }
      return;
    }
    for(const id of ['manualMotorHp','manualMotorEfficiencyClass','manualCouplingType'])$(id)?.remove();
    const inline=$('summary').querySelector('.motor-inline');
    const input=document.createElement('select');
    input.className='driver-hp-options';
    input.setAttribute('aria-label','Engine model');
    const sf=hp=>window.KeySuiteDriverSafetyFactor(hp,r.dutyPoints);
    input.innerHTML='<option value="">'+(r.engineRecommended?
      `Recommended · ${r.engineRecommended.hp} HP${sf(r.engineRecommended.hp)}`:'No suitable Engine')+'</option>'+
      catalogue.compatible(r.pump.pole)
      .map(row=>`<option value="${row.id}">${esc(row.model)} · ${row.hp} HP${sf(row.hp)}</option>`).join('');
    input.value=selectionByPump.get(r.pump.id)||'';
    input.onchange=()=>{
      if(input.value)selectionByPump.set(r.pump.id,input.value);
      else selectionByPump.delete(r.pump.id);
      renderAll();
    };
    inline?.append(input);
    const summary=$('summary');
    summary.querySelector('.model-pole')?.remove();
    summary.querySelectorAll('.badges .badge').forEach(node=>{
      if(/Hz$/.test(node.textContent))node.textContent=`${r.performance.rpm.toFixed(0)} pump rpm`;
    });
    summary.querySelectorAll('.motor-warning').forEach(node=>{if(/Selected motor/.test(node.textContent))node.remove();});
    if(!r.engineDriver||r.engineDriver.hp+1e-9<r.engineRequiredHp){
      input.classList.toggle('motor-hp-alert',!!r.engineDriver);
      const warn=document.createElement('div');
      warn.className='motor-warning';
      warn.textContent=r.engineDriver?
        `Selected Engine ${r.engineDriver.hp} HP is below the required ${r.engineRequiredHp.toFixed(1)} HP.`:
        'No compatible Engine meets the calculated duty requirement.';
      summary.append(warn);
    }
    summary.querySelectorAll('.kpi').forEach(node=>{if(/Motor size|Impeller \/ Hz/i.test(node.textContent))node.remove();});
    for(const node of summary.querySelectorAll('.summary-extra > .alert')){
      if(/Calculated motor allowance/.test(node.textContent))node.textContent=
        `Required Engine rating ${r.engineRequiredHp.toFixed(1)} HP.`+
        (r.engineDriver?` ${r.engineDriver.cooling}. Flexible Coupling.`:'');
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
    speed.textContent=`Pump speed: ${r.performance.rpm.toFixed(0)} rpm`+
      (r.engineDriver?` · Engine rated speed: ${r.engineDriver.rpm} rpm`:'');
    $('details').prepend(speed);
  };
  api.currentSelection=function(){
    const payload=original.currentSelection();
    if(!enabled()||!payload)return payload;
    const r=api.current(), row=r.engineDriver;
    if(!row)return null;
    const clean=value=>{
      if(!value||typeof value!=='object')return;
      for(const key of Object.keys(value))if(/^motor|^assembly_motor|^baseplate_detail$|^pumpset_dimension$/.test(key))delete value[key];
    };
    clean(payload);clean(payload.pumpData);
    payload.driver_type='engine';
    payload.engine_id=row.id;
    payload.engine_model=row.model;
    payload.engine_type=row.cooling;
    payload.engine_hp=row.hp;
    payload.engine_undersized=row.hp+1e-9<r.engineRequiredHp;
    payload.engine_meets_duty=r.meetsAllDuties!==false&&!r.torqueExceeded;
    payload.engine_rpm=row.rpm;
    payload.battery_voltage=batteryVoltage||null;
    payload.pump_operating_rpm=r.performance.rpm;
    if(payload.export_state){
      payload.export_state.engineId=row.id;
      payload.export_state.batteryVoltage=batteryVoltage||null;
    }
    payload.coupling_type='Flexible';
    payload.assembly_components=[{type:'pump',selected:true,qty:1},{type:'engine',model:row.model,selected:true,qty:1}];
    payload.description=String(payload.description||'').replace(/\nComplete pumpset[^\n]*/i,'')+
      '\nc/w\t'+catalogue.description(row)+(batteryVoltage?'\nc/w\t'+batteryVoltage+'V Battery & Cable':'');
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
    if(enabled()&&!api.current()?.engineDriver)return alert('Select a compatible Engine before routing this pump.');
    return original.sendCurrentSelection(route);
  };
  api.exportPDF=function(filename){
    if(enabled()&&!api.current()?.engineDriver)return alert('Select a compatible Engine before exporting the curve.');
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
    if(message.type==='KEYSUITE_EXPORT_DATASHEET'){
      // The existing restore handler applies the saved hydraulic operating point.
      toggle.checked=false;
      const saved=message.payload?.export_state||message.payload||{};
      const id=saved.engineId||message.payload?.engine_id;
      if(id&&catalogue.find(id))setTimeout(()=>{
        const raw=original.current();
        if(!raw)return;
        const selected=saved.selected;
        if(selected?.pumpId===raw.pump.id&&Number(selected.frequencyHz)>0&&Number(selected.impellerMm)>0){
          const restored=ESCore.applyFlexibleSetting(raw,Number(selected.impellerMm),Number(selected.frequencyHz));
          if(restored)api.state.results[api.state.selectedIndex]=restored;
        }
        selectionByPump.set(raw.pump.id,id);
        batteryVoltage=Number(saved.batteryVoltage??message.payload?.battery_voltage)||0;
        bare.checked=false;
        toggle.checked=true;
        renderAll();
      },0);
    }
    const currentModel=original.current()?.pump?.model;
    const requested=String(message.model||'').replace(/^(ES|ISO|HSC)\s+/i,'');
    if(message.type==='KEYSUITE_DASHBOARD_RESET'||
      (message.type==='KEYSUITE_PRODUCT_MODEL'&&requested&&requested!==currentModel)){
      toggle.checked=false;
      batteryVoltage=0;
      selectionByPump.clear();
    }
  },true);
};
