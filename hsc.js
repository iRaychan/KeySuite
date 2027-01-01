(() => {
  'use strict';
  const data=window.KeySuiteHscData, geometry=window.KeySuiteHscGeometry;
  // HSC V1.1, HSC Dimension rows 67–70. Commercial connection data only.
  for(const [name,suction,discharge] of [
    ['150-38',200,150],['200-30',250,200],['200-38',250,200],['250-30',300,250]
  ])data.products.push({id:'hsc-'+name,model:'HSC '+name,manualOnly:true,
    dimensions:{suction:'DN'+suction,discharge:'DN'+discharge},rarity:'many',usd:{}});
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const defaultMaterial='CI / SS / SS / MS';
  const customer=()=>window.KeySuiteApp.getPricingCustomer();
  const db=()=>window.KeySuiteAuth.getClient();
  const canMaintain=()=>window.KeySuitePermissions?.level?.('manage_price_list')==='full';
  const currencies=['USD','RMB','MYR'];
  const key=(id,material,currency)=>[id,material,currency].join('|');
  let overrides=new Map(), priceListReady=false,loadId=0;
  function source(product,material,currency){
    return overrides.get(key(product.id,material,currency))||{
      rarity:product.rarity,price:currency==='USD'?product.usd[material]:null
    };
  }
  function hasCataloguePrice(id,material){
    const product=geometry.pumpFor(id);
    return priceListReady&&!!product&&data.materials.includes(material)&&
      currencies.some(currency=>Number(source(product,material,currency).price)>0);
  }
  function hasSourcePrice(id,material){
    const product=geometry.pumpFor(id);
    if(!product||!data.materials.includes(material))return false;
    const book=priceListReady?Object.fromEntries(currencies.map(currency=>
      [currency,{[material]:source(product,material,currency).price}])):{};
    return window.KeySuitePricing.hasSourcePrice(book,material,'HSC',{stockProductId:product.id});
  }
  function brand(payload={}){
    const api=window.KeySuiteV40001;
    const id=payload.commercialIdentity?.brandId||payload.keysuite_selling_brand_id||payload.keysuite_brand_id||
      api?.defaultPricingBrand?.('HSC')||window.KeySuiteEngine.catalogueBrandId();
    return api?.brandContext?.(id,'HSC','','HSC')||{id,name:'B.G.Reich'};
  }
  function findPrice(id,material,options={}){
    const product=geometry.pumpFor(id),c=options.customer||customer();
    const category=options.category||window.KEYSUITE_SECURE_DATA?.categories?.find(row=>String(row.id)===String(c?.pricingCategoryId));
    if(!product||!data.materials.includes(material)||!c||!category||!priceListReady)return null;
    const book={},rarity={};
    for(const currency of currencies){
      const row=source(product,material,currency);
      book[currency]={[material]:row.price};
      rarity[currency]={[material]:row.rarity};
    }
    const calc=window.KeySuitePricing.calculatePrice(book,material,category,'HSC',{
      ...options,customer:c,stockProductId:product.id,stockVariant:material,
      v391_brand_id:options.v391_brand_id||brand().id,rarityBook:rarity,perCurrencyRarity:true
    });
    return calc?{product,customer:c,category,material,variant:material,calc,family:'HSC'}:null;
  }
  const dn=value=>String(value||'').split(' ')[0];
  function description(product,material,bare,identity,selection={}){
    const d=product.dimensions,packing=material.endsWith('GP');
    return [`${identity?.brand&&identity.brand!=='-'?identity.brand+' ':''}Horizontal Split Case Pump Model: ${identity?.model||product.model}`,
      `Suction & Discharge: ${dn(d.suction)} x ${dn(d.discharge)}`,
      `Pump Material: ${material.replace(/\s*\/\s*(?:MS|GP)$/i,'')} / ${packing?'Gland Packing':window.KeySuitePumpSealDescription.mechanicalSeal(selection.keysuite_seal,selection.keysuite_elastomer)}`,
      bare?'(Bare shaft pump only)':''].filter(Boolean).join('\n');
  }
  function makePump(payload,pricingMode){
    const product=geometry.pumpFor(payload.hsc_product_id||payload.model);
    if(!product)return null;
    const context=brand(payload);
    const commercialIdentity=payload.commercialIdentity||window.KeySuiteCommercialIdentity.resolve(context,product.model);
    const material=data.materials.includes(payload.keysuite_material)?payload.keysuite_material:defaultMaterial;
    const bare=payload.keysuite_bare_shaft!==false&&payload.driver_type!=='engine';
    const found=findPrice(product.id,material,{v391_brand_id:context.id,pricingMode});
    const cap=Number(payload.required_flow_m3h)>0&&Number(payload.required_head_m)>0?esSelectionCapacity(payload):null;
    const pumpData={...payload,commercialIdentity,model:product.model,product:'HSC',base_model:product.model,
      shaft_mm:product.dimensions.shaft_mm};
    const note=description(product,material,bare,commercialIdentity,payload);
    const item={commercialIdentity,model:commercialIdentity.model||product.model,description:note,
      qty:1,unit:bare?'unit':'set',productFamily:'HSC',assemblyLevel:'PUMPSET_COMPONENT',assemblySection:'pump',
      section:'pump',brandId:context.id,brand:commercialIdentity.brand,pumpData,...(cap||{}),
      unitPrice:found?.calc.finalPrice,pricingSource:{
        ...(found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'HSC',product_id:product.id,material,variant:material}),
        ...window.KeySuitePricing.assemblySellingBrand(context,'HSC')
      }};
    return {item,found,cap,bare,context};
  }
  async function route(payload,target){
    if(!payload)return;
    const product=geometry.pumpFor(payload.hsc_product_id||payload.model);
    if(product?.manualOnly&&(payload.driver_type==='engine'||payload.keysuite_bare_shaft===false)){
      return alert('Engineering and motor sizing data are unavailable. Select this model as a bare shaft pump.');
    }
    if(!window.KeySuiteApp.ensureQuotationPricingContext('price an HSC pump'))return;
    const customerId=customer()?.id, selectedBrand=brand(payload);
    if(!await window.KeySuiteManualPrice.check({productFamily:'HSC',brandId:selectedBrand.id},customerId)||
      customer()?.id!==customerId)return;
    const result=makePump(payload,payload.keysuite_bare_shaft!==false&&payload.driver_type!=='engine'&&target==='quotation'?'quotation':'assembly');
    if(!result)return;
    const {item,found,cap,bare,context}=result;
    const couplingMode=({'Tyre Coupling':'tyre','Pin & Bush Coupling':'pin_bush'})[payload.coupling_type]||'flexible';
    const issue=window.KeySuitePricing.quoteBlockReason(found?.calc);
    const audit=driver=>window.KeySuiteCostingAudit.open(driver?window.KeySuiteAssembly.previewEngineSet(item,driver,
      driver.engineData?'flexible':couplingMode):item,item.model+' Costing Audit');
    if(target==='cost'&&bare)return audit();
    if(issue&&(target!=='quotation'||bare||!window.KeySuiteManualPrice.isMissingCost(issue))){
      if(bare&&target==='quotation'&&window.KeySuiteManualPrice.isMissingCost(issue))
        return window.KeySuiteManualPrice.offer(item,issue);
      return alert(issue);
    }
    if(payload.driver_type==='engine'){
      if(target==='cost')return audit(window.KeySuiteEngine.makeItem(payload.engine_id,{batteryVoltage:payload.battery_voltage,associated_pump_brand_id:context.id}));
      return window.KeySuiteEngine.routeSet(item,payload,target,cap);
    }
    let motor=null;
    if(!bare){
      if(!payload.motor_model)return alert('No compatible Motor meets the calculated duty requirement.');
      const supply={voltage:payload.motor_voltage,phase:payload.motor_phase,frequency:payload.frequency_hz};
      const motorData={model:payload.motor_model,hp:payload.motor_hp,pole:payload.pole,efficiencyClass:payload.motor_efficiency_class,supply};
      const configured=window.KeySuiteMotor.configureAssemblyItem({qty:1,section:'motor',assemblySection:'motor',
        assemblyLevel:'PUMPSET_COMPONENT',motorData}, {...motorData,...supply,associated_pump_brand_id:context.id});
      if(!configured?.item)return alert(configured?.error||'Motor price unavailable.');
      motor=configured.item;
    }
    if(target==='cost')return audit(motor);
    if(target==='assembly')return window.KeySuiteAssembly.addItem(item,{type:'pumpset',section:'pump',
      replacePumpset:true,components:motor?[motor]:[],couplingMode});
    if(motor)return window.KeySuiteAssembly.quotePumpsetSelection([item,motor],{model:item.model,
      capacity:cap,pumpData:item.pumpData,couplingMode,qty:1});
    return window.KeySuiteManualPrice.quote(item,'');
  }
  const materialFamilies=[...new Set(data.materials.map(value=>value.slice(0,-5)))];
  const productMaterial=()=>$('hscMaterial').value+($('hscSealType').value==='Gland Packing'?' / GP':' / MS');
  const seriesSize=product=>geometry.dischargeSize(product.model);
  let selectedSeries;
  const curvesFor=product=>data.pumps.filter(p=>geometry.modelKey(p.model)===geometry.modelKey(product.model)&&
    new Set(p.flow_lps).size>=3&&p.flow_lps.every((value,index)=>Number.isFinite(value)&&(index===0||value>=p.flow_lps[index-1]))&&
    p.head_m?.length===p.flow_lps.length&&p.head_m.every(Number.isFinite)&&p.head_m.some(value=>value>0)&&
    p.impellers?.some(value=>Number.isFinite(value)&&value>0)&&Number(p.rpm)>0);
  let openingProductCurve=false;
  function openCurve(product,requestedPole){
    const speeds=[...new Set(curvesFor(product).map(curve=>curve.pole))].sort((a,b)=>a-b);
    if(!speeds.length)return;
    const pole=speeds.includes(requestedPole)?requestedPole:speeds[0];
    $('hscSelectorTitle').textContent='Product Curve · '+product.model;
    $('hscCurveActions').hidden=false;
    $('hscCurveSpeeds').innerHTML=speeds.map(speed=>`<button type="button" class="btn ${speed===pole?'':'secondary'}" data-hsc-curve-pole="${speed}" aria-pressed="${speed===pole}">${speed}P Curve</button>`).join(' ');
    $('hscCurveSpeeds').onclick=event=>{
      const speed=Number(event.target.closest('[data-hsc-curve-pole]')?.dataset.hscCurvePole);
      if(speeds.includes(speed)&&speed!==pole)openCurve(product,speed);
    };
    const frame=$('selectorHscFrame');
    const send=()=>frame.contentWindow.postMessage({type:'KEYSUITE_PRODUCT_MODEL',model:product.model,
      options:{pole,
      material:$('hscMaterial').value,sealType:$('hscSealType').value}},location.origin);
    const ready=typeof frame.contentWindow?.__KEYSUITE_CURRENT_SELECTION==='function';
    if(!ready)frame.addEventListener('load',send,{once:true});
    openingProductCurve=true;
    try{window.KeySuiteApp.showPage('selectorHsc');}finally{openingProductCurve=false;}
    if($('selectorHsc').classList.contains('active')&&frame.getAttribute('src')==='about:blank'){
      frame.src=frame.dataset.src;
    }else if(ready)send();
  }
  function renderProducts(){
    const filter=$('hscSearch').value.trim().toUpperCase(),material=productMaterial();
    const host=$('hscProducts'), list=$('hscSeries');
    const matches=data.products.filter(p=>p.model.includes(filter));
    const series=[...new Set(matches.map(seriesSize).filter(Number.isFinite))].sort((a,b)=>a-b);
    if(!series.includes(selectedSeries))selectedSeries=series[0];
    list.innerHTML=series.map(size=>`<button type="button" class="product-series-button ${size===selectedSeries?'active':''}" data-hsc-series="${size}">HSC ${size}</button>`).join('');
    list.onclick=event=>{
      const size=event.target.closest('[data-hsc-series]')?.dataset.hscSeries;
      if(size){selectedSeries=Number(size);renderProducts();}
    };
    const rows=matches.filter(p=>seriesSize(p)===selectedSeries);
    $('hscSeriesTitle').textContent=selectedSeries==null?'HSC Models':'HSC '+selectedSeries;
    $('hscCount').textContent=rows.length+' model'+(rows.length===1?'':'s');
    const actions=[['Cost','keysuite-cost-button'],['Curve','secondary'],['Assembly','action-assembly'],['Quote','action-quote']];
    host.innerHTML=rows.map(p=>`<div class="product-model-row"><h3>${esc(p.model)}</h3>
      <div class="product-model-actions">${actions.map(([action,style])=>
        action==='Curve'&&!curvesFor(p).length?'<span class="product-action-button hsc-curve-slot" aria-hidden="true"></span>':
        `<button type="button" class="btn product-action-button ${style}" data-action="${action}" data-id="${esc(p.id)}">${action}</button>`).join('')}</div></div>`).join('')||
      '<div class="product-empty">No matching HSC models.</div>';
    host.onclick=async event=>{
      const button=event.target.closest('[data-action]');
      if(!button||button.disabled)return;
      const product=geometry.pumpFor(button.dataset.id),action=button.dataset.action.toLowerCase();
      if(action==='curve')return openCurve(product);
      button.disabled=true;
      try{await route({hsc_product_id:product.id,keysuite_material:material,keysuite_bare_shaft:true},action==='quote'?'quotation':action);}
      finally{button.disabled=false;}
    };
  }
  function renderPrices(){
    const currency=$('hscCurrency').value,body=$('hscPriceRows'),grid=window.KeySuiteConfigurationPriceGrid;
    const query=$('hscPriceSearch').value.trim().toUpperCase(),stock=currency==='STOCK';
    const editable=canMaintain()&&priceListReady&&!stock;
    const rates=window.KEYSUITE_SECURE_DATA?.productMultipliers?.HSC||{};
    $('hscUsdRate').value=rates.USD??data.usdMultiplier;
    $('hscRmbRate').value=rates.RMB??window.KEYSUITE_SECURE_DATA?.rmb_multiplier??0.65;
    const materials=window.KeySuiteCatalogueOrder?.sort('HSC',data.materials)||data.materials;
    grid.headings(body.closest('table'),materials);
    body.innerHTML=data.products.filter(p=>p.model.includes(query)).map(p=>{
      const configurations=materials.map(material=>{
        const row=source(p,material,currency);
        const inventory=stock&&window.KeySuiteStockCost?.lookup('HSC',material,{stockProductId:p.id,stockVariant:material},brand().id);
        return grid.cells(p.model,material,currency,stock?inventory?.cost:row.price,row.rarity,editable,stock);
      });
      return `<tr data-id="${esc(p.id)}"><td><b>${esc(p.model)}</b></td><td>${stock?'':`<button class="btn icon-save-button" type="button" aria-label="Save ${esc(p.model)}" ${editable?'':'disabled'}>${grid.saveIcon}</button>`}</td>${configurations.join('')}</tr>`;
    }).join('');
    grid.bind($('hscPriceTopScroll'),$('hscPriceTableWrap'));
    body.onclick=async event=>{
      const button=event.target.closest('button');
      if(!button||button.disabled||!canMaintain()||!priceListReady)return;
      const product_id=button.closest('tr').dataset.id,generation=loadId;
      const status=$('hscPriceStatus'),icon=button.innerHTML;
      try{
        const tr=button.closest('tr');
        const rows=grid.read(tr).map(row=>({...row,product_id,currency}));
        if(!rows.length){status.textContent='No changes to save.';return;}
        button.disabled=true;
        button.textContent='…';
        const {error}=await db().from('ks_hsc_price_overrides').upsert(rows,{onConflict:'product_id,material,currency'});
        if(generation!==loadId)return;
        if(error)throw error;
        grid.commit(tr,rows);
        rows.forEach(row=>overrides.set(key(row.product_id,row.material,currency),row));
        status.textContent='HSC prices and rarity saved.';
      }catch(error){if(generation===loadId)status.textContent=error.message;}
      finally{button.disabled=!canMaintain();button.innerHTML=icon;}
    };
  }
  async function loadPriceOverrides(client){
    const pageSize=500, rows=[];
    for(let offset=0;;offset+=pageSize){
      const {data,error}=await client.from('ks_hsc_price_overrides')
        .select('product_id,material,currency,price,rarity')
        .order('product_id').order('material').order('currency')
        .range(offset,offset+pageSize-1);
      if(error)return {error};
      rows.push(...data);
      if(data.length<pageSize)return {data:rows};
    }
  }
  async function load(){
    const generation=++loadId,client=db();
    priceListReady=false;overrides.clear();
    if(!client)return;
    const [price,settings]=await Promise.all([
      loadPriceOverrides(client),
      client.from('ks_hsc_baseplate_costing').select('costing').eq('id','default').maybeSingle()
    ]);
    if(generation!==loadId)return;
    if(!price.error){
      overrides=new Map(price.data.map(row=>[key(row.product_id,row.material,row.currency),row]));
      priceListReady=true;
    }
    $('hscPriceStatus').textContent=price.error?.message||'';
    if(!settings.error)window.KeySuiteBaseplate.setHscCosting(settings.data?.costing);
    renderPrices();
  }
  $('hscMaterial').innerHTML=materialFamilies.map(m=>`<option>${esc(m)}</option>`).join('');
  $('hscMaterial').value=defaultMaterial.slice(0,-5);
  window.KeySuiteESConfigurationOrder?.mount($('hscMaterial'),$('hscSealType'),'HSC',data.materials);
  $('hscSearch').oninput=$('hscMaterial').onchange=$('hscSealType').onchange=renderProducts;
  $('hscPriceSearch').oninput=$('hscCurrency').onchange=renderPrices;
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>void load().catch(error=>{$('hscPriceStatus').textContent=error.message;}));
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{
    if(event.detail?.page==='productHSC'){
      $('hscSelectorTitle').textContent='Selector · HSC';
      $('hscCurveActions').hidden=true;
      renderProducts();
    }
    if(event.detail?.page==='hscPriceList')renderPrices();
    if(event.detail?.page==='selectorHsc'){
      const frame=$('selectorHscFrame');
      if(!openingProductCurve){
        $('hscSelectorTitle').textContent='Selector · HSC';
        $('hscCurveActions').hidden=true;
        frame.contentWindow?.postMessage({type:'KEYSUITE_HSC_SELECTION_MODE'},location.origin);
      }
      if(frame.getAttribute('src')==='about:blank')frame.src=frame.dataset.src;
    }
  });
  window.KeySuiteCatalogueOrder?.subscribe(()=>{
    const body=$('hscPriceRows');
    if(body?.querySelector('td[data-material]'))window.KeySuiteConfigurationPriceGrid.reorder(body,window.KeySuiteCatalogueOrder.sort('HSC',data.materials));
  });
  window.KeySuiteHSC={findPrice,hasCataloguePrice,hasSourcePrice,makePump,route,description,load};
})();
