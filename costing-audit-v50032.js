/* KeySuite V5.00.32 — unified permission-gated, read-only costing audit. */
(()=>{'use strict';
 const CURRENCIES=['USD','RMB','MYR','STOCK'];let backendAllowed=null;
 const num=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
 const money=v=>num(v)==null?'—':num(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
 const signed=v=>num(v)==null?'—':`${num(v)>0?'+':num(v)<0?'−':''}${money(Math.abs(num(v)))}`;
 const pct=v=>`${(100*(num(v)||0)).toLocaleString(undefined,{maximumFractionDigits:2})}%`;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const localAllowed=()=>window.KeySuitePermissions?.can?.('view_costing_breakdown')===true;
 async function authorized(){if(!localAllowed()){backendAllowed=false;return false}const client=window.KeySuiteAuth?.getClient?.();if(!client){backendAllowed=true;return true}try{const {data,error}=await client.rpc('keysuite_can_view_costing_breakdown_v50031');backendAllowed=!error&&data===true}catch(_){backendAllowed=false}return backendAllowed===true}
 function sourceOf(item){let source=item?.pricingSource||item?.pricing_source||item?.source||{};if(typeof source==='string')try{source=JSON.parse(source)}catch(_){source={}}return source||{}}
 function itemsOf(input,bom){const list=Array.isArray(input)?input:(input?.items||[input]);return (window.KeySuitePricing?.flattenAssemblyItems?.(list,1,[],!!bom&&!bom.recorded)||list).map(item=>window.KeySuiteCommercialIdentity?.stamp(item)||item)}
 function ensureDialog(){let d=document.getElementById('costingAuditDialog');if(d)return d;d=document.createElement('dialog');d.id='costingAuditDialog';d.className='costing-audit-dialog';d.innerHTML='<div class="cost-audit-head"><div><h2>Costing Audit</h2><p>Read-only source-cost and calculation trace</p></div><button class="dialog-close" aria-label="Close">×</button></div><div id="costingAuditBody"></div>';d.querySelector('.dialog-close').onclick=()=>d.close();document.body.appendChild(d);return d}
 function snapshotCalc(source){const base=num(source.base_myr),motor=num(source.motor_source_adjustment)||0;return {sourceCurrency:source.source_currency,sourcePrice:num(source.source_price),multiplier:num(source.currency_multiplier),baseMyr:base,fixedAddon:num(source.fixed_addon_myr)||0,fixedAddonLabel:source.fixed_addon_label,sourceAccessoryAdjustment:num(source.source_accessory_adjustment)||0,adjustedBase:num(source.adjusted_base_myr)??(base==null?null:base+motor),motorSourceAdjustment:motor,brandMargin:num(source.brand_margin)||0,afterBrand:num(source.after_brand_margin_price),margin:num(source.margin),normal:num(source.normal),rare:num(source.rare),trimming:num(source.trimming)||0,transport:num(source.transport)||0,commission:num(source.commission),setDiscount:num(source.set_discount),finalDiscount:num(source.final_discount),includeCommission:source.include_commission===true,includeSetDiscount:source.include_set_discount===true,includeFinalDiscount:source.include_final_discount===true,includeFuelCharge:source.include_fuel_charge===true,marginPrice:num(source.margin_price),afterNormal:num(source.after_normal),afterRare:num(source.after_rare),withTrimming:num(source.with_trimming),withTransport:num(source.with_transport),afterCommission:num(source.after_commission),afterSetDiscount:num(source.after_set_discount),beforeFuel:num(source.before_fuel),fuelCharge:num(source.fuel_charge)||0,sealAddon:num(source.seal_addon_myr),unroundedPrice:num(source.unrounded_price),finalPrice:num(source.calculated_price),snapshotFallback:true}}
 function priced(item,mode,bom=null,index=-1){
  const source=sourceOf(item),pricing=window.KeySuitePricing;
  const customer=bom?.customer, category=customer&&(window.KEYSUITE_SECURE_DATA?.categories||[]).find(row=>String(row.id)===String(customer.pricingCategoryId));
  const recordedMode=['assembly','quotation','individual'].includes(source.pricing_mode)
    ?(source.pricing_mode==='individual'?'quotation':source.pricing_mode):'';
  if(item.bsiRecordedCost||item.recordedAudit&&!bom)return {item,source,calc:recordedMode===mode?snapshotCalc(source):{},
    recordedIncomplete:recordedMode!==mode,qty:Math.max(0,num(item.qty)??1)};
  let found=null;
  const leaf=bom?.calculatedLeaves?.[index];
  const captured=mode==='assembly'&&leaf&&leaf.id===item.id&&Number(leaf.qty)===Number(item.qty)?leaf:null;
  if(captured){const snap=sourceOf(captured),calc=snapshotCalc(snap);return {item,source:snap,calc:{...calc,componentBaseBeforeFuel:calc.beforeFuel,beforeFuel:captured.unitPrice},qty:Math.max(0,num(item.qty)??1)};}
  if(bom?.recorded)return {item,source,calc:recordedMode===mode?snapshotCalc(source):{},
    qty:Math.max(0,num(item.qty)??1),recordedIncomplete:recordedMode!==mode};
  if(source.manual_override!==true&&source.product_family&&String(source.product_family).toUpperCase()!=='MANUAL'){
   try{found=bom?pricing?.repriceAssemblyLeaf?.(item,mode,{customer,category,auditOnly:true}):pricing?.repriceSource?.(source,mode,{customer,category,auditOnly:true})}catch(_){}
  }
  if(!found&&!bom&&!source.source_currency&&source.product_family&&source.manual_override!==true){
   const trace=pricing?.sourceCostOnly?.(source.product_family,source.product_id,source.variant,source);
   if(trace)found={calc:trace};
  }
  let calc=found?.calc?.snapshotFallback?{...snapshotCalc(source),...found.calc}:found?.calc||item?.auditCalc||snapshotCalc(source);
  if(source.manual_override===true||(!source.product_family||String(source.product_family).toUpperCase()==='MANUAL')&&bom){
   const manual=num(item?.unitPrice??source.calculated_price);
   calc={...calc,manualOverride:true,brandMargin:0,unroundedPrice:manual,finalPrice:manual};
  }
  return {item,source,calc,found,qty:Math.max(0,num(item?.qty)??1)};
 }
 function componentTrail(a,i){
 const detail=entry=>{if(entry.recordedIncomplete)return '';const c=entry.calc||{},s=entry.source||{},motor=c.motorDetails||s.motor_details,mr=c.motorReplacement||s.motor_replacement,lines=[];
 const add=(label,source,adjustment,note='')=>{const candidates=source?.available_candidates||source?.candidates||[];const chosen=candidates.find(x=>x.currency===source?.source_currency)||candidates.reduce((best,x)=>!best||x.baseMyr>best.baseMyr?x:best,null);lines.push({label,currency:chosen?.currency||source?.source_currency,price:chosen?.sourcePrice??source?.source_price,ratio:chosen?.multiplier??source?.currency_multiplier,myr:chosen?.baseMyr??source?.base_myr,adjustment,note})};
 if(motor)add(`Included motor: ${motor.model||'unmatched'} · ${motor.hp||'—'} HP / ${motor.kw||'—'} kW · ${motor.pole}P ${motor.efficiency}`,{candidates:motor.candidates},motor.missing?null:0,motor.missing?'Motor Pricelist match unavailable; complete package includes its standard motor.':'Motor Pricelist; included in pump package, no second addition.');
 if(mr){const sourceReplacement=mr.barePackageCostMyr!=null;add(`Included motor: ${mr.includedMotorModel||mr.includedMotorId} · ${mr.includedMotorHp??mr.requestedHp??'—'} HP / ${mr.includedMotorKw??mr.requestedKw??'—'} kW · ${mr.pole||'—'}P ${mr.includedEfficiency||''}`,mr.includedMotorPricingSource,mr.approvedBareFormula?-mr.includedMotorDeduction:mr.bareShaft?c.motorSourceAdjustment:sourceReplacement?-mr.includedMotorRawPriceMyr:-mr.includedMotorQuotedPrice,mr.approvedBareFormula?'Adjusted deduction from the complete selling price.':mr.pendingCommercialRule?'Existing calculation retained pending approval: '+mr.pendingCommercialRule:mr.bareShaft?'Bare shaft: converted source deduction. Adjusted pump source RM '+money(c.adjustedBase??(num(c.baseMyr)+(num(c.motorSourceAdjustment)||0))):sourceReplacement?'Included motor cost deducted from the converted package source.':'Motor substitution: included motor selling-price deduction.');if(!mr.bareShaft)add(`Replacement motor: ${mr.replacementMotorModel||mr.replacementMotorId} · ${mr.requestedHp||'—'} HP / ${mr.requestedKw||'—'} kW · ${mr.pole||'—'}P ${mr.selectedEfficiency||''}`,mr.replacementMotorPricingSource,sourceReplacement?mr.replacementMotorRawPriceMyr:mr.replacementMotorQuotedPrice,sourceReplacement?'Selected motor cost added to the bare package source.':'Motor Pricelist; replacement selling-price addition.');}
 if(mr?.approvedBareFormula){
   for(const [label,value] of [
     ['Complete pump source cost',mr.completePumpSourceCost],
     ['Complete pump selling price',mr.completePumpSellingPrice],
     ['Included motor source cost',mr.includedMotorRawPriceMyr],
     [mr.motorCategoryMargin==null?'Adjusted motor deduction (saved calculation)':'Adjusted motor deduction at '+pct(mr.motorCategoryMargin)+' MOTOR category margin',mr.includedMotorDeduction],
     ['Calculated bare pump selling price',mr.calculatedBareSellingPrice],
     ['Minimum price protection'+(mr.minimumProtectionApplied?' applied':''),mr.completePumpSourceCost],
     ['Protected price before rounding',mr.protectedBareSellingPrice],
     ['Upward RM10 rounding adjustment',mr.bareRounding],
     ['Final bare pump selling price',mr.finalBareSellingPrice]
   ])add(label,{source_currency:'MYR',base_myr:value},null);
 }
 const parts=c.componentDetails||s.component_details||[];parts.forEach(p=>add(`${p.family} ${p.kind} · ${p.size} · ${p.material}`,{source_currency:p.currency,source_price:p.sourcePrice,currency_multiplier:p.multiplier,base_myr:p.baseMyr},p.adjustment,p.pricelist));
 if(num(c.sealAddon??s.seal_addon_myr)!=null) add('Mechanical seal: '+(s.seal_faces||s.seal_material||'standard'),{source_currency:'MYR',source_price:c.sealAddon??s.seal_addon_myr,currency_multiplier:1,base_myr:c.sealAddon??s.seal_addon_myr},c.sealAddon??s.seal_addon_myr,'Standard seal included; selected upgrade from family seal add-on schedule.');
 return lines.map(p=>`<tr><th>${esc(p.label)}<small>${esc(p.note)}</small></th><td>${esc(p.currency||'—')}</td><td>${money(p.price)}</td><td>${num(p.ratio)??'—'}</td><td>${money(p.myr)}</td><td>${signed(p.adjustment)}</td></tr>`).join('')};
 const A=detail(a),I=detail(i);if(!A&&!I)return '';return `<details><summary>Component source trails — quantities ${money(a.qty)} / ${money(i.qty)}</summary>${[['Assembly',A],['Individual',I]].map(([label,rows])=>`<h4>${label}</h4><table class="cost-trail"><thead><tr><th>Pricelist / specification</th><th>Currency</th><th>Unit source</th><th>Ratio</th><th>Converted MYR</th><th>Adjustment</th></tr></thead><tbody>${rows}</tbody></table>`).join('')}</details>`;
 }
 function rateLabel(name,a,i,fixed=false){const av=num(a),iv=num(i);if(av==null&&iv==null)return `${name} (—)`;if(fixed){if(av===iv)return `${name} (RM ${money(av)})`;return `${name} (Assembly RM ${money(av)} / Individual RM ${money(iv)})`}if(av===iv)return `${name} (${pct(av)})`;return `${name} (Assembly ${av==null?'—':pct(av)} / Individual ${iv==null?'—':pct(iv)})`}
 function bareMotor(entry){return entry?.calc?.motorReplacement??entry?.source?.motor_replacement}
 function renderBareTrail(assembly,individual){
  function route(entry){
   const c=entry?.calc||{},s=entry?.source||{},m=bareMotor(entry);
   if(m?.formulaVersion!==50213)return null;
   const trace=m.completePumpAudit||{};
   const fixed=c.fixedPrice===true||s.fixed_price===true;
   const afterSet=num(c.afterSetDiscount);
   const beforeFuel=num(trace.commercialBeforeFuel)??(afterSet==null?null:
    c.includeFinalDiscount?afterSet/Math.max(.0001,1-c.finalDiscount):afterSet);
   const afterFuel=beforeFuel==null?null:beforeFuel+(num(c.fuelCharge)||0);
   const baseSelling=num(trace.baseSellingPrice)??num(s.base_final_price)??(fixed?beforeFuel:null);
   const complete=num(m.completePumpSellingPrice), calculated=num(m.calculatedBareSellingPrice);
   const protectedPrice=num(m.protectedBareSellingPrice), final=num(m.finalBareSellingPrice);
   const stages={};
   const step=(key,before,after)=>{const b=num(before),a=num(after);stages[key]=[b==null||a==null?null:a-b,a];};
   if(fixed){
    stages.fixed=[null,baseSelling];
   }else{
    step('sourceAdjustment',c.baseMyr,c.adjustedBase);
    step('brand',c.adjustedBase,c.afterBrand);
    step('margin',c.afterBrand,c.marginPrice);
    step('normal',c.marginPrice,c.afterNormal);
    step('rare',c.afterNormal,c.afterRare);
    step('trimming',c.afterRare,c.withTrimming);
    step('transport',c.withTrimming,c.withTransport);
    step('commission',c.withTransport,c.afterCommission);
    step('set',c.afterCommission,afterSet);
    step('discount',afterSet,beforeFuel);
    step('fuel',beforeFuel,afterFuel);
    const fixedAddon=num(c.fixedAddon)||0;
    const roundedBase=baseSelling==null?null:baseSelling-fixedAddon;
    step('baseRounding',afterFuel,roundedBase);
    if(fixedAddon)step('fixedAddon',roundedBase,baseSelling);
   }
   if(fixed&&(num(c.fixedAddon)||0))step('fixedAddon',baseSelling,complete);
   else step('components',baseSelling,complete);
   step('deduction',complete,calculated);
   step('floor',calculated,protectedPrice);
   step('round',protectedPrice,final);
   return {c,m,stages,complete,calculated,protectedPrice,final,fixed};
  }
  const a=route(assembly),i=route(individual), blank=[null,null];
  const rate=(label,key,included)=>rateLabel(label,...[a,i].map(r=>r?(included&&!r.c[included]?0:r.c[key]):null));
  const stages=[
   ['sourceAdjustment','Pump source adjustment'],['brand',rate('Brand Margin','brandMargin')],
   ['margin',rate('Pump Category Margin','margin')],['normal',rate('Normal','normal')],['rare',rate('Rare','rare')],
   ['trimming','Trimming'],['transport','Transport'],['commission',rate('Commission','commission','includeCommission')],
   ['set',rate('Set Discount gross-up','setDiscount','includeSetDiscount')],
   ['discount',rate('Final Discount gross-up','finalDiscount','includeFinalDiscount')],
   ['fuel','Fuel Charge'],['baseRounding','Complete Pump Base Rounding'],['fixed','Fixed MYR Selling Price'],
   ['fixedAddon','Fixed Accessory'],['components','Mechanical Seal / Component Adjustment']
  ];
  const info=(label,read,format=money)=>`<tr><th>${label}</th>${[a,i].map(r=>`<td>—</td><td>${r?format(read(r)):'—'}</td>`).join('')}</tr>`;
  const value=(label,read)=>info(label,read,v=>num(v)==null?'—':`RM ${money(v)}`);
  const row=(label,key,final=false)=>`<tr${final?' class="cost-final"':''}><th>${esc(label)}</th>${[a,i].map(r=>(r?.stages[key]||blank).map((v,n)=>`<td>RM ${n?money(v):signed(v)}</td>`).join('')).join('')}</tr>`;
  return value('Complete Pump Source Cost',r=>r.m.completePumpSourceCost)+
   stages.filter(([key])=>a?.stages[key]||i?.stages[key]).map(([key,label])=>row(label,key)).join('')+
   value('Complete Pump Selling Price',r=>r.complete)+
   value('Included Motor Source Cost',r=>r.m.includedMotorRawPriceMyr)+
   info('MOTOR Category Margin',r=>r.m.motorCategoryMargin,v=>num(v)==null?'—':pct(v))+
   row('Motor Deduction', 'deduction')+value('Calculated Bare Pump Price Before Floor',r=>r.calculated)+
   value('Complete Pump Source Cost Floor',r=>r.m.completePumpSourceCost)+row('Floor Adjustment','floor')+
   value('Bare Pump Price Before Rounding',r=>r.protectedPrice)+row('Upward RM10 Rounding Adjustment','round')+
   trailCells('Final Bare Pump Selling Price',null,a?.final,null,i?.final);
 }
 function trailCells(label,aDelta,aTotal,iDelta,iTotal){
  const highlight=label.startsWith('Converted MYR')?'cost-trail-converted':
    /^Final (?:Bare Pump )?Selling Price/.test(label)?'cost-trail-selling':'';
  return `<tr><th>${esc(label)}</th><td>RM ${signed(aDelta)}</td><td class="${highlight}">RM ${money(aTotal)}</td><td>RM ${signed(iDelta)}</td><td class="${highlight}">RM ${money(iTotal)}</td></tr>`;
 }
 function trailRows(a,i){
  if(a.item.recordedAudit||i.item.recordedAudit){
   if([a,i].some(entry=>!entry.recordedIncomplete&&bareMotor(entry)?.formulaVersion===50213)){
    return renderBareTrail(...[a,i].map(entry=>entry.recordedIncomplete?null:entry))+
      '<tr><td colspan="5">Only the recorded bare-pump calculation route is available.</td></tr>';
   }
   const recorded=entry=>{
    if(entry.recordedIncomplete)return {};
    const s=entry.source;
    const before=num(s.before_fuel),fuel=num(s.fuel_charge);
    const unrounded=num(s.unrounded_price),final=num(s.calculated_price),fixed=num(s.fixed_addon_myr);
    const afterFuel=before!=null&&fuel!=null?before+fuel:null;
    const component=num(s.component_addon_myr??s.seal_addon_myr);
    const componentTotal=afterFuel!=null&&component!=null&&unrounded!=null&&
      Math.abs(afterFuel+component-unrounded)<.005?unrounded:null;
    const roundedPrice=unrounded!=null&&final!=null&&fixed!=null&&!s.fixed_price?final-fixed:null;
    return {...s,after_fuel:afterFuel,after_component:componentTotal,rounded_price:roundedPrice,
      after_fixed_addon:fixed>0&&roundedPrice!=null?final:null};
   };
   const snapshots=[recorded(a),recorded(i)];
   const rate=(name,key,flag,before,after)=>rateLabel(name,...snapshots.map(s=>{
    const start=num(s[before]),end=num(s[after]);
    if(start==null||end==null)return null;
    return s[flag]===false||Math.abs(end-start)<.00001?0:num(s[key]);
   }));
   const stages=[
    ['Converted MYR','base_myr'],['Source adjustments','adjusted_base_myr','base_myr'],
    [rate('Brand Margin','brand_margin',null,'adjusted_base_myr','after_brand_margin_price'),'after_brand_margin_price','adjusted_base_myr'],
    [rate('Margin','margin',null,'after_brand_margin_price','margin_price'),'margin_price','after_brand_margin_price'],
    [rate('Normal','normal',null,'margin_price','after_normal'),'after_normal','margin_price'],
    [rate('Rare','rare',null,'after_normal','after_rare'),'after_rare','after_normal'],
    ['Trimming','with_trimming','after_rare'],['Transport','with_transport','with_trimming'],
    [rate('Commission','commission','include_commission','with_transport','after_commission'),'after_commission','with_transport'],
    [rate('Set Discount','set_discount','include_set_discount','after_commission','after_set_discount'),'after_set_discount','after_commission'],
    [rate('Final Discount','final_discount','include_final_discount','after_set_discount','before_fuel'),'before_fuel','after_set_discount'],
    ['Fuel Charge','after_fuel','before_fuel'],['Mechanical Seal / Component Adjustment','after_component','after_fuel'],
    ['Unrounded Price','unrounded_price'],['Rounding','rounded_price','unrounded_price'],
    ['Fixed accessory','after_fixed_addon','rounded_price'],['Final Selling Price','calculated_price'],
   ];
   const rows=stages.map(([label,key,previous])=>{
    const cells=snapshots.map(s=>{
     const value=num(s[key]),before=num(s[previous]);
     const available=key==='rounded_price'&&s.motor_replacement?.approvedBareFormula?null:value;
     return [available==null||before==null?null:available-before,available];
    });
    return cells.every(([,value])=>value==null)?'':trailCells(label,...cells.flat());
   }).join('');
   return rows+'<tr><td colspan="5">Historical audit shows only the route and stages supported by the saved evidence. Blank amounts indicate unavailable details.</td></tr>';
  }
  if([a,i].some(entry=>bareMotor(entry)?.formulaVersion===50213))return renderBareTrail(a,i);
  return standardTrailRows(a,i);
 }
 function standardTrailRows(a,i){const A=a?.calc||{},I=i?.calc||{},delta=(before,after)=>num(before)==null||num(after)==null?null:num(after)-num(before),adjusted=c=>num(c.adjustedBase)??(num(c.baseMyr)==null?null:num(c.baseMyr)+(num(c.motorSourceAdjustment)||0)),preSeal=c=>num(c.componentBaseBeforeFuel??c.beforeFuel)==null?null:num(c.componentBaseBeforeFuel??c.beforeFuel)+(num(c.fuelCharge)||0);const withoutFixed=c=>num(c.finalPrice)==null?null:Number(c.finalPrice)-(Number(c.fixedAddon)||0);const rows=[
  [`Converted MYR (× ${money(A.multiplier??I.multiplier)})`,null,A.baseMyr,null,I.baseMyr],
  ['Motor Adjustment (source stage)',A.motorSourceAdjustment??0,num(A.baseMyr)==null?null:Number(A.baseMyr)+(Number(A.motorSourceAdjustment)||0),I.motorSourceAdjustment??0,num(I.baseMyr)==null?null:Number(I.baseMyr)+(Number(I.motorSourceAdjustment)||0)],
  ...((A.sourceAccessoryAdjustment||I.sourceAccessoryAdjustment)?[[
    'Accessory adjustment (source stage)',A.sourceAccessoryAdjustment||0,adjusted(A),I.sourceAccessoryAdjustment||0,adjusted(I)
  ]]:[]),
  [A.brandMarginError||I.brandMarginError?'Brand Margin (invalid)':rateLabel('Brand Margin',A.brandMargin??0,I.brandMargin??0),delta(adjusted(A),A.afterBrand??adjusted(A)),A.afterBrand??adjusted(A),delta(adjusted(I),I.afterBrand??adjusted(I)),I.afterBrand??adjusted(I)],
  [rateLabel('Margin',A.margin,I.margin),delta(A.afterBrand??adjusted(A),A.marginPrice),A.marginPrice,delta(I.afterBrand??adjusted(I),I.marginPrice),I.marginPrice],
  [rateLabel('Normal',A.normal,I.normal),delta(A.marginPrice,A.afterNormal),A.afterNormal,delta(I.marginPrice,I.afterNormal),I.afterNormal],
  [rateLabel('Rare',A.rare,I.rare),delta(A.afterNormal,A.afterRare),A.afterRare,delta(I.afterNormal,I.afterRare),I.afterRare],
  [rateLabel('Trimming',A.trimming,I.trimming,true),num(A.trimming),A.withTrimming,num(I.trimming),I.withTrimming],
  [rateLabel('Transport',A.transport,I.transport,true),num(A.transport),A.withTransport,num(I.transport),I.withTransport],
  [rateLabel('Commission',A.includeCommission?A.commission:0,I.includeCommission?I.commission:0),delta(A.withTransport,A.afterCommission),A.afterCommission,delta(I.withTransport,I.afterCommission),I.afterCommission],
  [rateLabel('Set Discount',A.includeSetDiscount?A.setDiscount:0,I.includeSetDiscount?I.setDiscount:0),delta(A.afterCommission,A.afterSetDiscount),A.afterSetDiscount,delta(I.afterCommission,I.afterSetDiscount),I.afterSetDiscount],
  [rateLabel('Final Discount',A.includeFinalDiscount?A.finalDiscount:0,I.includeFinalDiscount?I.finalDiscount:0),delta(A.afterSetDiscount,A.componentBaseBeforeFuel??A.beforeFuel),A.componentBaseBeforeFuel??A.beforeFuel,delta(I.afterSetDiscount,I.componentBaseBeforeFuel??I.beforeFuel),I.componentBaseBeforeFuel??I.beforeFuel],
  ['Fuel Charge',A.fuelCharge,preSeal(A),I.fuelCharge,preSeal(I)],
  ['Mechanical Seal / Component Adjustment',delta(preSeal(A),A.unroundedPrice),A.unroundedPrice,delta(preSeal(I),I.unroundedPrice),I.unroundedPrice],
  ['Unrounded Price',null,A.unroundedPrice,null,I.unroundedPrice],
  ['Final Selling Price (rounding)',delta(A.unroundedPrice,withoutFixed(A)),withoutFixed(A),delta(I.unroundedPrice,withoutFixed(I)),withoutFixed(I)]
 ];
 if(A.fixedAddon||I.fixedAddon){
   rows.push(['Fixed '+(A.fixedAddonLabel||I.fixedAddonLabel||'accessory'),A.fixedAddon||0,A.finalPrice,I.fixedAddon||0,I.finalPrice]);
   rows.push(['Final Selling Price',null,A.finalPrice,null,I.finalPrice]);
 }
 const parts=c=>c.componentDetails||[];
 if([a,i].some(entry=>['ES','ISO'].includes(entry?.source?.product_family))){
  const steps=c=>{
   let running=preSeal(c);
   return ['seal','oring'].map(kind=>{
    const part=parts(c).find(detail=>detail.kind===kind);
    const amount=part?num(part.adjustment):0;
    running=running==null||amount==null?null:running+amount;
    return [amount,running];
   });
  };
  const assembly=steps(A),individual=steps(I);
  const addonIndex=rows.findIndex(row=>row[0]==='Mechanical Seal / Component Adjustment');
  rows.splice(addonIndex,1,...['Mechanical Seal Adjustment','O-ring Adjustment'].map((label,index)=>
   [label,...assembly[index],...individual[index]]));
  for(const [calc,adjustment,total] of [[A,1,2],[I,3,4]]){
   if(calc.componentPricingError)for(const row of rows.slice(-2)){row[adjustment]=null;row[total]=null;}
  }
 }
 return rows.map(r=>trailCells(...r)).join('')}
 function bomPricingTable(bom){
  if(!bom?.rows.length)return '';
  let runningTotal=0;
  const rows=bom.rows.map(row=>{
   runningTotal+=row.lineTotal;
   return `<tr><th>${esc(row.model||'Item')}</th><td>${money(row.qty)}</td><td>RM ${money(row.unitBeforeFuel)}</td><td>RM ${money(row.fuelSharePerUnit)}</td><td>RM ${money(row.unitPrice)}</td><td>RM ${money(row.lineTotal)}</td><td>RM ${money(runningTotal)}</td>${bom.fuelComparison?`<td>RM ${money(row.fullFuelPerUnit)}</td><td>RM ${money(row.fullLineTotal)}</td>`:''}</tr>`;
  }).join('');
  const incomplete=bom.recorded&&!bom.calculatedLeaves?' <strong>Historical BOM: exact component calculation stages were not captured. The original saved BOM totals are authoritative; underlying recorded component snapshots may not reconcile.</strong>':'';
  const note=bom.usedStoredPrices?'The live BOM calculation is unavailable. This table uses the unit prices currently shown on the BOM.':`The Assembly final sums these BOM lines. Shared fuel of RM ${money(bom.fuelCharge)} is split equally across eligible positive-quantity BOM lines, then divided by line quantity. The BOM rounds each unit price up before multiplying by quantity. The Assembly trails use the captured component calculations for each BOM leaf; Individual uses stand-alone prices. A grouped Pumpset row is the sum of its underlying components.`;
  return `<p class="muted">${note}${incomplete}</p><div class="cost-audit-scroll"><table class="cost-trail cost-bom-pricing"><thead><tr><th>BOM item</th><th>Qty</th><th>Unit before fuel</th><th>Shared fuel per unit</th><th>Shared unit price</th><th>Shared line total</th><th>Assembly running total</th>${bom.fuelComparison?'<th>Non-shared fuel per unit</th><th>Non-shared line total</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`;
 }
 function fuelComparisonTable(bom,quote,manual){
  if(bom?.incompleteReason)return '';
  const comparison=bom?.fuelComparison;
  if(!comparison)return '';
  const {configured,eligibleCount,sharedPerLine,uniformFullFuel,shared,nonShared}=comparison;
  const entries=[
   ['Configured Fuel Charge',money(configured),money(configured)],
   ['Eligible BOM Lines',num(eligibleCount)??'—',num(eligibleCount)??'—'],
   ['Fuel per Line',money(sharedPerLine),uniformFullFuel?money(configured)+(comparison.details.some(row=>row.fuelEligible&&row.qty!==1)?' per unit':''):'Varies by eligible unit'],
   ['Total Fuel Charge',money(shared.fuel),money(nonShared.fuel)],
   ['Total Before Fuel',money(shared.before),money(nonShared.before)],
   ['Total After Fuel',money(shared.after),money(nonShared.after)],
   ['Total Rounding Adjustment',money(shared.rounding),money(nonShared.rounding)],
   ...((shared.fixedAddon||nonShared.fixedAddon)?[['Fixed accessories',money(shared.fixedAddon),money(nonShared.fixedAddon)]]:[]),
   ['Final Selling Price (RM)',money(shared.final),money(nonShared.final)]
  ];
  const rows=entries.map(([label,a,b],i)=>`<tr${i===entries.length-1?' class="cost-final"':''}><th>${label}</th><td${manual?'':' class="cost-converted"'}>${a}</td><td>${b}</td></tr>`).join('');
  return `<section class="fuel-charge-comparison"><h3>Fuel Charge Comparison</h3><div class="cost-audit-scroll"><table class="cost-trail"><thead><tr><th>Calculation</th><th>Shared${manual?'':' (actual)'}</th><th>Non-shared (hypothetical)</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="muted">Non-shared applies the full applicable charge per eligible unit using the same Assembly inputs and discount rules.${bom.recorded?' This comparison uses the captured BOM.':''}</p>
   <div class="cost-audit-summary"><b>Actual Fuel Charge Mode:</b> ${manual?'Manual override':configured>0?'Shared':'Shared (zero charge)'} · <b>Actual Pricing Route:</b> Assembly · <b>Actual Calculated Selling Price:</b> RM ${money(shared.final)} · <b>Saved Quotation Price:</b> RM ${money(quote)} · <b>Difference:</b> RM ${money(quote==null?null:quote-shared.final)}</div></section>`;
 }
 async function open(input={},title='Costing Audit',bom=null){
  if(!await authorized()){alert('Your role is not allowed to view the Costing Breakdown.');return}
  const items=itemsOf(input,bom).map(item=>input.recordedAudit?{...item,recordedAudit:true}:item);
  const customerId=bom?.customer?.id||input.customer_id||window.KeySuiteApp?.getPricingCustomerId?.();
  if(input.recordedAudit||bom?.recorded){
    if(!input.recordedAudit&&!await window.KeySuiteManualPrice.checkHscComponents(items,customerId))return;
  }else if(customerId){
    const commercial=items.filter(item=>sourceOf(item).product_family||item.productFamily);
    if(commercial.length&&!await window.KeySuiteManualPrice.checkComponents(commercial,customerId))return;
  }
  if(!input.recordedAudit&&!bom?.recorded)await window.KeySuiteStockCost?.refresh();
  const assembly=items.map((x,i)=>priced(x,'assembly',bom,i)),individual=items.map((x,i)=>priced(x,'quotation',bom,i)),d=ensureDialog(),body=d.querySelector('#costingAuditBody');d.querySelector('h2').textContent=title;
  const sourceValues=entry=>{
    const candidates=entry.recordedIncomplete?[]:entry.calc?.availableCandidates||entry.calc?.candidates||entry.source.available_candidates||[];
    const chosen=entry.calc?.sourceCurrency;
    const candidate=c=>candidates.find(x=>x.currency===c)||(chosen===c&&entry.calc.sourcePrice!=null?entry.calc:null);
    return CURRENCIES.map(c=>{
      const x=c==='STOCK'&&window.KeySuitePermissions?.can?.('view_stock_cost')!==true?null:candidate(c);
      const amount=num(x?.sourcePrice);
      const valid=c!=='STOCK'||amount>0;
      return {currency:c,amount:valid?amount:null,ratio:c==='STOCK'?1:num(x?.multiplier),converted:valid?num(x?.baseMyr):null,selected:chosen===c&&valid&&!!x};
    });
  };
  const sourceRows=(entry,label='')=>{
    const cells=kind=>sourceValues(entry).map(({currency:c,amount,ratio,converted,selected})=>{
      const value=amount==null?'—':kind==='ratio'?(c==='STOCK'?'1.000':ratio??'—'):money((kind==='converted'?converted??NaN:amount)*entry.qty);
      const colour=kind==='ratio'||amount==null?'':selected?
        (kind==='amount'?'cost-route-active':'cost-converted'):c==='STOCK'?'cost-stock-available':'';
      return `<td class="${colour}">${value}</td>`;
    }).join('');
    const warning=!entry.item.recordedAudit&&entry.calc?.stockWarning;
    return `<tr><td><b>${esc(entry.item.model||entry.item.model_item||'Item')}</b> ${label}<small>${esc(entry.item.description||entry.item.bomDescription||'')}</small>${warning?`<small class="cost-warning">${esc(warning)}</small>`:''}</td><td>${money(entry.qty)}</td>${cells('amount')}</tr><tr><th>Conversion Ratio</th><td></td>${cells('ratio')}</tr><tr><th>Converted MYR</th><td></td>${cells('converted')}</tr>`;
  };
  const rows=assembly.map((a,index)=>{
    const i=individual[index];
    if(a.recordedIncomplete&&i.recordedIncomplete)return sourceRows(a);
    if(a.recordedIncomplete)return sourceRows(i,'Individual');
    if(i.recordedIncomplete)return sourceRows(a,'Assembly');
    return a.qty===i.qty&&JSON.stringify(sourceValues(a))===JSON.stringify(sourceValues(i))
      ?sourceRows(a):sourceRows(a,'Assembly')+sourceRows(i,'Individual');
  }).join('');
  const total=list=>list.some(x=>num(x.calc?.finalPrice)==null||x.calc?.componentPricingError)?null:list.reduce((sum,x)=>sum+(num(x.calc?.finalPrice)??num(x.item.unitPrice)??0)*x.qty,0),assemblyTotal=bom?.total??total(assembly),individualTotal=total(individual),quote=num(input?.quote_unit_price??input?.unitPrice??input?.total_price??input?.total),firstSource=sourceOf(input?.items?.[0]||input),route=(input?.items||String(firstSource.pricing_mode||'').toLowerCase()==='assembly')?'Assembly':'Individual',reference=route==='Assembly'?assemblyTotal:individualTotal,difference=quote==null||reference==null?null:quote-reference,manual=input?.quote_price_manual===true||firstSource.manual_override===true||input?.manual_override===true;
  const contextMissing=(bom?.recorded?assembly:individual).some(x=>x.calc?.pricingContextMissing||num(x.calc?.finalPrice)==null||x.calc?.motorPricingError||x.calc?.componentPricingError),reconcile=quote==null?'':` · <b>Saved quotation price:</b> RM ${money(quote)} · <b>Comparison route:</b> ${route} · <b>Difference:</b> RM ${money(difference)}${Math.abs(difference)>.01?` <span class="cost-warning">${manual?'Manual override retained':'Discrepancy shown for review'}; the quotation was not changed.</span>`:''}`;
  body.innerHTML=`<div class="cost-audit-scroll"><table class="cost-audit-table"><thead><tr><th>Component</th><th>Qty</th>${CURRENCIES.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div><div class="cost-audit-summary"><b>${bom?.incompleteReason?"Assembly subtotal (incomplete)":"Assembly final"}:</b> RM ${money(assemblyTotal)} · <b>${bom?.incompleteReason?"Individual subtotal":"Individual final"}:</b> RM ${money(individualTotal)}${reconcile}</div>${bom?.incompleteReason?`<p class="muted">${esc(bom.incompleteReason)}</p>`:""}${bomPricingTable(bom)}${assembly.filter(x=>x.item.auditIdentityLine).map(x=>`<p class="muted">${esc(x.item.auditIdentityLine)}</p>`).join('')}${contextMissing?'<p class="cost-warning">'+esc([...new Set(individual.map(x=>x.calc?.brandMarginError||x.item.auditIssue||x.calc?.motorPricingError||x.calc?.componentPricingError||'Required source or pricing configuration is unavailable.'))].join(' '))+' Unavailable amounts are shown as dashes.</p>':''}${assembly.map((a,index)=>`<details ${index===0?'open':''}><summary>Calculation trail — ${esc(a.item.model||a.item.model_item||'Item')}</summary><div class="cost-audit-scroll"><table class="cost-trail"><thead><tr><th>Calculation / Rate</th><th>Assembly adjustment</th><th>Assembly running total</th><th>Individual adjustment</th><th>Individual running total</th></tr></thead><tbody>${trailRows(a,individual[index])}</tbody></table></div>${componentTrail(a,individual[index])}</details>`).join('')}<p class="muted">Pricing sources are compared independently. Pink cells identify the selected source. Adjustments and running totals are read-only.</p>${fuelComparisonTable(bom,quote,manual)}`;d.showModal()}
 function inferFamily(model){const match=String(model||'').toUpperCase().match(/^(KEYPLC|MANIFOLD|BASEPLATE|COUPLING|MOTOR|KV|ISO|BFI|BGF|BSW|ES|CR|CHC)/);return match?.[1]||'CHC'}
 function legacyProductItem(actions){const row=actions.closest('.product-model-row,tr,.card'),model=(row?.querySelector('[data-model]')?.dataset.model||row?.querySelector('h3,b,strong')?.textContent||'').trim(),family=inferFamily(model),pools=Object.values(window.KEYSUITE_SECURE_DATA||{}).filter(Array.isArray).flat(),product=pools.find(x=>String(x?.model||'').trim().toLowerCase()===model.toLowerCase());const source={product_family:family,product_id:product?.id||model,technical_model:model,model,material:product?.material||family,variant:product?.material||family,generation_code:product?.generation_code||'G2'};return {model,description:'Product pricing context',qty:1,pricingSource:source}}
 function productItem(actions){
 if(actions.closest('#productSo')){
   const model=actions.closest('.product-model-row')?.querySelector('h3')?.textContent||'';
   const product=window.KeySuiteSO?.findProduct(model),read=id=>document.getElementById(id)?.value;
   const material=read('soMaterial'),sealType=read('soSealType'),seal=read('soSeal'),elastomer=read('soElastomer');
   const price=product&&window.KeySuiteSO.findPrice(product.id,material,{sealType,seal,elastomer,auditOnly:true});
   return {model,description:product?window.KeySuiteSO.description(product,material,{sealType}):model,qty:1,
     pricingSource:price?window.KeySuitePricing.sourceSnapshot(price):{product_family:'SO',product_id:product?.id,
       material,seal_type:sealType,seal_material:seal,elastomer}};
 }
 const row=actions.closest('.product-model-row,tr,.card');
 let model=(row?.querySelector('h3,b,strong')?.textContent||'').trim();
 const page=actions.closest('.page')?.id;
 const sourceFamily=({productChc:'CHC',productBfi:'BFI',productBgf:'BGF',productEs:'ES',productCr:'CR',productKv:'KV',productBsw:'BSW',productIso:'ISO',productGws:'GWS',productKeyplc:'KEYPLC',productManifold:'MANIFOLD',productMotor:'MOTOR'})[page];
 const c4=row?.querySelector('[data-product-g1-view]'),c6=row?.querySelector('[data-product-view]');
 const g1=!!c4||row?.dataset.productGeneration==='G1';
 const brands=window.KeySuiteV391;
 const context=brands?.brandContext?.(brands.state?.selectedBrandId,sourceFamily||'CHC',
   document.getElementById('productMaterial')?.value,sourceFamily==='CHC'?(g1?'CHC_G1':'CHC_G2'):sourceFamily);
 const selling=String(context?.sellingSeries||context?.brandSeries||'');
 const technical=c4?.dataset.productG1View||c6?.dataset.productView||
   (selling&&sourceFamily&&model.toLowerCase().startsWith(selling.toLowerCase()+' ')?sourceFamily+model.slice(selling.length):model);
 if(sourceFamily==='CHC'&&context)model=brands.displayModelAlias(technical,context);
 const family=sourceFamily||inferFamily(technical);
 const pools=family==='CHC'?(g1?window.KEYSUITE_SECURE_DATA?.chcG1Products:window.KEYSUITE_SECURE_DATA?.products)||[]:Object.values(window.KEYSUITE_SECURE_DATA||{}).filter(Array.isArray).flat();
 const cleanModel=value=>String(value||'').replace(/^CHC[SN]\b/i,'CHC').replace(/^ISO\s+/i,'').trim().toLowerCase();const product=family==='ISO'?window.KeySuiteISO?.findProduct?.(technical):pools.find(p=>cleanModel(p.model)===cleanModel(technical));
 const es=window.KeySuiteProduct?.esProductChoices();
 const p={...product,family,model:technical,base_model:technical,quotation_model:model,product_id:product?.id,es_product_id:product?.id,generation_code:g1?'G1':'G2',keysuite_material:family==='ES'?es?.pricingMaterial:document.getElementById('productMaterial')?.value,sealType:es?.sealType,seal:family==='ES'?es?.pricingSeal:document.getElementById('productSeal')?.value,elastomer:family==='ES'?es?.elastomer:document.getElementById('productElastomer')?.value,bareShaft:document.getElementById('productBareShaft')?.checked===true};
 if(family==='CHC'){
   const rating=g1?window.KeySuiteCHCG1ProductData?.byModel?.(technical):window.KeySuiteCHCG2Data?.catalogue?.[technical];
   if(rating){p.motor_hp=rating.hp;p.motor_kw=rating.kw;p.pole=2;p.motor_efficiency_class=g1?'IE2':'IE3';}
   Object.assign(p,{keysuite_brand_id:context?.id,keysuite_product_group_code:g1?'CHC_G1':'CHC_G2'});
 }
 if(family==='CR'){p.keysuite_material=document.getElementById('crProductMaterial')?.value;p.seal=document.getElementById('crProductSeal')?.value;p.elastomer=document.getElementById('crProductElastomer')?.value;p.bareShaft=document.getElementById('crProductBareShaft')?.checked===true}
 if(family==='KV'){p.keysuite_material=document.getElementById('kvProductMaterial')?.value;p.seal=document.getElementById('kvProductSeal')?.value;p.elastomer=document.getElementById('kvProductElastomer')?.value;p.bareShaft=document.getElementById('kvProductBareShaft')?.checked===true}
 if(family==='BFI'){p.keysuite_material=document.getElementById('bfiProductMaterial')?.value;p.motor_phase=document.getElementById('bfiProductPhase')?.value;p.seal=document.getElementById('bfiProductSeal')?.value;p.elastomer=document.getElementById('bfiProductElastomer')?.value}
 if(family==='BSW'){p.base_model=technical.replace(/(?:TA|MA|T|M)$/,'');p.model=technical;p.motor_phase=document.getElementById('bswProductPhase')?.value||'3Ph';p.float_switch=document.getElementById('bswProductFloat')?.value==='Yes'}
 if(family==='ISO'){p.keysuite_material=document.getElementById('isoMaterial')?.value;p.seal=document.getElementById('isoSeal')?.value;p.elastomer=document.getElementById('isoElastomer')?.value;p.sealType=document.getElementById('isoSealType')?.value}
 return selectionItem(p);
}
 function chcAuditIdentity(p,model){
   const api=window.KeySuiteV391,group=String(p.keysuite_product_group_code||p.product_group_code||p.price_group_code||('CHC_'+(String(p.generation_code||'G2').toUpperCase()==='G1'?'G1':'G2'))),brandId=p.keysuite_brand_id||api?.state?.selectedBrandId;
   return api?.resolveChcIdentity?.(brandId,group,model,p.keysuite_material||p.material||p.variant||'')||null;
 }
 function selectionItem(p={}){const activeCustomer=window.KeySuiteApp?.getPricingCustomer?.()||window.KeySuiteApp?.getSelectedCustomer?.()||null;p={...p,customer:activeCustomer,auditOnly:true};const pricing=window.KeySuitePricing,family=String(p.family||p.product||p.keysuite_product_group_code||'CHC').toUpperCase(),model=/^CHC[SN]\b/i.test(p.quotation_model||p.display_model||p.model||'')?(p.quotation_model||p.display_model||p.model):(p.model||p.base_model||p.quotation_model);let found=null;try{if(!activeCustomer){}else if(family==='KV')found=pricing?.findKvPrice?.(model,{...p,material:p.keysuite_material,pricingMode:'quotation'});else if(family==='CR')found=pricing?.findCrPrice?.(p.base_model||model,{...p,material:p.keysuite_material,pricingMode:'quotation'});else if(family==='BFI')found=pricing?.findBfiPrice?.(model,p.motor_phase||'3Ph',{...p,pricingMode:'quotation'});else if(family==='BGF')found=pricing?.findBgfPrice?.(p.product_id||model,{...p,pricingMode:'quotation'});else if(family==='ES')found=pricing?.findEsPrice?.(p.es_product_id||p.product_id||model,p.keysuite_material||null,{...p,...window.KeySuiteComponents.pumpOptions(p),pricingMode:'quotation'});else if(family==='ISO')found=window.KeySuiteISO?.findPrice?.(p.iso_product_id||p.product_id||p.id||model,p.keysuite_material||p.material,{...p,...window.KeySuiteComponents.pumpOptions(p),pricingMode:'quotation'});else if(family==='GWS')found=pricing?.findGwsPrice?.(p.product_id||model,null,{...p,pricingMode:'quotation'});else if(family==='KEYPLC')found=pricing?.findKeyplcPrice?.(p.product_id||model,1,{...p,pricingMode:'quotation'});else if(family==='MOTOR')found=window.KeySuiteMotor?.findPrice?.(p.product_id||model,{...p,pricingMode:'quotation'});else if(family==='BSW')found=window.KeySuiteBSW?.findPrice?.(p.base_model||model,{...p,pricingMode:'quotation'});else found=pricing?.findPrice?.(family==='CHC'?(((p.chc_g1_motor||p.chc_g2_motor)&&p.base_model)||chcAuditIdentity(p,model)?.sourceModel||model):model,{...p,pricingMode:'quotation'})}catch(error){console.error('Costing lookup failed',family,model,error)}const auditCalc=found?.calc||pricing?.sourceCostOnly?.(family,p.product_id||p.es_product_id||p.id||model,p.keysuite_material||p.material||p.variant,{...p});return {model:p.quotation_model||p.display_model||model||'Selection',description:p.description||'',auditIdentityLine:family==='CHC'&&chcAuditIdentity(p,model)?`Selling: ${chcAuditIdentity(p,model).sellingModel} | Source: ${chcAuditIdentity(p,model).sourceModel} | Price Group: ${chcAuditIdentity(p,model).priceGroup.replace('_',' ')}`:'',auditIssue:found?'':(!activeCustomer?'No pricing customer selected.':!(window.KEYSUITE_SECURE_DATA?.categories||[]).some(c=>c.id===activeCustomer.pricingCategoryId)?'The selected customer has no available pricing category.':!(auditCalc?.availableCandidates||auditCalc?.candidates||[]).length?`No positive source price matched ${family} ${model} and its selected material/variant.`:`No complete ${family} calculation for ${model}. Category currencies enabled: ${((window.KEYSUITE_SECURE_DATA?.categories||[]).find(c=>c.id===activeCustomer.pricingCategoryId)?.productRules?.[family==='CHC'?(p.generation_code==='G1'?'CHC_G1':'CHC_G2'):family]?.currencies||[]).join(', ')||'none'}. Check enabled currencies and required motor/component records.`),qty:1,unitPrice:num(p.saved_quote_unit_price??p.quote_unit_price),auditCalc,pricingSource:found?pricing.sourceSnapshot(found):{product_family:family,product_id:p.product_id||p.es_product_id||p.id,technical_model:model,material:p.keysuite_material||p.material||p.variant,seal_type:p.sealType,seal_material:p.seal,elastomer:p.elastomer}}}
 function button(){const b=document.createElement('button');b.type='button';b.className='btn keysuite-cost-button';b.textContent='Cost';return b}
 function enhanceDocument(doc=document,frameWindow=null){if(!localAllowed())return;if(!doc.getElementById('ks33toolbar')){const l=doc.createElement('link');l.id='ks33toolbar';l.rel='stylesheet';l.href=new URL('v50033-actions.css',location.href).href;doc.head?.appendChild(l)}doc.querySelectorAll('.product-model-actions').forEach(actions=>{if(actions.querySelector('.keysuite-cost-button'))return;const b=button();b.onclick=()=>{const item=productItem(actions);open(item,item.model+' Costing Audit')};actions.prepend(b)});if(frameWindow){const pdf=[...doc.querySelectorAll('button')].find(b=>b.textContent.trim()==='PDF');if(pdf){const group=pdf.parentElement;group.classList.add('ks-unified-actions');let b=doc.querySelector('.keysuite-cost-button');if(!b)b=button();if(b.parentElement!==group)group.insertBefore(b,pdf);b.onclick=async()=>{const payload=frameWindow.__KEYSUITE_CURRENT_SELECTION?.()||{};if(String(payload.product||'').toUpperCase()==='HSC'){
      if(frameWindow.KeySuiteValidateSelectorDriver?.(payload))window.KeySuiteHSC?.route?.(payload,'cost');
      return;
    }const item=selectionItem(payload);if(payload.driver_type==='engine'){const family=String(payload.product||'').toUpperCase();
      const check=window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess;
      const brandId=payload.keysuite_brand_id||window.KeySuiteV40001?.defaultPricingBrand?.(family);
      const customer=window.KeySuiteApp?.getPricingCustomer?.();
      if(brandId&&check&&!await check(brandId,family,customer?.id)){alert('Your Brand / Series assignment and the selected customer’s Price Preference must both allow '+family+'.');return;}
      if(frameWindow.KeySuiteValidateSelectorDriver&&!frameWindow.KeySuiteValidateSelectorDriver(payload))return;const draft=window.KeySuiteEngine?.preview(payload,item);if(draft)return open(draft,'Selection Costing Audit',window.KeySuiteAssembly.auditBomPricing(draft));}return open(item,'Selection Costing Audit');};doc.querySelectorAll('.keysuite-cost-button').forEach(x=>{if(x!==b)x.remove()})}}}
 function enhance(){if(!localAllowed()){document.querySelectorAll('.keysuite-cost-button:not(#engineCost,[data-bsi-action],[data-bhi-action],[data-brh-action],[data-dp-action],[data-bdx-action],[data-horizontal-pump-action])').forEach(x=>x.remove());document.querySelectorAll('iframe').forEach(f=>{try{f.contentDocument?.querySelectorAll('.keysuite-cost-button').forEach(x=>x.remove())}catch(_){}});return}enhanceDocument();const top=document.querySelector('.assembly-top-actions');if(top&&!top.querySelector('.keysuite-cost-button')){const b=button();b.onclick=()=>{const builder=window.KeySuiteAssembly,draft=builder?.getCurrentDraft?.();open(draft||{},`${draft?.model_item||draft?.model||'System / Assembly'} Costing Audit`,draft?builder.auditBomPricing(draft):null)};top.prepend(b)}document.querySelectorAll('iframe').forEach(frame=>{if(!frame.dataset.ks33CostLoad){frame.dataset.ks33CostLoad='1';frame.addEventListener('load',()=>enhance())}try{if(frame.contentDocument)enhanceDocument(frame.contentDocument,frame.contentWindow)}catch(_){}})}
 function quotePayload(row){
  try{return JSON.parse(row.dataset.quoteItemPayload||'{}')}catch(_){return {}}
 }
 function auditNotice(title,message){
  const dialog=ensureDialog();
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('#costingAuditBody').textContent=message;
  dialog.showModal();
 }
 async function openQuoteAudit(row){
  if(!await authorized())return;
  const title=(row.querySelector('.item-model')?.value||'Quotation item')+' Costing Audit';
  const payload=quotePayload(row), reference=payload.costingRecord, client=window.KeySuiteAuth?.getClient?.();
  const account=()=>window.KeySuiteAuth?.getSession?.()?.user?.id;
  const owner=account();
  if(!reference||!client){
   auditNotice(title,payload.manualItem?'This manual item has no saved costing evidence.':'No saved Costing Audit is available for this item. Save new items to record their costing.');
   return;
  }
  try {
   const {data,error}=await client.rpc('keysuite_quote_item_cost_v50218',
    {p_id:reference.id,p_no:reference.no,p_index:reference.index});
   if(!row.isConnected||JSON.stringify(quotePayload(row).costingRecord)!==JSON.stringify(reference)||
      client!==window.KeySuiteAuth?.getClient?.()||owner!==account()||!localAllowed())return;
   if(error){auditNotice(title,'Saved costing is unavailable under your current permissions or database setup.');return;}
   if(!data?.item){auditNotice(title,'No historical costing evidence was recorded for this item.');return;}
   const saved=sourceOf(data.item),comparison=saved.fuel_comparison;
   const items=saved.assembly_items||data.item.pumpsetData?.bom;
   if(Array.isArray(items)&&items.length){
    const captured=Array.isArray(comparison?.details)&&comparison.shared;
    return open({items,recordedAudit:true,unitPrice:data.item.unitPrice,quote_price_manual:saved.assembly_price_manual},title,
      {rows:captured?comparison.details:[],total:captured?comparison.shared.final:null,
       fuelCharge:comparison?.configured,fuelComparison:captured?comparison:null,recorded:true,
       incompleteReason:captured?null:'This quotation has no saved BOM totals. Only captured component evidence is shown.',
       calculatedLeaves:saved.calculated_leaves||null});
   }
   return open({...data.item,qty:1,bsiRecordedCost:true,recordedAudit:true},title);
  }catch(_){if(row.isConnected)auditNotice(title,'The saved Costing Audit could not be retrieved.');}
 }
 function quotationAudits(){
  if(!localAllowed()){
   document.querySelectorAll('.quote-bom-cost').forEach(button=>button.remove());
   const dialog=document.getElementById('costingAuditDialog');
   if(dialog?.open)dialog.close();
   if(dialog)dialog.querySelector('#costingAuditBody').replaceChildren();
   return;
  }
  document.querySelectorAll('.quote-item').forEach(row=>{
   if(row.querySelector('.quote-bom-cost'))return;
   const clone=row.querySelector('.duplicate-quote-item');
   if(!clone)return;
   const cost=button();cost.classList.add('quote-bom-cost');
   cost.onclick=()=>openQuoteAudit(row);
   clone.before(cost);
  });
 }
 function enhanceAll(){enhance();quotationAudits()}
 const observer=new MutationObserver(enhanceAll);window.addEventListener('keysuite-permissions-changed',enhanceAll);document.addEventListener('DOMContentLoaded',()=>{enhanceAll();observer.observe(document.body,{subtree:true,childList:true})});window.KeySuiteCostingAudit={open,authorized,enhance:enhanceAll,selectionItem,productItem};
})();
