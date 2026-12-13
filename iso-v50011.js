(() => {
 'use strict';
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let products=structuredClone(window.KEYSUITE_ISO_PRODUCTS||[]),available=false,selectedSeries='';
 const clean=v=>String(v||'').replace(/^ISO\s+/i,'').trim();
 const find=v=>products.find(p=>p.id===v||p.model.toLowerCase()===clean(v).toLowerCase());
 const natural=(a,b)=>String(a||'').localeCompare(String(b||''),undefined,{numeric:true,sensitivity:'base'});
 const seriesFromModel=model=>{const parts=clean(model).split('-').map(x=>x.trim()).filter(Boolean);return ['32','40','50','65','80','100','125','150','200','250','300'].includes(parts[1])?parts[1]:''};
 function description(p,material,o={}){
  const d=p.dimensions||{},sealType=o.sealType||(/\/\s*GP\s*$/i.test(material)?'Gland Packing':'Mechanical Seal');
  const flange=value=>String(value||'').replace(/\s+PN\s*\d+(?:\.\d+)?\b/gi,'').trim();
  const finish=sealType==='Mechanical Seal'?'Mech Seal':sealType;
  const materials=String(material||'').replace(/\s*\/\s*(?:MS|GP|Mech Seal|Gland Packing)\s*$/i,'');
  const bare=o.bareShaft!==false;
  return [`B.G.Reich ISO End Suction Pump Model: ${p.model}`,
   !bare?o.motorLine:'',
   !bare?o.couplingLine:'',
   d.suction&&d.discharge?`Suction x Discharge: ${flange(d.suction)} x ${flange(d.discharge)}`:'',
   `Pump Material: ${materials} / ${finish}`,
   bare?'(Bare shaft pump only)':''].filter(Boolean).join('\n');
 }
 function assemblyMode(payload){
  const type=String(payload.coupling_type||'').toLowerCase();
  return type.includes('tyre')?'tyre':type.includes('pin')?'pin_bush':'flexible';
 }
 function price(id,material,options={}){options={...options,...window.KeySuiteComponents.pumpOptions(options)};const product=find(id);if(!product)return null;const variant=product.variants.find(v=>v.material===material);if(!variant)return null;const data=window.KEYSUITE_SECURE_DATA||{},customer=options.customer||window.KeySuiteApp.getPricingCustomer(),supplied=options.category,category=supplied&&typeof supplied==='object'&&supplied.id&&supplied.productRules?supplied:(data.categories||[]).find(c=>c.id===customer?.pricingCategoryId);if(!category||!category.productRules?.ISO)return null;const book={USD:{[material]:variant.priceUsd},RMB:{[material]:variant.priceRmb},MYR:{[material]:variant.priceMyr}};const raw=window.KeySuitePricing.calculatePrice(book,material,category,'ISO',{...options,stockProductId:product.id,customer,category,rarity:variant.rarity||'many'}),calc=window.KeySuiteComponents.apply(raw,'ISO',product.model,{...options,material});return calc?{product,variant,material,calc,category,customer,family:'ISO',sourceExtra:{seal_type:options.sealType||(/\/\s*GP\s*$/i.test(material)?'Gland Packing':'Mechanical Seal'),seal_material:options.seal||'Car/Cer',elastomer:options.elastomer||'Viton'}}:null;}
 async function route(payload,target='quotation'){
  payload=window.KeySuiteCommercialIdentity?.captureSelection({...payload,family:'ISO'})||payload;
  if(!window.KeySuiteApp.ensureQuotationPricingContext('add an ISO pump'))return;
  const p=find(payload.base_model||payload.model);if(!p)return;
  const material=payload.keysuite_material||$('isoMaterial').value,sealType=payload.keysuite_seal_type||$('isoSealType').value,seal=payload.keysuite_seal||$('isoSeal').value,elastomer=payload.keysuite_elastomer||$('isoElastomer').value,bare=payload.keysuite_bare_shaft!==false;
  const found=price(p.id,material,{commercialIdentity:payload.commercialIdentity,sealType,seal,elastomer,pricingMode:target==='assembly'||!bare?'assembly':'quotation'});
  const capacity=payload.raw_flow_text===''||payload.raw_head_text===''?null:esSelectionCapacity(payload);
  const motorData={hp:payload.motor_hp,pole:payload.pole,efficiencyClass:payload.motor_efficiency_class,
   voltage:payload.motor_voltage,phase:payload.motor_phase,frequency:payload.motor_frequency_hz??payload.frequency_hz};
  const components=payload.assembly_components||[],mode=assemblyMode(payload);
  const completeAssembly=components.some(part=>part.type==='baseplate')&&components.some(part=>part.type==='coupling');
  const options={sealType,bareShaft:bare},withDuty=desc=>[capacity?capacityLine(capacity):'',desc].filter(Boolean).join('\n');
  const item={commercialIdentity:payload.commercialIdentity,model:payload.commercialIdentity?.model||'ISO '+p.model,description:withDuty(description(p,material,options)),qty:1,...(capacity||{}),pricingSource:{product_family:'ISO',product_id:p.id,material,seal_type:sealType,seal_material:seal,elastomer},productFamily:'ISO',pumpData:payload,assemblySection:'pump',section:'pump',assemblyLevel:'PUMPSET_COMPONENT'};
  const offer=reason=>window.KeySuiteManualPrice.offer({...item,unit:bare?'unit':'set',description:withDuty(description(p,material,{
   ...options,motorLine:window.KeySuiteMotor.assemblyMotorLine(motorData),
   couplingLine:completeAssembly?window.KeySuiteCoupling.assemblyDescription(mode):''
  }))},reason);
  if(payload.driver_type==='engine'){
    item.description=withDuty(description(p,material,{sealType,bareShaft:false}));
    if(found)Object.assign(item,{unitPrice:found.calc.finalPrice,pricingSource:window.KeySuitePricing.sourceSnapshot(found)});
    return window.KeySuiteEngine.routeSet(item,payload,target,capacity);
  }
  if(!found||window.KeySuitePricing.quoteBlockReason(found.calc))return offer(window.KeySuitePricing.quoteBlockReason(found?.calc));
  Object.assign(item,{unitPrice:found.calc.finalPrice,pricingSource:window.KeySuitePricing.sourceSnapshot(found)});
  let motor=null;
  if(!bare){const result=window.KeySuiteMotor.configureAssemblyItem({qty:1,motorData:{...motorData,supply:{voltage:motorData.voltage,phase:motorData.phase,frequency:motorData.frequency}},assemblySection:'motor',section:'motor',assemblyLevel:'PUMPSET_COMPONENT'},motorData);if(result?.error||!result?.item)return offer(result?.error||'Motor price unavailable');motor=result.item;}
  if(target==='assembly'){await window.KeySuiteAssembly.addItem(item,{type:'pumpset',section:'pump',replacePumpset:true,couplingMode:mode});if(motor)await window.KeySuiteAssembly.addItem(motor,{type:'pumpset',section:'motor'});return;}
  if(motor)return window.KeySuiteAssembly.quotePumpsetSelection([item,motor],{model:item.model,capacity,couplingMode:mode,qty:1});
  const row=window.KeySuiteApp.addExternalQuoteItem(item);if(row)window.KeySuiteApp.showPage('quotation');return row;
 }
 const order=window.KeySuiteCatalogueOrder;
 const commercialModel=model=>order.modelName('ISO',model);
 const matchModel=(model,query)=>commercialModel(model).toLowerCase().includes(query);
 function render(){const host=$('isoProducts'),seriesHost=$('isoProductSeriesList');if(!host||!seriesHost)return;const query=String($('isoSearch').value||'').toLowerCase(),material=$('isoMaterial').value,series=[...new Set(products.map(p=>seriesFromModel(p.model)).filter(Boolean))].sort(natural);if(!selectedSeries||!series.includes(selectedSeries))selectedSeries=series[0]||'';seriesHost.innerHTML=series.map(name=>`<button class="product-series-button ${name===selectedSeries?'active':''}" type="button" data-iso-series="${esc(name)}">ISO ${esc(name)}</button>`).join('');seriesHost.querySelectorAll('[data-iso-series]').forEach(button=>button.onclick=()=>{selectedSeries=button.dataset.isoSeries;render()});const shown=products.filter(p=>seriesFromModel(p.model)===selectedSeries&&(!query||matchModel(p.model,query))).sort((a,b)=>natural(a.model,b.model));const title=$('isoProductSeriesTitle'),count=$('isoProductCount');if(title)title.textContent=`ISO ${selectedSeries} Models`;if(count)count.textContent=`${shown.length} model${shown.length===1?'':'s'}`;host.innerHTML=shown.map(p=>{const technical=(window.ISO_SELECTOR_DB?.pumps||[]).filter(x=>x.model===p.model).sort((a,b)=>Number(a.pole||0)-Number(b.pole||0)),curve=technical[0],variant=p.variants.find(v=>v.material===material),actions=`${curve?`<button class="btn secondary product-action-button" data-curve="${esc(curve.id)}">Curve</button>`:''}<button class="btn action-assembly product-action-button" data-assembly="${esc(p.id)}">Assembly</button><button class="btn action-quote product-action-button" data-quote="${esc(p.id)}">${variant?'Quote':'Manual quote'}</button>`;return `<div class="product-model-row"><h3>${esc(commercialModel(p.model))}</h3><div class="product-model-actions ${curve?'':'product-no-curve-actions'}">${actions}</div></div>`}).join('')||'<div class="product-empty">No matching ISO models in this series.</div>';
 host.querySelectorAll('[data-curve]').forEach(b=>b.onclick=()=>openProductCurve(window.ISO_SELECTOR_DB.pumps.find(p=>p.id===b.dataset.curve)));
 for(const type of ['assembly','quote'])host.querySelectorAll(`[data-${type}]`).forEach(b=>b.onclick=()=>route({model:find(b.dataset[type]).model,keysuite_bare_shaft:true},type==='quote'?'quotation':type));
 renderPrices();}
 function renderPrices(){const body=$('isoPriceRows');if(!body)return;const currency=$('isoPriceCurrency')?.value||'USD',priceKey={USD:'priceUsd',RMB:'priceRmb',MYR:'priceMyr'}[currency],owner=String(window.KEYSUITE_ACCESS?.role||'').toLowerCase()==='owner',query=String($('isoPriceSearch')?.value||'').trim().toLowerCase(),oldSelection=new Map([...body.querySelectorAll('tr[data-id]')].map(row=>[row.dataset.id,row.querySelector('[data-iso-material]')?.value]));
  const shown=products.filter(p=>!query||matchModel(p.model,query));body.innerHTML=shown.map(p=>{const selected=p.variants.find(v=>v.material===oldSelection.get(p.id))||p.variants.find(v=>v.material===$('isoMaterial')?.value)||p.variants[0],options=order.sort('ISO',p.variants,v=>v.material).map(v=>`<option value="${esc(v.material)}" ${v===selected?'selected':''}>${esc(v.material)}</option>`).join('');return `<tr data-id="${esc(p.id)}"><td><b>${esc(commercialModel(p.model))}</b></td><td><select data-iso-rarity aria-label="${esc(p.model)} rarity">${['common','many','rare','fixed'].map(r=>`<option value="${r}" ${r===(selected?.rarity||p.rarity)?'selected':''}>${r[0].toUpperCase()+r.slice(1)}</option>`).join('')}</select></td><td><select data-iso-material aria-label="${esc(p.model)} material">${options}</select></td><td><div class="currency-price-input"><span>${esc(currency)}</span><input data-iso-price type="number" min="0" step="0.01" aria-label="${esc(p.model+' '+currency+' price')}" value="${selected?.[priceKey]??''}"></div></td><td><button class="btn" type="button" data-save-iso-row>Save</button></td></tr>`}).join('')||'<tr><td colspan="5" class="muted">No matching ISO models.</td></tr>';
  const count=$('isoPriceListCount');if(count)count.textContent=`Showing ${shown.length.toLocaleString('en-MY')} of ${products.length.toLocaleString('en-MY')} ISO models · ${products.reduce((n,p)=>n+p.variants.length,0).toLocaleString('en-MY')} material variations`;body.querySelectorAll('[data-iso-material]').forEach(select=>select.onchange=()=>{const p=find(select.closest('tr').dataset.id),v=p?.variants.find(x=>x.material===select.value),row=select.closest('tr');row.querySelector('[data-iso-rarity]').value=v?.rarity||p?.rarity||'many';row.querySelector('[data-iso-price]').value=v?.[priceKey]??''});body.querySelectorAll('[data-save-iso-row]').forEach(button=>{button.style.display=owner?'':'none';button.disabled=!owner||!available;button.onclick=()=>saveIsoRow(button)});body.querySelectorAll('input,select').forEach(control=>control.disabled=!owner||!available);
 }
 async function saveIsoRow(button){const row=button.closest('tr'),p=find(row?.dataset.id),v=p?.variants.find(x=>x.material===row.querySelector('[data-iso-material]')?.value),currency=$('isoPriceCurrency')?.value||'USD',priceKey={USD:'priceUsd',RMB:'priceRmb',MYR:'priceMyr'}[currency],dbKey={USD:'price_usd',RMB:'price_rmb',MYR:'price_myr'}[currency],input=row.querySelector('[data-iso-price]'),priceValue=input?.value===''?null:Number(input?.value),rarity=row.querySelector('[data-iso-rarity]')?.value;if(!p||!v||!input?.checkValidity())return input?.reportValidity();const record={product_id:p.id,material:v.material,rarity,price_usd:v.priceUsd??null,price_rmb:v.priceRmb??null,price_myr:v.priceMyr??null};record[dbKey]=priceValue;button.disabled=true;try{const {data,error}=await window.KeySuiteAuth.getClient().from('ks_iso_price_overrides_v50011').upsert(record).select();if(error)throw error;if(data?.length!==1)throw Error('Price not saved');v[priceKey]=priceValue;v.rarity=rarity;window.KeySuitePricing.refreshQuotePrices();button.textContent='Saved';}catch(e){const message=$('isoPriceListMessage');if(message){message.textContent=e.message||String(e);message.className='auth-message show error'}else alert(e.message)}finally{button.disabled=false}}
 async function init(){products=structuredClone(window.KEYSUITE_ISO_PRODUCTS);available=false;try{const {data,error}=await window.KeySuiteAuth.getClient().from('ks_iso_price_overrides_v50011').select('*');if(error)throw error;available=true;for(const r of data||[]){const v=find(r.product_id)?.variants.find(v=>v.material===r.material);if(v)Object.assign(v,{priceUsd:r.price_usd,priceRmb:r.price_rmb,priceMyr:r.price_myr,rarity:r.rarity});}}catch(e){console.info('ISO price edits are unavailable:',e.message);}render();renderPrices();}
 function openProductCurve(pump){if(!pump)return;const frame=$('productIsoSelectorFrame'),host=$('productCurveHost'),dialog=$('productCurveDialog');if(!frame||!host||!dialog)return;if(frame.src==='about:blank'||!frame.src)frame.src=frame.dataset.src;if(frame.parentNode!==host)host.appendChild(frame);document.querySelectorAll('#productCurveHost>iframe').forEach(other=>{other.style.display=other===frame?'block':'none';other.dataset.active=other===frame?'1':'0'});$('productCurveTitle').textContent=`ISO ${pump.model} Curve`;$('productCurveTitle').dataset.v393MasterText=`ISO ${pump.model} Curve`;const message={type:'KEYSUITE_PRODUCT_MODEL',model:pump.model,pole:pump.pole,options:{pole:pump.pole,material:$('isoMaterial').value,sealType:$('isoSealType').value,sealMaterial:$('isoSeal').value,elastomer:$('isoElastomer').value}};const send=()=>frame.contentWindow?.postMessage(message,location.origin);frame.addEventListener('load',()=>setTimeout(send,0),{once:true});dialog.showModal();setTimeout(send,80);}
 function syncSealType(){const packing=$('isoSealType')?.value==='Gland Packing';if($('isoSeal')){$('isoSeal').disabled=packing;if(packing)$('isoSeal').value='Graphite';else if($('isoSeal').value==='Graphite')$('isoSeal').value='Carbon Ceramic'}}
 function bind(){const materials=[...new Set(products.flatMap(p=>p.variants.map(v=>v.material)))];$('isoMaterial').innerHTML=materials.map(x=>`<option>${esc(x)}</option>`).join('');$('isoMaterial').value='CI / SS / SS / MS';syncOrder();$('isoSearch').oninput=render;$('isoMaterial').onchange=()=>{
  const suffix=$('isoMaterial').value.match(/ \/ (MS|GP)$/);
  if(suffix)$('isoSealType').value=suffix[1]==='GP'?'Gland Packing':'Mechanical Seal';
  syncSealType();render();
 };$('isoSealType').addEventListener('change',()=>{
  const material=$('isoMaterial'),suffix=$('isoSealType').value==='Gland Packing'?'GP':'MS';
  const next=material.value.replace(/ \/ (MS|GP)$/,' / '+suffix);
  if([...material.options].some(option=>option.value===next))material.value=next;
  syncSealType();render();
 });syncSealType();$('isoPriceSearch')?.addEventListener('input',renderPrices);const currency=$('isoPriceCurrency');if(currency){currency.value=localStorage.getItem('ks_iso_price_currency')||'USD';currency.addEventListener('change',()=>{localStorage.setItem('ks_iso_price_currency',currency.value);renderPrices()})}render();renderPrices();}
 function syncOrder(){
  order.sortSelect($('isoMaterial'),'ISO');
  document.querySelectorAll('#isoPriceRows [data-iso-material]').forEach(select=>order.sortSelect(select,'ISO'));
 }
 order.subscribe(syncOrder);
 window.KeySuiteISO={init,route,findPrice:price,findProduct:find,description,render,renderPrices};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
