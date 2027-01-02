(() => {
  'use strict';
  const data=globalThis.KeySuiteVerticalPumpData;
  const cr=globalThis.KeySuiteCRCore;
  const familyName=Object.freeze({CHCA:'CHCA',MOVITEK:'Movitek'});

  function makeFit(pts){
    return {pts,interpolated:true,min:pts[0].x,max:pts.at(-1).x};
  }

  function evaluateModel(db,model,q,h,hz=50){
    const curve=db?.curves?.[model.series],ratio=Number(hz)/db.base_hz;
    if(!curve||!Number.isFinite(q)||!Number.isFinite(h)||!(ratio>0))return null;
    const mix=cr.parseImpellerMix(model);
    if(!mix.total||mix.full+mix.small+mix.smallest!==mix.total)return null;
    const points=[];
    for(let i=7;i<20;i++){
      const flow=curve.flow[i],head=curve.head_per_stage[i],eff=curve.efficiency[i],npsh=curve.npshr[i];
      const reducedHead=mix.small?curve.head_per_stage_2?.[i]:0;
      const reducedEff=mix.small?curve.efficiency_2?.[i]:0;
      const smallestHead=mix.smallest?curve.head_per_stage_3?.[i]:0;
      const smallestEff=mix.smallest?curve.efficiency_3?.[i]:0;
      if(![flow,head,eff,npsh,reducedHead,reducedEff,smallestHead,smallestEff].every(Number.isFinite))return null;
      const point={x:flow*ratio,
        head:(mix.full*head+mix.small*reducedHead+mix.smallest*smallestHead)*ratio**2,
        eff:(mix.full*eff+mix.small*reducedEff+mix.smallest*smallestEff)/mix.total,
        npsh:npsh*ratio**2};
      const last=points.at(-1);
      if(last?.x===point.x)continue;
      if(last&&last.x>point.x||!(point.head>0&&point.eff>0&&point.eff<=100&&point.npsh>=0))return null;
      points.push(point);
    }
    if(points.length<2)return null;
    const fit=key=>makeFit(points.map(point=>({x:point.x,y:point[key]})));
    const headFit=fit('head'),effFit=fit('eff'),npshFit=fit('npsh');
    const predHead=cr.fitValue(headFit,q),eff=cr.fitValue(effFit,q),npsh=cr.fitValue(npshFit,q);
    if(![predHead,eff,npsh].every(Number.isFinite))return null;
    const powerFit={...fit('head'),hydraulicPower:[headFit,effFit]};
    powerFit.pts=points.map(({x})=>({x,y:cr.fitValue(powerFit,x)}));
    return {...model,impellerCurve:mix.type,impellerMix:mix,predHead,margin:predHead-h,eff,npsh,
      shaft:cr.fitValue(powerFit,q),headFit,effFit,npshFit,powerFit,rpm:curve.speed_rpm*ratio,curveHz:hz};
  }

  function rankedCandidates(db,q,h,hz=50){
    const shortfall=globalThis.KeySuiteQuickCurveWindow.shortfall;
    return db.models.map(model=>evaluateModel(db,model,q,h,hz)).filter(row=>
      row&&row.motor_kw+1e-9>=row.shaft&&shortfall(h,row.predHead)!==null
    ).map(row=>({...row,head_shortfall_pct:shortfall(h,row.predHead)})).sort((a,b)=>
      Number(a.head_shortfall_pct>1e-9)-Number(b.head_shortfall_pct>1e-9)||cr.mostSuitableCompare(a,b,q));
  }

  function dashboard(family,q,h){
    const db=data[family];
    if(!db)return null;
    const candidates=rankedCandidates(db,q,h).map(row=>({
      model:row.model,base_model:row.model,family,motor_kw:row.motor_kw,motor_hp:row.motor_hp,
      pole:2,speed_rpm:row.rpm,frequency_hz:50,efficiency:row.eff,
      head_shortfall_pct:row.head_shortfall_pct,available_head_m:row.predHead
    }));
    return candidates.length?{...candidates[0],verified_curve_window:true,alternatives:candidates.slice(1)}:null;
  }

  function dimensions(family,model,material){
    const label=familyName[family];
    const name=String(material||'').toUpperCase();
    const variant=name.includes('316')||name===label.toUpperCase()+'N'?'N':
      name.includes('304')||name===label.toUpperCase()+'S'?'S':'';
    const dims=model?.dimensions||{},footprint=model?.footprint?.[label+variant]||{};
    return {b1:dims.B1,b2:dims.B2,height:dims.H,d1:dims.D1,d2:dims.D2,d:dims.D,
      weight:model?.weight_kg,pumpL:footprint.L,pumpW:footprint.W,series:model?.series};
  }

  globalThis.KeySuiteVerticalPerformance=Object.freeze({data,evaluateModel,rankedCandidates,dashboard,dimensions,
    compare:cr.modelComparator,fitValue:cr.fitValue,familyName});
})();
