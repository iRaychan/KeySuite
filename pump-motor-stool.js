/* Shared motor/stool calculations for workbook-backed pumpsets. */
(function(root){
  'use strict';
  function create({version, prefix, families, ratings}){
    function options(series){
      const family=Number(new RegExp('^'+prefix+'\\s+(\\d+)$','i').exec(String(series||'').trim())?.[1]);
      const col=families.findIndex(group=>group.includes(family));
      if(col<0)return [];
      return ratings.flatMap(([kw,hp,b2,weight,...stools])=>Number.isFinite(stools[col])?
        [{kw,hp,b2,weight,stool:stools[col]}]:[]);
    }
    function configuration(master,dimensions,requestedHp){
      const available=options(master.series);
      const catalogue={hp:Number(master.motor_hp),kw:Number(master.motor_kw)};
      const original=available.find(row=>row.hp===catalogue.hp&&row.kw===catalogue.kw);
      const selected=available.find(row=>row.hp===Number(requestedHp));
      const ready=!!original&&['b1','b2','height','weight'].every(key=>Number.isFinite(dimensions?.[key]));
      if(!ready||!selected||selected.hp===original.hp)
        return {available:ready?available:[],motor:catalogue,dimensions:dimensions||{},customized:false,
          stool:original?.stool,reason:ready?'':'The workbook lacks a compatible catalogue motor or dimensional baseline for this model.'};
      const b1=dimensions.b1-original.stool+selected.stool;
      return {available,motor:selected,stool:selected.stool,customized:true,
        dimensions:{...dimensions,b1,b2:selected.b2,height:b1+selected.b2,
          weight:dimensions.weight-original.weight+selected.weight}};
    }
    return {version,options,configuration};
  }
  function hpControl(id,{available,motor,reason,undersized,requiredBhp,originalHp}){
    const label=Number.isFinite(motor.hp)?motor.hp.toFixed(2)+' HP':'—';
    if(!available.length)return '<span title="'+reason+'">'+label+'</span>';
    const title=undersized?'Selected motor is undersized at the active duty points':'Select Motor HP';
    return '<select id="'+id+'" class="pump-motor-hp'+(undersized?' motor-hp-alert':'')+'" aria-label="Motor HP" title="'+title+'">'+
      available.map(row=>{
        const sf=Number.isFinite(requiredBhp)&&requiredBhp>0?((row.hp-requiredBhp)/requiredBhp*100).toFixed(1):null;
        const label=(row.hp===originalHp?'Recommended · ':'')+row.hp.toFixed(2)+' HP'+(sf===null?'':' ('+sf+'% SF)');
        return '<option value="'+row.hp+'"'+(row.hp===motor.hp?' selected':'')+'>'+label+'</option>';
      }).join('')+'</select>';
  }
  function specifications(tables,{hp,kw,pole,efficiency,phase,voltage,hz}){
    const motorClass=efficiency==='IE'?'IE1':efficiency;
    const candidates=(tables[pole+'Pole '+motorClass]||[]).filter(row=>Math.abs(Number(row.hp)-hp)<0.011);
    const row=candidates.find(row=>Math.abs(Number(row.kw)-kw)<0.011)||(candidates.length===1?candidates[0]:null);
    if(!row)return {available:false};
    const single=phase==='1Ph',refAmp=single?row.amp240_1ph:row.amp415_3ph;
    if(refAmp===null||refAmp===undefined||refAmp==='-'||!Number.isFinite(Number(refAmp))||!(voltage>0))return {available:false};
    return {available:true,model:row.model||'-',rpm:row.rpm==null?null:Math.round(Number(row.rpm)*hz/50),
      amp:Number(refAmp)*(single?240:415)/voltage,eff100:row.eff100,eff75:row.eff75,pf100:row.pf100,pf75:row.pf75};
  }
  function requiredBhp(duties,best,efficiencyAt){
    return Math.max(0,...duties.filter(duty=>duty.q>=best.powerFit.min&&duty.q<=best.powerFit.max)
      .map(duty=>{
        const efficiency=Math.max(1,Math.min(100,efficiencyAt(duty.q)));
        return 9.81*duty.q*duty.h/3600/(efficiency/100)/0.745699872;
      }));
  }
  root.KeySuitePumpMotorStool={create,hpControl,specifications,requiredBhp};
})(globalThis);
