(() => {
  'use strict';
  const engine=window.KeySuiteVerticalPerformance;
  const stock=window.KeySuitePumpCatalogue;
  const $=id=>document.getElementById(id);
  let active;

  function sealColumn(value){
    const faces=String(window.KeySuitePricing?.normalizeChcSealFaces(value)||'').toLowerCase();
    if(faces==='sic sic')return 'sic_sic';
    if(faces==='tc tc')return 'tc_tic';
    return 'ca_sic';
  }

  function description(family,product,slot,options){
    const model=stock.productName(family,product.model,slot);
    const seal=window.KeySuitePricing.chcSealDescription(options.seal,options.elastomer);
    const hp=options.motor_hp??product.engineering.motor_hp;
    const motor=options.bareShaft?'(Bare shaft pump only)':
      `c/w\t${hp}HP 2Pole ${options.motor_efficiency_class||'IE3'} Motor (${options.motor_voltage||415}V / ${options.motor_phase||'3Ph'} / ${options.frequency_hz||50}Hz)`;
    return [`B.G.Reich Vertical Multistage Pump Model: ${model}`,motor,
      'Suction & Discharge: '+product.outlet,'Material: '+stock.material(family,product,slot)+' / '+seal].join('\n');
  }

  function open(family,model,options={},duty){
    const {brandId,slot=101}=options;
    const brand=window.KeySuiteV391?.state?.brands?.find(row=>String(row.id)===String(brandId)&&row.active!==false);
    if(!brand||!window.KeySuiteAuthority?.isBrandSeriesAllowed(brand.id,family))return;
    if(!engine.data[family]?.models.some(row=>row.model===model))return;
    const dialog=$('productCurveDialog'),host=$('productCurveHost');
    if(!dialog||!host)return;
    if(active)active.frame.remove();
    const frame=document.createElement('iframe');
    const productMode=!duty,shownModel=stock.productName(family,model,slot);
    frame.src=`selector-cr/index.html?series=${family}${productMode?'&product=1':''}&v=50231`;
    frame.title=`${shownModel} ${productMode?'Product':'Selection'} Curve`;
    frame.style.cssText='display:block;width:100%;height:75vh;border:0';
    active={frame,model,options:{...options,slot},family};
    frame.addEventListener('load',()=>{
      if(active?.frame!==frame)return;
      const windowForCurve=frame.contentWindow;
      windowForCurve.__KEYSUITE_MODEL_PRESENTATION_CONTEXT={...(window.KeySuiteV391?.brandContext?.(brand.id,family)||{}),
        name:brand.brand_name,logo:brand.logo_data,material:stock.material(family,null,slot)};
      const curveOptions={material:stock.material(family,null,slot),seal:options.seal||'Car / Sic',
        elastomer:options.elastomer||'Viton',bare:!!options.bareShaft,slot};
      const message=duty?{...duty,type:'KEYSUITE_DASHBOARD_OPEN_MODEL',model,
        verifiedCurveWindow:true,verticalOptions:curveOptions,quickSelection:true}:
        {type:'KEYSUITE_PRODUCT_MODEL',model,options:curveOptions};
      windowForCurve.postMessage(message,location.origin);
    },{once:true});
    host.append(frame);
    $('productCurveTitle').textContent=frame.title;
    if(!dialog.open)dialog.showModal();
    dialog.addEventListener('close',()=>{
      frame.remove();
      if(active?.frame===frame)active=null;
    },{once:true});
  }

  window.addEventListener('message',event=>{
    const request=active, message=event.data;
    if(!request||event.source!==request.frame.contentWindow||event.origin!==location.origin||
      message?.type!=='KEYSUITE_VERTICAL_ADD_SELECTION'||message.payload?.family!==request.family)return;
    const payload={...request.options,...message.payload,
      slot:request.options.slot,brandId:request.options.brandId,
      seal:message.payload.keysuite_seal,elastomer:message.payload.keysuite_elastomer,
      bareShaft:message.payload.keysuite_bare_shaft};
    window.KeySuiteHorizontalPumps?.[request.family]?.routeCurve(payload,message.route).catch(error=>{
      const prefix=stock.families[request.family].prefix;
      if($(prefix+'ProductStatus'))$(prefix+'ProductStatus').textContent=error.message;
    });
    $('productCurveDialog')?.close();
  });

  window.KeySuiteVerticalPumps=Object.freeze({open,description,sealColumn,compare:engine.compare});
})();
