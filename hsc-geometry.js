(() => {
  'use strict';
  const data=window.KeySuiteHscData;
  const modelKey=value=>String(value||'').replace(/^HSC\s+/i,'').replace(/\s*-\s*/g,'-');
  const dischargeSize=value=>Number(modelKey(value).match(/^\d+-(\d+)-\d+$/)?.[1]||
    modelKey(value).match(/^(\d+)-\d+$/)?.[1]);
  const pumpFor=value=>data.products.find(p=>p.id===value||modelKey(p.model)===modelKey(value));
  function frameForHp(hp){
    return data.frames[data.hpFrames[Number(hp)]]||null;
  }
  function dimensions(model,motor,engine,manualFrame){
    const product=pumpFor(model);
    const pump=product?.manualOnly?null:product?.dimensions;
    const frame=data.frames[manualFrame]||frameForHp(engine?.hp??motor?.hp);
    if(!pump||!frame)return {available:false,message:'HSC dimensions or HP-to-frame mapping are unavailable.'};
    const {gap,bore}=frame;
    const {L1,L2,W3,W4,H1,H2,H3,footL,footU}=pump;
    const motorDimensions=motor?.dimension;
    if(!engine&&(!motorDimensions||!['L','AB','BB','B','C','E','H'].every(key=>Number.isFinite(motorDimensions[key]))))
      return {available:false,message:'Verified HSC Motor frame dimensions are unavailable.'};
    const L3=engine?.lengthMm??motorDimensions.L;
    const driverWidth=engine?.widthMm??motorDimensions.AB;
    if(!(L3>0&&driverWidth>0))return {available:false,message:'Verified Engine length and width are required.'};
    const L=L1+L2+6+L3;
    const W1=Math.ceil(Math.max(326,Math.max(footL,driverWidth)+2*gap));
    const sourceW=Math.max(326,W3+W4>driverWidth?W3+W4:driverWidth+2*gap);
    const W=Math.ceil(Math.max(W1,sourceW));
    const diff=engine?0:Math.max(0,motorDimensions.H-(H1+H2));
    const H=H1+H2+H3+frame.frame+diff+9;
    const width={W1,W2:W1-gap,W3,W4,W};
    const height={H1,H2,H3,H4:frame.frame,H};
    if(engine)return {available:true,family:'HSC',...frame,L3:L,W1,L,W,H,
      weightKg:null,shaftHeightDifferenceMm:null,estimatedShaftHeightDifferenceMm:0};
    const m=motorDimensions;
    const rawL6=L2+.5*footU+6+(m.BB-m.B)/2+m.B+m.C+m.E;
    const L6=Math.ceil(rawL6);
    const threshold=rawL6*.15;
    const L4=threshold>=174?200:threshold>=138?150:threshold>=113?125:100;
    const L5=L6-2*L4;
    const holeCount=rawL6-2*L4>1000?6:4;
    const weight=motor.kg>0?Math.ceil((pump.weight_kg+motor.kg)*1.3):null;
    return {available:true,family:'HSC',pump,motor,baseplate:frame,dimensions:{
      longitudinal:{L,L1,L2,L3,L4,L5,L6},width,height:{...height,H5:3+Math.ceil(Math.max(0,m.H-H1))},
      mounting:{holeCount,boreMm:bore,holeSpec:holeCount+' x '+bore+' mm'},
      overall:{L,W,H,lengthMm:L,widthMm:W,heightMm:H,estimatedPumpsetWeightKg:weight}
    }};
  }
  function motorDimensions(model,options){
    return dimensions(model,window.KEYSUITE_MOTOR_LOOKUP?.(options));
  }
  window.KeySuiteHscGeometry={modelKey,dischargeSize,pumpFor,frameForHp,dimensions,motorDimensions};
})();
