(() => {
  'use strict';

  const families = {DPV_A:'DPV A',DPV_B:'DPV B',DPHM:'DPHM',DRV:'DRV',HU2:'HU2'};
  const pages = {productDpva:'DPV_A',productDpvb:'DPV_B',productDphm:'DPHM',productDrv:'DRV',productHu2:'HU2'};
  const materials = {
    DPVF:'Stainless Steel 304 / Mechanical Seal',
    DPVCF:'SS304 (Cast Iron Connection) / Mechanical Seal',
    DPHMC:'SS304 (Cast Iron Connection) / Mechanical Seal',
    DRV:'CI / CI / SS / Mechanical Seal',
    DPVE:'Stainless Steel 304 / Mechanical Seal'
  };
  const currencies = ['MYR','USD','RMB'];
  const rarities = {fixed:'Fixed',many:'Many',common:'Common',rare:'Rare'};
  const isFamily = family => Object.hasOwn(families,family);
  const context = () => window.KEYSUITE_SECURE_DATA;
  const client = () => window.KeySuiteAuth?.getClient?.();
  const level = key => window.KeySuitePermissions?.level(key)||'none';
  const canCost = () => level('view_costing_breakdown')!=='none';
  const canEdit = () => level('manage_price_list')==='full';
  const canQuote = () => level('create_quotations')==='full';
  const brand = () => window.KeySuiteV391?.state.brands.find(row=>row.active!==false&&row.brand_key==='dp');
  const allowed = family => !!brand()&&window.KeySuiteAuthority?.isBrandSeriesAllowed(brand().id,family)===true;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key = (id,currency) => id+'|'+currency;
  const stockVariant = product => product.configuration+':'+product.phase+'Ph';
  const $ = id => document.getElementById(id);
  let loaded, pending;

  async function select(relation,columns){
    const {data,error}=await client().from(relation).select(columns);
    if(error)throw error;
    return data||[];
  }

  async function load(){
    const session=context(), master=brand();
    if(!session||!client()||!master||!Object.keys(families).some(allowed))return null;
    if(loaded?.session===session&&loaded.master===master.id)return loaded;
    if(pending?.session===session&&pending.master===master.id)return pending.promise;
    const request={session,master:master.id};
    const mayRead=canCost()||level('manage_price_list')!=='none';
    pending=request;
    request.promise=Promise.all([
      select('ks_dp_models','id,family,model,configuration,kw,hp,inlet,outlet,phase,voltage,pole,hz'),
      mayRead?select('ks_dp_prices','model_id,currency,price,rarity'):[],
      mayRead?select('ks_dp_rates','currency,multiplier'):[]
    ]).then(([models,prices,ratios])=>{
      if(request!==pending||context()!==session||brand()?.id!==request.master)return null;
      return loaded={session,master:request.master,models:models.filter(row=>allowed(row.family))
        .sort((a,b)=>a.model.localeCompare(b.model,'en',{numeric:true})),
        prices:new Map(prices.map(row=>[key(row.model_id,row.currency),row])),
        ratios:Object.fromEntries(ratios.map(row=>[row.currency,Number(row.multiplier)]))};
    }).finally(()=>{if(request===pending)pending=null;});
    return request.promise;
  }

  function rates(){
    return {MYR:1,...(loaded?.session===context()?loaded?.ratios:{})};
  }

  function findPrice(id, options={}){
    const data=loaded, product=data?.models.find(row=>row.id===id), master=brand();
    if(!product||!canCost()||data.session!==context()||!allowed(product.family)||
      (options.v391_brand_id&&String(options.v391_brand_id)!==String(master.id)))return null;
    const customer=options.customer||window.KeySuiteApp?.getPricingCustomer?.();
    const category=options.category||context()?.categories?.find(row=>String(row.id)===String(customer?.pricingCategoryId));
    if(!customer||!category)return null;
    const variant=stockVariant(product), book={}, rarityBook={}, ratios=rates();
    for(const currency of currencies){
      const saved=data.prices.get(key(id,currency));
      book[currency]={[variant]:ratios[currency]>0?saved?.price??null:null};
      rarityBook[currency]={[variant]:saved?.rarity||(currency==='MYR'?'fixed':'many')};
    }
    const material=materials[product.configuration];
    const calc=window.KeySuitePricing.calculatePrice(book,variant,category,product.family,{
      ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity:'many',stockProductId:id,
      stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(master.id)
    });
    return calc?{family:product.family,product,customer,category,material,variant,calc,
      sourceExtra:{model:product.model,stock_variant:variant,pump_material:material,motor_phase:product.phase+'Ph'}}:null;
  }

  function description(product){
    if(product.family==='HU2')return [
      'DP Hydro-Unit VSD Booster 2Pump System',
      'DP Vertical Multistage Pump Model: '+product.model,
      'c/w\t'+Number(product.hp)+'HP '+product.pole+'Pole Motor ('+product.voltage+'V / '+product.phase+'Ph / '+product.hz+'Hz)',
      'Suction & Discharge: G1½ x G1½',
      'Material: '+materials.DPVE,
      'c/w\tHydro-Unit Control Panel (Indoor Type)',
      '\t\t4kW VFD @ 2nos & Pressure transmitter @ 1lot',
      'c/w\tBaseplate in mild steel, SS manifold G2½ inlet & G2½ outlet',
      '\t\tIsolation valves on the suction and discharge port of each pump'
    ].join('\n');
    const type=product.family==='DRV'?'Submersible':product.family==='DPHM'?'Horizontal Multistage':'Vertical Multistage';
    return [
      'DP '+type+' Pump Model: '+product.model,
      'c/w\t'+Number(product.hp)+'HP '+product.pole+'Pole Motor ('+product.voltage+'V / '+product.phase+'Ph / '+product.hz+'Hz)',
      product.inlet?'Suction & Discharge: '+product.inlet+' x '+product.outlet:'Discharge: '+product.outlet,
      'Material: '+materials[product.configuration]
    ].join('\n');
  }

  async function action(page,id,route){
    const app=window.KeySuiteApp, master=brand(), data=loaded, product=data?.models.find(row=>row.id===id);
    const status=page.querySelector('.dp-status');
    if(!product||!allowed(product.family)||!canCost()||
      (route!=='cost'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
      !app?.ensureQuotationPricingContext?.('price a DP pump'))return;
    const customer=app.getPricingCustomer();
    if(!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(master.id,product.family,customer.id)){
      status.textContent='DP pricing is unavailable for this customer.';
      return;
    }
    await window.KeySuiteStockCost?.refresh();
    if(data.session!==context()||app.getPricingCustomer()?.id!==customer.id||!allowed(product.family))return;
    const pricing=window.KeySuitePricing;
    const found=findPrice(id,{customer,pricingMode:route==='assembly'?'assembly':'quotation',auditOnly:route==='cost'});
    const reason=pricing.quoteBlockReason(found?.calc);
    const variant=stockVariant(product);
    const item={model:product.model,description:description(product),qty:1,unit:product.family==='HU2'?'set':'unit',brand:'DP',
      brandId:master.id,productFamily:product.family,unitPrice:found?.calc?.finalPrice??null,
      pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:product.family,product_id:id,
        model:product.model,material:materials[product.configuration],variant,stock_variant:variant,
        v391_brand_id:String(master.id),v41413_price_group_code:product.family,customer_id:customer.id}};
    if(route==='cost')await window.KeySuiteCostingAudit?.open(item,product.model+' Costing Audit');
    else if(reason)status.textContent=reason;
    else if(route==='quote')await window.KeySuiteManualPrice.quote(item,'');
    else await window.KeySuiteAssembly.addItem({...item,assemblyLevel:'COMPLETE_PUMPSET',assemblySection:'pumpset'});
  }

  const matches=(product,term)=>product.model.toLowerCase().includes(term.trim().toLowerCase());
  function renderProduct(page){
    const family=pages[page.id], term=page.querySelector('input').value;
    const models=(loaded?.session===context()&&allowed(family)?loaded.models:[]).filter(row=>row.family===family&&matches(row,term));
    page.querySelector('.dp-count').textContent=models.length+' models';
    page.querySelector('.dp-models').innerHTML=models.map(row=>
      `<div class="product-model-row dp-model-row" data-stock-product-id="${esc(row.id)}" data-stock-model="${esc(row.model)}" data-stock-variant="${esc(stockVariant(row))}">
      <h3>${esc(row.model)}</h3><span>${row.family==='HU2'?'2 × (':''}${Number(row.kw)} kW / ${Number(row.hp)} HP${row.family==='HU2'?')':''}</span><span>${esc(row.inlet?row.inlet+' × '+row.outlet:row.outlet)}</span>
        <div class="product-model-actions product-action-slots">
          <button class="btn keysuite-cost-button" data-dp-action="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
          <button class="btn action-assembly" data-dp-action="assembly" type="button" ${canCost()&&canQuote()?'':'disabled'}>Assembly</button>
          <button class="btn action-quote" data-dp-action="quote" type="button" ${canCost()&&canQuote()?'':'disabled'}>Quote</button>
        </div></div>`).join('');
    window.KeySuitePhaseStock?.schedule();
  }

  function renderPrices(){
    if(!loaded||loaded.session!==context())return;
    const currency=$('dpCurrency').value;
    $('dpRateGroup').hidden=currency==='MYR';
    $('dpRate').value=rates()[currency]??'';
    $('dpRate').disabled=$('dpSaveRate').disabled=!canEdit();
    const disabled=canEdit()?'':'disabled';
    $('dpPriceRows').innerHTML=loaded.models.filter(row=>allowed(row.family)&&matches(row,$('dpSearch').value)).map(model=>{
      const row=loaded.prices.get(key(model.id,currency));
      const fallback=currency==='MYR'?'fixed':'many';
      return `<tr data-dp-model="${esc(model.id)}"><th scope="row">${esc(model.model)}</th><td>${families[model.family]}</td>
        <td><input name="price" type="number" min="0.01" step="0.01" aria-label="${esc(model.model)} source price" value="${esc(row?.price)}" ${disabled}></td>
        <td><select name="rarity" aria-label="${esc(model.model)} rarity" ${disabled}>${Object.entries(rarities)
          .filter(([code])=>currency==='MYR'||code!=='fixed').map(([code,label])=>
            `<option value="${code}" ${code===(row?.rarity||fallback)?'selected':''}>${label}</option>`).join('')}</select></td>
        <td><button type="button" class="btn" data-dp-save ${disabled}>Save</button></td></tr>`;
    }).join('');
  }

  async function saveRow(button){
    const data=loaded, row=button.closest('[data-dp-model]'), product=data?.models.find(x=>x.id===row.dataset.dpModel);
    if(!canEdit()||data?.session!==context()||!product||!allowed(product.family))return;
    const input=row.querySelector('[name=price]'), currency=$('dpCurrency').value;
    if(!input.reportValidity())return;
    const record={model_id:product.id,currency,price:input.value===''?null:Number(input.value),rarity:row.querySelector('[name=rarity]').value};
    button.disabled=true;
    try{
      const {error}=await client().from('ks_dp_prices').upsert(record,{onConflict:'company_id,model_id,currency',defaultToNull:false});
      if(error)throw error;
      if(loaded!==data||data.session!==context())return;
      data.prices.set(key(record.model_id,currency),record);
      $('dpPriceStatus').textContent='Source price saved.';
    }finally{button.disabled=!canEdit();}
  }

  async function saveRate(){
    const data=loaded,currency=$('dpCurrency').value,input=$('dpRate'),multiplier=Number(input.value);
    if(!canEdit()||data?.session!==context()||currency==='MYR'||!input.reportValidity()||!(multiplier>0))return;
    const {error}=await client().from('ks_dp_rates').upsert({currency,multiplier},{onConflict:'company_id,currency',defaultToNull:false});
    if(error)throw error;
    if(loaded!==data||data.session!==context())return;
    data.ratios[currency]=multiplier;
    $('dpPriceStatus').textContent='Conversion factor saved.';
  }

  async function pageShown(id){
    if(!pages[id]&&id!=='dpPriceList')return;
    const page=$(id), feedback=page.querySelector('[role=status]');
    try{
      const data=await load();
      if(!page.classList.contains('active'))return;
      feedback.textContent=data?.models.length?'':'DP is unavailable under your current series assignment.';
      if(pages[id])renderProduct(page);
      else renderPrices();
    }catch(error){feedback.textContent='DP catalogue unavailable. '+error.message;}
  }

  function reset(){
    loaded=pending=null;
    for(const id of Object.keys(pages))$(id).querySelector('.dp-models').replaceChildren();
    $('dpPriceRows').replaceChildren();
    $('dpRate').value='';
  }

  for(const id of Object.keys(pages)){
    const page=$(id);
    page.querySelector('input').oninput=()=>renderProduct(page);
    page.querySelector('.dp-models').onclick=event=>{
      const button=event.target.closest('[data-dp-action]');
      if(button)action(page,button.closest('[data-stock-product-id]').dataset.stockProductId,button.dataset.dpAction)
        .catch(error=>{page.querySelector('.dp-status').textContent=error.message;});
    };
  }
  $('dpCurrency').onchange=renderPrices;
  $('dpSearch').oninput=renderPrices;
  $('dpPriceRows').onclick=event=>{
    const button=event.target.closest('[data-dp-save]');
    if(button)saveRow(button).catch(error=>{$('dpPriceStatus').textContent=error.message;});
  };
  $('dpSaveRate').onclick=()=>saveRate().catch(error=>{$('dpPriceStatus').textContent=error.message;});
  function refreshAuthority(){
    reset();
    pageShown(document.querySelector('.page.active')?.id);
  }
  window.addEventListener('keysuite-permissions-changed',refreshAuthority);
  window.addEventListener('KEYSUITE_AUTHORITY_CHANGED',refreshAuthority);
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_CLEARED',reset);
  window.addEventListener('KEYSUITE_BRANDS_READY',()=>{load().catch(()=>{});});
  window.KeySuiteDP={isFamily,allowed,findPrice,rates,load,pageShown};
})();
