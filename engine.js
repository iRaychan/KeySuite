(() => {
  'use strict';
  const catalogue=window.KeySuiteEngineCatalogue;
  const $=id=>document.getElementById(id);
  const currencies=['USD','RMB','MYR'];
  const rarities=['many','common','rare','fixed'];
  const sizes=['S','M','L','XL','XXL'];
  const money=new Intl.NumberFormat('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const secure=()=>window.KEYSUITE_SECURE_DATA||{};
  const customer=()=>window.KeySuiteApp?.getPricingCustomer?.();
  const permission=key=>window.KeySuitePermissions?.can?.(key);
  const editable=()=>loaded&&window.KEYSUITE_ACCESS?.role==='owner'&&
    window.KeySuitePermissions?.level?.('manage_price_list','owner')==='full';
  const client=()=>window.KeySuiteAuth?.getClient?.();
  const priceKey=(id,currency)=>id+':'+currency;
  let prices=new Map(), tanks=new Map(), specs=new Map(), loaded=false, request=0, loadError='', sessionData=null;
  let tankEditing=false, tankSaving=false, tankHold;
  const tankChanges=new Map();

  function model(id) {
    const row=catalogue.find(id);
    return row ? {...row,...specs.get(row.id)} : null;
  }

  function brandContext() {
    const api=window.KeySuiteV40001||window.KeySuiteV391;
    const master=api?.state?.brands?.find(row=>/^b\.g\.reich$/i.test(row.brand_name));
    const id=api?.state?.selectedFamily==='ENGINE'?api.state.selectedBrandId:master?.id;
    return id?api.brandContext?.(id,'ENGINE','','ENGINE'):null;
  }

  function catalogueBrandId() {
    const api=window.KeySuiteV40001||window.KeySuiteV391;
    return api?.state?.brands?.find(row=>/^b\.g\.reich$/i.test(row.brand_name))?.id||'';
  }

  function findPrice(id,options={}) {
    if(sessionData!==window.KEYSUITE_SECURE_DATA)return null;
    const product=model(id), c=options.customer||customer();
    const category=options.category||secure().categories?.find(row=>String(row.id)===String(c?.pricingCategoryId));
    if(!product||!c||!category)return null;
    const book={},rarityBook={};
    for(const currency of currencies) {
      const row=prices.get(priceKey(product.id,currency));
      book[currency]={ENGINE:row?.price??null};
      rarityBook[currency]={ENGINE:row?.rarity||prices.get(priceKey(product.id,'USD'))?.rarity||'many'};
    }
    const calc=window.KeySuitePricing?.calculatePrice(book,'ENGINE',category,'ENGINE',{
      ...options,customer:c,stockProductId:product.id,stockVariant:'SKU',rarityBook,perCurrencyRarity:true,
      useSelectedBrand:false,v391_brand_id:options.v391_brand_id??brandContext()?.id
    });
    return calc?{product,customer:c,category,calc,material:'ENGINE',variant:'ENGINE',family:'ENGINE'}:null;
  }

  function makeItem(id,{standalone=false,customer:c,category,v391_brand_id,associated_pump_brand_id}={}) {
    const engine=model(id);
    if(!engine)return null;
    const context=brandContext(), identity=standalone&&context?
      window.KeySuiteCommercialIdentity?.resolve(context,engine.model):null;
    const name=identity?.brand??'B.G.Reich';
    const sellingBrandId=v391_brand_id||identity?.brandId||catalogueBrandId();
    const found=findPrice(id,{customer:c,category,v391_brand_id:sellingBrandId,associated_pump_brand_id,
      pricingMode:standalone?'quotation':'assembly'});
    const problem=window.KeySuitePricing.quoteBlockReason(found?.calc);
    return {
      model:identity?.model??engine.model,bomDescription:engine.model,commercialIdentity:identity,
      description:standalone?catalogue.description(engine,name):'c/w\t'+catalogue.description(engine),
      qty:1,unit:'unit',unitPrice:problem?null:found.calc.finalPrice,componentQuote:standalone,
      productFamily:'ENGINE',assemblySection:'motor',assemblyLevel:'PUMPSET_COMPONENT',section:'motor',
      engineData:{...engine},pricingSource:{
        ...(found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'ENGINE',product_id:engine.id}),
        ...(sellingBrandId?{v391_brand_id:sellingBrandId}:{}),
        ...(associated_pump_brand_id?{associated_pump_brand_id}:{}),
        engine_model:engine.model,engine_rpm:engine.rpm,engine_hp:engine.hp
      }
    };
  }

  function pumpFamily(item) {
    return String(item?.pumpData?.product||item?.pumpData?.family||item?.productFamily||
      item?.pricingSource?.product_family||'').toUpperCase();
  }

  function baseplateGeometry(pump, engine) {
    const family=pumpFamily(pump), p=pump.pumpData||{};
    const lookup=window.KeySuiteMotorBaseplateV40205;
    const technicalModel=p.base_model||p.model||p.quotation_model||pump.model;
    const dims=family==='ES'?lookup?.lookupEsPump?.(technicalModel):
      family==='ISO'?lookup?.lookupIsoPump?.(technicalModel):null;
    return {...catalogue.baseplate(engine,dims),family};
  }

  function baseplateConfig(pump, engine, {pricingMode='assembly',overrides={},tankSizeOverride,customer}={}) {
    const result=baseplateGeometry(pump,engine),family=result.family;
    if(result.error)return {...result,family};
    const manual=Object.fromEntries(['frame','cChannel','L3','W1','l3Members','w1Members','drillingQty','boltNutQty']
      .filter(key=>overrides[key]!=null).map(key=>[key,overrides[key]]));
    const config={...result,...manual,family,engineProductId:engine.id,
      tankSizeOverride:engine.cooling==='Water Cooled'&&sizes.includes(tankSizeOverride)?tankSizeOverride:null};
    const tankSize=engine.cooling==='Water Cooled'?config.tankSizeOverride||engine.tankSize:null;
    const tankPrice=getTankPrice(engine.id,config.tankSizeOverride);
    const fabrication=window.KeySuiteBaseplate.calculateCost(config);
    const found=window.KeySuitePricing.findBaseplatePrice(config,{pricingMode,customer});
    const tankIssue=tankPrice==null?(tankSize?`Configure the price for Tank ${tankSize}.`:'Select a Tank Size for this Engine.'):'';
    const error=[fabrication.available?'':fabrication.message||'Baseplate fabrication costing is unavailable.',
      tankIssue, found?window.KeySuitePricing.quoteBlockReason(found.calc):
        fabrication.available?'Baseplate selling price is unavailable.':''].filter(Boolean).join(' ');
    return {...config,tankSize,tankRequired:engine.cooling==='Water Cooled',tankPrice,
      fabricationCost:fabrication.available?fabrication.total:null,found,error,
      estimatedWeightUnavailable:result.weightKg==null};
  }

  function getTankPrice(id, override) {
    const engine=model(id);
    if(engine?.cooling==='Air Cooled')return 0;
    if(!engine||!loaded||sessionData!==window.KEYSUITE_SECURE_DATA)return null;
    const size=sizes.includes(override)?override:engine.tankSize, value=tanks.get(size);
    return size&&value!=null&&Number.isFinite(Number(value))?Number(value):null;
  }

  async function routeSet(pump,payload,route,capacity) {
    const driver=makeItem(payload.engine_id,{associated_pump_brand_id:pump.brandId||
      pump.pricingSource?.v391_brand_id||payload.keysuite_brand_id});
    if(!driver||!catalogue.compatible(payload.pole).some(row=>row.id===driver.engineData.id))
      return alert('Select a compatible Engine for this pump speed.');
    if(payload.engine_undersized||payload.engine_meets_duty===false)
      return alert('The selected Engine and pump setting must meet the duty and shaft limits before routing.');
    if(route==='assembly')return window.KeySuiteAssembly.addItem(pump,{type:'pumpset',section:'pump',
      replacePumpset:true,components:[driver],couplingMode:'flexible'});
    return window.KeySuiteAssembly.quotePumpsetSelection([pump,driver],{model:pump.model,capacity,
      couplingMode:'flexible',pumpData:pump.pumpData});
  }

  function preview(payload,item) {
    const family=String(payload.product||'').toUpperCase(), c=customer();
    const options={customer:c,pricingMode:'assembly',keysuite_brand_id:payload.keysuite_brand_id,
      sealType:payload.keysuite_seal_type,seal:payload.keysuite_seal,elastomer:payload.keysuite_elastomer};
    const priced=family==='ISO'?window.KeySuiteISO?.findPrice(payload.iso_product_id,payload.keysuite_material,options):
      window.KeySuitePricing.findEsPrice(payload.es_product_id,payload.keysuite_material,options);
    const driver=makeItem(payload.engine_id,{associated_pump_brand_id:payload.keysuite_brand_id});
    if(!driver)return null;
    const pump={...item,section:'pump',pumpData:payload,productFamily:family,
      unitPrice:priced?.calc?.finalPrice,pricingSource:priced?window.KeySuitePricing.sourceSnapshot(priced):item.pricingSource};
    return window.KeySuiteAssembly.previewEngineSet(pump,driver);
  }

  function selected() {return model($('engineProductModel')?.value);}
  function renderProduct() {
    const cooling=$('engineCooling').value,rpm=$('engineRpm'),pick=$('engineProductModel');
    const oldSpeed=Number(rpm.value),oldModel=pick.value;
    const speeds=[...new Set(catalogue.models.filter(row=>row.cooling===cooling).map(row=>row.rpm))];
    rpm.innerHTML=speeds.map(speed=>`<option value="${speed}">${speed} rpm</option>`).join('');
    if(speeds.includes(oldSpeed))rpm.value=oldSpeed;
    pick.innerHTML=catalogue.models.filter(row=>row.cooling===cooling&&row.rpm===Number(rpm.value))
      .map(row=>`<option value="${row.id}">${escape(row.model)} · ${row.hp} HP</option>`).join('');
    if([...pick.options].some(option=>option.value===oldModel))pick.value=oldModel;
    const engine=selected(),c=customer();
    $('engineSelectedModel').textContent=engine?.model??'—';
    $('engineSelectedDescription').textContent=engine?catalogue.description(engine):'—';
    $('engineSpecs').textContent=engine?
      `${engine.lengthMm} × ${engine.widthMm} mm · Weight ${engine.weightKg==null?'unavailable':engine.weightKg+' kg'}`:'';
    $('engineNotice').textContent=loadError||(c?`Pricing customer: ${c.company||c.company_name||''}`:
      'Select a quotation customer with a Pricing Category before pricing an Engine.');
    $('engineCost').hidden=!permission('view_costing_breakdown');
  }

  function priceField(label, value, currency, disabled=!editable()) {
    const positive=Number(value)>0;
    return `<div class="currency-price-input ${positive?'ks-positive-price-wrap':''}"><span>${currency}</span>
      <input class="${positive?'ks-positive-price':''}" data-engine-price inputmode="decimal" aria-label="${escape(label)}"
        placeholder="Unavailable" value="${value==null?'':money.format(value)}" ${disabled?'readonly':''}></div>`;
  }
  function parsePrice(input) {
    const text=input.value.trim();
    if(!text)return null;
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text))throw new Error('Enter a non-negative price with up to two decimal places.');
    return Number(text.replaceAll(',',''));
  }
  function bindInputs(host) {
    for(const input of host.querySelectorAll('[data-engine-price]')) {
      input.oninput=()=>{
        let positive=false;try{positive=parsePrice(input)>0;}catch{}
        input.classList.toggle('ks-positive-price',positive);
        input.parentElement.classList.toggle('ks-positive-price-wrap',positive);
      };
      input.onblur=()=>{try{const value=parsePrice(input);input.value=value==null?'':money.format(value);}catch{}};
    }
  }

  async function save(button,status,table,row,onConflict,update) {
    if(!editable())return;
    button.disabled=true;
    try {
      const data=row();
      const {error}=await client().from(table).upsert(data,{onConflict});
      if(error)throw error;
      update(data);
      status.textContent='Saved.';
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=!editable();}
  }

  const saveIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg>';
  const saveButton=label=>`<button class="btn icon-save-button" type="button" data-engine-save aria-label="Save ${escape(label)}" ${editable()?'':'disabled'}>${saveIcon}</button>`;
  function renderPrices() {
    const currency=$('enginePriceCurrency').value, body=$('enginePriceRows'), status=$('enginePriceMessage');
    const filter=$('enginePriceCooling').value, stock=currency==='STOCK';
    status.textContent=loadError;
    $('engineRates').hidden=stock||currency==='MYR';
    $('engineRateValue').value=secure().productMultipliers?.ENGINE?.[currency]??'';
    $('engineRateSave').disabled=!editable();
    body.innerHTML=catalogue.models.filter(row=>!filter||row.cooling===filter).map(spec=>{
      const row=model(spec.id), price=prices.get(priceKey(row.id,currency));
      const rarity=price?.rarity||prices.get(priceKey(row.id,'USD'))?.rarity||'many';
      const stockRow=stock?window.KeySuiteStockCost?.lookup('ENGINE','SKU',{stockProductId:row.id,stockVariant:'SKU'}):null;
      return `<tr data-id="${row.id}"><td>${escape(row.model)}</td><td>${escape(catalogue.description(row))}</td>
        <td>${row.lengthMm} × ${row.widthMm}</td><td>${row.weightKg??'—'}</td><td>${row.tankSize??'—'}</td>
        <td><select data-engine-rarity ${editable()&&!stock?'':'disabled'}>${rarities.map(value=>
          `<option value="${value}" ${value===rarity?'selected':''}>${value[0].toUpperCase()+value.slice(1)}</option>`).join('')}</select></td>
        <td>${stock?(stockRow?'MYR '+money.format(stockRow.cost):'Unavailable'):priceField(row.model,price?.price,currency)}</td>
        <td class="pricelist-row-actions">${stock?'':saveButton(row.model)}</td></tr>`;
    }).join('');
    bindInputs(body);
    for(const button of body.querySelectorAll('[data-engine-save]'))button.onclick=()=>{
      const tr=button.closest('tr');
      return save(button,status,'ks_engine_prices',()=>({product_id:tr.dataset.id,currency,
        price:parsePrice(tr.querySelector('input')),rarity:tr.querySelector('select').value}),
      'product_id,currency',row=>prices.set(priceKey(row.product_id,currency),row));
    };
  }

  function renderTanks() {
    const body=$('engineTankPriceRows'),unlock=$('engineTankUnlock'),saveButton=$('engineTankSave');
    const unlocked=editable()&&tankEditing&&!tankSaving;
    unlock.disabled=!editable()||tankEditing||tankSaving;
    unlock.textContent=tankEditing?'Editing Enabled':'Hold 3s to Edit';
    saveButton.disabled=!unlocked||!tankChanges.size;
    body.innerHTML=sizes.map(size=>`<tr data-size="${size}"><td>${size}</td>
      <td>${priceField('Tank '+size,tanks.get(size),'RM',!unlocked)}</td></tr>`).join('');
    bindInputs(body);
    for(const input of body.querySelectorAll('[data-engine-price]')){
      const size=input.closest('tr').dataset.size, highlight=input.oninput;
      if(tankChanges.has(size))input.value=tankChanges.get(size);
      highlight();
      input.oninput=()=>{
        highlight();
        tankChanges.set(size,input.value);
        saveButton.disabled=!unlocked;
      };
    }
  }
  function stopTankHold(){
    clearTimeout(tankHold);
    $('engineTankUnlock').classList.remove('holding');
  }
  function startTankHold(event){
    if(!editable()||tankEditing||tankSaving||event.repeat)return;
    if(event.type==='pointerdown'&&event.button!==0)return;
    if(event.type==='keydown'&&![' ','Enter'].includes(event.key))return;
    event.preventDefault();
    stopTankHold();
    const unlock=$('engineTankUnlock');
    if(event.type==='pointerdown')unlock.setPointerCapture?.(event.pointerId);
    unlock.classList.add('holding');
    tankHold=setTimeout(()=>{
      stopTankHold();
      tankEditing=editable();
      renderTanks();
    },3000);
  }
  async function saveTanks(){
    if(!editable()||!tankEditing||tankSaving||!tankChanges.size)return;
    const status=$('engineTankStatus'), generation=request;
    try{
      const rows=[...tankChanges].map(([tank_size,value])=>({tank_size,price:parsePrice({value})}));
      tankSaving=true;
      renderTanks();
      const {error}=await client().from('ks_baseplate_tank_prices').upsert(rows,{onConflict:'tank_size'});
      if(generation!==request)return;
      if(error)throw error;
      for(const row of rows)tanks.set(row.tank_size,row.price);
      tankChanges.clear();
      tankEditing=false;
      status.textContent='Tank costing saved.';
      window.dispatchEvent(new CustomEvent('keysuite-baseplate-costing-changed'));
    }catch(error){if(generation===request)status.textContent=error.message;}
    finally{if(generation===request){tankSaving=false;renderTanks();}}
  }

  async function load() {
    const db=client(), token=++request;
    prices.clear(); tanks.clear(); specs.clear(); loaded=false; loadError='';sessionData=null;
    stopTankHold();tankChanges.clear();tankEditing=false;tankSaving=false;
    if(!db)return;
    const dataAtStart=window.KEYSUITE_SECURE_DATA;
    try {
      const reads=await Promise.all(['ks_engine_catalogue','ks_engine_prices','ks_baseplate_tank_prices']
        .map(table=>db.from(table).select('*')));
      if(token!==request||dataAtStart!==window.KEYSUITE_SECURE_DATA)return;
      const failed=reads.find(result=>result.error);
      if(failed)throw failed.error;
      const [models,saved,tankPrices]=reads.map(result=>result.data||[]);
      specs=new Map(models.map(row=>[row.id,{shaftMm:row.shaft_mm??catalogue.find(row.id)?.shaftMm,weightKg:row.weight_kg}]));
      prices=new Map(saved.map(row=>[priceKey(row.product_id,row.currency),row]));
      tanks=new Map(tankPrices.map(row=>[row.tank_size,row.price]));
      loaded=true;sessionData=dataAtStart;
    } catch(error) {if(token===request)loadError='Engine pricing configuration unavailable. '+error.message;}
    if(token===request){$('engineTankStatus').textContent=loadError;renderProduct();renderPrices();renderTanks();}
  }

  async function action(route) {
    if(!selected()||!window.KeySuiteApp.ensureQuotationPricingContext('price an Engine'))return;
    const engine=selected(), c=customer(),ctx=brandContext(), pref=window.KeySuiteV40001CustomerBrandSettings;
    if(ctx?.id&&pref) {
      await pref.loadPreference(c.id,{force:true});
      if(!await pref.checkPriceAccess(ctx.id,'ENGINE',c.id))return alert('Engine pricing is unavailable for this customer.');
    }
    const item=makeItem(engine.id,{standalone:route!=='assembly',v391_brand_id:ctx?.id});
    if(route==='cost'&&permission('view_costing_breakdown'))return window.KeySuiteCostingAudit?.open(item,engine.model+' Costing Audit');
    if(item.unitPrice==null)return alert('No enabled costing source is available for this Engine.');
    if(route==='assembly')return window.KeySuiteAssembly.addItem(item,{type:'pumpset',section:'motor'});
    return window.KeySuiteManualPrice.quote(item,'');
  }

  $('engineCooling').onchange=renderProduct;
  $('engineRpm').onchange=renderProduct;
  $('engineProductModel').onchange=renderProduct;
  $('enginePriceCurrency').onchange=renderPrices;
  $('enginePriceCooling').onchange=renderPrices;
  const tankUnlock=$('engineTankUnlock');
  for(const event of ['pointerdown','keydown'])tankUnlock.addEventListener(event,startTankHold);
  for(const event of ['pointerup','pointercancel','lostpointercapture','keyup','blur'])tankUnlock.addEventListener(event,stopTankHold);
  $('engineTankSave').onclick=saveTanks;
  $('engineRateSave').onclick=async()=>{
    if(!editable())return;
    const currency=$('enginePriceCurrency').value,value=Number($('engineRateValue').value),status=$('enginePriceMessage');
    if(!['USD','RMB'].includes(currency)||!(value>0&&Number.isFinite(value)))return;
    const {error}=await client().rpc('keysuite_save_bgf_g_multiplier_v50071',{p_product_code:'ENGINE',p_currency:currency,p_multiplier:value});
    if(error){status.textContent=error.message;return;}
    secure().productMultipliers.ENGINE[currency]=value;
    window.KeySuitePricing?.syncPriceListSettings?.({productMultipliers:secure().productMultipliers});
    status.textContent='Engine multiplier saved.';
  };
  for(const route of ['cost','assembly','quote'])$('engine'+route[0].toUpperCase()+route.slice(1)).onclick=()=>
    action(route).catch(error=>{$('engineNotice').textContent=error.message;});
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',load);
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{
    if(event.detail?.page==='productEngine')renderProduct();
    if(event.detail?.page==='enginePriceList')renderPrices();
    stopTankHold();
    if(event.detail?.page==='baseplatePriceList')renderTanks();
    else if(!tankSaving){tankEditing=false;tankChanges.clear();}
  });
  window.KeySuiteEngine={model,load,findPrice,makeItem,baseplateGeometry,baseplateConfig,getTankPrice,pumpFamily,routeSet,preview,catalogueBrandId,tankSizes:Object.freeze(sizes)};
})();
