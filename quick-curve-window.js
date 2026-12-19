/* Quick Selection only. Point numbering was checked against the ES V2.2
 * Curve Data sheet and the BFI V1.0 BFI Data sheet. */
(() => {
  'use strict';
  function readHead(flows, heads, flow, flowScale=1, headScale=1){
    if(flows?.length!==20||heads?.length!==20||!(flowScale>0&&headScale>0))return null;
    const target=flow/flowScale,epsilon=1e-8;
    if(target<flows[7]-epsilon||target>flows[19]+epsilon)return null;
    for(let index=7;index<20;index++){
      const x=flows[index],y=heads[index];
      if(!Number.isFinite(x)||!Number.isFinite(y))return null;
      if(Math.abs(target-x)<=epsilon)return y*headScale;
      if(index<19&&target>x&&target<flows[index+1]&&Number.isFinite(heads[index+1])){
        return (y+(heads[index+1]-y)*(target-x)/(flows[index+1]-x))*headScale;
      }
    }
    return null;
  }
  function shortfall(required,available){
    if(!(required>0&&available>0))return null;
    const percent=Math.max(0,(required/available-1)*100);
    return percent<=5+1e-9?percent:null;
  }
  function esSettings(core,pump,flow,required){
    const minimum=core.dmin(pump),maximum=core.dmax(pump);
    const diameters=new Set([minimum,maximum,...pump.impellers]);
    for(let diameter=Math.ceil(minimum/5)*5;diameter<maximum;diameter+=5)diameters.add(diameter);
    const settings=[];
    for(const diameter of [...diameters].sort((a,b)=>a-b)){
      const head=readHead(pump.flow_lps,pump.head_m,flow,
        core.diameterFlowRatio?.(pump,diameter,maximum)??diameter/maximum,
        (diameter/maximum)**(Number(pump.multiplier)||2));
      const deficit=shortfall(required,head);
      if(deficit===null)continue;
      settings.push({diameter,head,shortfall:deficit});
    }
    return settings.sort((a,b)=>a.shortfall-b.shortfall||a.diameter-b.diameter);
  }
  function bfiHead(core,curve,model,flow,speedRatio){
    if(!curve)return null;
    const mix=core.parseImpellerMix(model);
    const heads=curve.head_per_stage?.map((head,index)=>{
      if(!Number.isFinite(head))return null;
      const small=mix.small?curve.head_per_stage_2?.[index]:0;
      const smallest=mix.smallest?curve.head_per_stage_3?.[index]:0;
      if(!Number.isFinite(small)||!Number.isFinite(smallest))return null;
      return mix.full*head+mix.small*small+mix.smallest*smallest;
    });
    return readHead(curve.flow,heads,flow,speedRatio,speedRatio**2);
  }
function trimmedResults({core,pumps,duties,rpm,fullResults,motorChoice,velocity,stockOptions,family}){
  const duty=core.normalizeDutyPoints(duties||[])[0];
  if(!duty)return null;
  const rank=new Map(fullResults.map((row,index)=>[row.pump.id,index]));
  const rows=[];
  let dualCondition=0;
  for(const pump of pumps){
    if(rpm&&pump.rpm!==rpm)continue;
    const settings=esSettings(core,pump,duty.perPumpFlowLps,duty.headM);
    const within=setting=>!velocity.isEnabled()||core.withinEnvelope(pump,setting.diameter,1,duty.perPumpFlowLps);
    const evaluate=point=>{
      const performance=core.performance(pump,point.diameter,duty.perPumpFlowLps,1);
      if(!(performance?.efficiencyPct>0)||core.torqueCheck(pump,performance)?.exceeded)return null;
      const motor=core.sizeMotor(pump,point.diameter,1,performance);
      return motor?{point,performance,motor}:null;
    };
    const first=check=>{
      for(const point of settings){
        if(!check(point))continue;
        const result=evaluate(point);
        if(result)return result;
      }
      return null;
    };
    const inRange=first(within);
    const overLimit=inRange?null:first(point=>!within(point)&&point.shortfall<=1e-9);
    if(!inRange&&!overLimit){
      if(settings.some(point=>!within(point)&&point.shortfall>1e-9&&evaluate(point)))dualCondition++;
      continue;
    }
    const {point,performance,motor}=inRange||overLimit,exceeded=!!overLimit;
    const result={pump,performance,motor,impellerMm:point.diameter,speedRatio:1,frequencyHz:50};
    const sm=motorChoice(result);
    rows.push({model:family+' '+pump.model,impeller_mm:point.diameter,pole:pump.pole,
      motor_kw:sm.kw,motor_hp:sm.hp,motor_efficiency_class:sm.efficiencyClass,
      efficiency:performance.efficiencyPct,speed_rpm:pump.rpm,frequency_hz:50,
      velocity_exceeded:exceeded,head_shortfall_pct:point.shortfall,available_head_m:point.head,
      stock_options:stockOptions,
      rank:rank.get(pump.id)??Number.MAX_SAFE_INTEGER});
  }
  const group=row=>row.velocity_exceeded?2:row.head_shortfall_pct>1e-9?1:0;
  const variant=row=>/G$/i.test(row.model)?0:/H$/i.test(row.model)?1:2;
  const baseModel=row=>row.model.replace(/[GH]$/i,'');
  const groupRank=new Map();
  for(const row of rows){
    const key=`${group(row)}:${row.pole}:${baseModel(row)}`;
    groupRank.set(key,Math.min(row.rank,groupRank.get(key)??Infinity));
  }
  const rankOf=row=>groupRank.get(`${group(row)}:${row.pole}:${baseModel(row)}`);
  rows.sort((a,b)=>group(a)-group(b)||a.pole-b.pole||
    rankOf(a)-rankOf(b)||core.catalogModelCompare(baseModel(a),baseModel(b))||variant(a)-variant(b));
  return rows.length?{...rows[0],verified_curve_window:true,dual_condition_count:dualCondition,alternatives:rows.slice(1)}:
    {verified_curve_window:true,dual_condition_count:dualCondition,alternatives:[]};
}
  function stagedResults({core,db,q,h,options,verified=()=>true,legacy=[]}){
    const choices=[];
    for(const model of db.models){
      if(!verified(model))continue;
      const curve=db.curves[model.series]||db.curves[String(model.series).replace(/\D/g,'')];
      const head=bfiHead(core,curve,model,q,1),deficit=shortfall(h,head);
      if(deficit===null)continue;
      const result=core.evaluateModel(db,model,q,h,50);
      if(result)choices.push({...result,head_shortfall_pct:deficit,available_head_m:head});
    }
    const ranked=(choices.some(row=>row.motor_kw+1e-9>=row.shaft)?
      choices.filter(row=>row.motor_kw+1e-9>=row.shaft):choices)
      .sort((a,b)=>Number(a.head_shortfall_pct>1e-9)-Number(b.head_shortfall_pct>1e-9)||
        core.mostSuitableCompare(a,b,q));
    const rows=ranked.map(row=>({...options,model:row.model,base_model:row.model,motor_kw:row.motor_kw,motor_hp:row.motor_hp,
      pole:row.rpm>=2400?2:4,speed_rpm:row.rpm,frequency_hz:50,efficiency:row.eff,
      head_shortfall_pct:row.head_shortfall_pct,available_head_m:row.available_head_m}));
    rows.push(...legacy.filter(row=>row&&!verified(row)));
    rows.sort((a,b)=>Number(a.head_shortfall_pct>1e-9)-Number(b.head_shortfall_pct>1e-9));
    return rows.length?{...rows[0],verified_curve_window:true,alternatives:rows.slice(1)}:null;
  }
  globalThis.KeySuiteQuickCurveWindow={readHead,shortfall,esSettings,bfiHead,trimmedResults,stagedResults};
})();
