(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const html = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const currencies = ['MYR','USD','RMB'];
  const rarities = {many:'Many',common:'Common',rare:'Rare',fixed:'Fixed'};
  const variant = 'BFI-A:1Ph';
  const scope = () => window.KEYSUITE_SECURE_DATA;
  const client = () => window.KeySuiteAuth?.getClient?.();
  const level = name => window.KeySuitePermissions?.level(name) || 'none';
  const canEdit = () => level('manage_price_list') === 'full';
  const canCost = () => ['view','full'].includes(level('view_costing_breakdown'));
  const canQuote = () => canCost() && level('create_quotations') === 'full';
  const priceKey = (id,currency) => id+'|'+currency;
  const bySearch = (model,term) => model.model.toLowerCase().includes(term.trim().toLowerCase());
  let loaded, pending;

  function brand() {
    const api = window.KeySuiteV391;
    const master = api?.state?.brands?.find(row => row.active!==false && /^b\.g\.reich$/i.test(row.brand_name));
    return master && window.KeySuiteAuthority?.isBrandSeriesAllowed(master.id,'BFI-A') ? master : null;
  }

  async function select(relation,columns) {
    const {data,error} = await client().from(relation).select(columns);
    if(error)throw error;
    return data || [];
  }

  async function load() {
    const context=scope();
    if(!context || !client() || !brand())return null;
    if(loaded?.context===context)return loaded;
    if(pending?.context===context)return pending.promise;
    const mayReadPrice=canCost()||level('manage_price_list')!=='none';
    const request={context,promise:null};
    request.promise=Promise.all([
      select('ks_bfia_models','id,model,kw,hp,max_operating_pressure,inlet,outlet,stages,weight_kg'),
      mayReadPrice?select('ks_bfia_prices','model_id,currency,price,rarity'):[],
      mayReadPrice?select('ks_bfia_rates','currency,multiplier'):[]
    ]).then(([models,prices,multipliers])=>{
      if(pending!==request||scope()!==context)return null;
      return loaded={
        context,models:models.sort((a,b)=>a.model.localeCompare(b.model,'en',{numeric:true})),
        prices:new Map(prices.map(row=>[priceKey(row.model_id,row.currency),row])),
        multipliers:Object.fromEntries(multipliers.map(row=>[row.currency,Number(row.multiplier)]))
      };
    }).finally(()=>{if(pending===request)pending=null;});
    pending=request;
    return request.promise;
  }

  function rates(){
    return {MYR:1,...(loaded?.context===scope()?loaded?.multipliers:{})};
  }

  function findPrice(id,options={}){
    const data=loaded;
    const product=data?.models.find(row=>row.id===id);
    const customer=options.customer||window.KeySuiteApp?.getPricingCustomer?.();
    const category=options.category||scope()?.categories?.find(row=>String(row.id)===String(customer?.pricingCategoryId));
    const master=brand();
    if(!product||data.context!==scope()||!customer||!category||!master||
      (options.v391_brand_id&&String(options.v391_brand_id)!==String(master.id)))return null;
    const book={},rarityBook={},values=rates();
    for(const currency of currencies){
      const price=data.prices.get(priceKey(id,currency));
      book[currency]={[variant]:values[currency]>0?price?.price??null:null};
      rarityBook[currency]={[variant]:price?.rarity||'many'};
    }
    const stockRarity=currencies.map(currency=>rarityBook[currency][variant])
      .find(rarity=>rarity==='common'||rarity==='rare')||'many';
    const calc=window.KeySuitePricing.calculatePrice(book,variant,category,'BFI-A',{
      ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity,stockProductId:id,
      stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(master.id)
    });
    return calc?{family:'BFI-A',product,customer,category,material:'Stainless Steel 304',variant,calc,
      sourceExtra:{model:product.model,stock_variant:variant,pump_material:'Stainless Steel 304',motor_phase:'1Ph'}}:null;
  }

  function description(product){
    return [
      'B.G.Reich Horizontal Multistage Pump Model: '+product.model,
      'c/w\t'+Number(product.hp)+'HP 2Pole Motor (240V / 1Ph / 50Hz)',
      'Suction & Discharge: '+product.inlet+' x '+product.outlet,
      'Material: Stainless Steel 304 / Mechanical Seal',
      '* Built-in pressure switch *'
    ].join('\n');
  }

  async function action(id,type){
    const app=window.KeySuiteApp,master=brand(),data=loaded;
    const product=data?.models.find(model=>model.id===id);
    if(!product||!master||!canCost()||(type!=='cost'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
      !app?.ensureQuotationPricingContext?.('price a BFI-A pump'))return;
    const customer=app.getPricingCustomer();
    if(!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(master.id,'BFI-A',customer.id)){
      $('bfiaProductStatus').textContent='BFI-A pricing is unavailable for this customer.';
      return;
    }
    if(scope()!==data.context||app.getPricingCustomer()?.id!==customer.id)return;
    const found=findPrice(id,{customer,pricingMode:type==='assembly'?'assembly':'quotation'});
    const pricing=window.KeySuitePricing;
    const item={model:product.model,description:description(product),qty:1,unit:'unit',brand:'B.G.Reich',
      brandId:master.id,productFamily:'BFI-A',unitPrice:found?.calc?.finalPrice??null,
      pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:'BFI-A',product_id:id,
        model:product.model,variant,stock_variant:variant,pump_material:'Stainless Steel 304',motor_phase:'1Ph',
        v391_brand_id:String(master.id),v41413_price_group_code:'BFI-A',customer_id:customer.id}};
    if(type==='cost'&&found)await window.KeySuiteCostingAudit?.open(item,product.model+' Costing Audit');
    else if(type==='quote')await window.KeySuiteManualPrice?.quote(item,pricing.quoteBlockReason(found?.calc));
    else if(type==='assembly'){
      item.assemblyLevel='COMPLETE_PUMPSET';
      item.assemblySection='pumpset';
      const addToAssembly=priced=>window.KeySuiteAssembly?.addItem(priced);
      const reason=pricing.quoteBlockReason(found?.calc);
      if(reason)await window.KeySuiteManualPrice?.offer(item,reason,{addToAssembly});
      else await addToAssembly(item);
    }
    else $('bfiaProductStatus').textContent=pricing.quoteBlockReason(found?.calc);
  }

  function renderProduct(){
    if(loaded?.context!==scope()||!loaded)return;
    const visible=loaded.models.filter(model=>bySearch(model,$('bfiaModelSearch').value));
    $('bfiaCount').textContent=visible.length+' models';
    $('bfiaProductGrid').innerHTML=visible.map(model=>
      `<div class="product-model-row" data-stock-product-id="${html(model.id)}" data-stock-model="${html(model.model)}" data-stock-variant="${variant}">
        <h3>${html(model.model)}</h3><div class="product-model-actions product-action-slots">
          <button class="btn keysuite-cost-button" data-bfia-action="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
          <button class="btn secondary" type="button" disabled title="No BFI-A curve data supplied">Curve</button>
          <button class="btn action-assembly" data-bfia-action="assembly" type="button" ${canQuote()?'':'disabled'}>Assembly</button>
          <button class="btn action-quote" data-bfia-action="quote" type="button" ${canQuote()?'':'disabled'}>Quote</button>
        </div></div>`).join('');
    window.KeySuitePhaseStock?.schedule();
  }

  function renderPrices(){
    if(loaded?.context!==scope()||!loaded)return;
    const currency=$('bfiaPriceCurrency').value;
    $('bfiaPriceRows').innerHTML=loaded.models.filter(model=>bySearch(model,$('bfiaPriceSearch').value)).map(model=>{
      const row=loaded.prices.get(priceKey(model.id,currency));
      const disabled=canEdit()?'':'disabled';
      return `<tr data-bfia-model="${html(model.id)}"><th scope="row">${html(model.model)}</th>
        <td><div class="bsi-amount${Number(row?.price)>0?' bsi-price-saved':''}"><span>${currency}</span>
          <input name="price" type="number" min="0" step="0.01" aria-label="${html(model.model)} source price" value="${html(row?.price)}" ${disabled}></div></td>
        <td><select name="rarity" aria-label="${html(model.model)} rarity" ${disabled}>${Object.entries(rarities)
          .filter(([code])=>code!=='fixed'||currency==='MYR').map(([code,label])=>
            `<option value="${code}" ${code===(row?.rarity||'many')?'selected':''}>${label}</option>`).join('')}</select></td>
        <td><button type="button" class="btn" data-bfia-save ${disabled}>Save</button></td></tr>`;
    }).join('');
  }

  async function saveRow(button){
    if(!canEdit()||!loaded||loaded.context!==scope())return;
    const row=button.closest('[data-bfia-model]'),input=row.querySelector('[name=price]');
    if(!input.reportValidity())return;
    const data=loaded,currency=$('bfiaPriceCurrency').value;
    const record={model_id:row.dataset.bfiaModel,currency,price:Number(input.value)>0?Number(input.value):null,
      rarity:row.querySelector('[name=rarity]').value};
    button.disabled=true;
    try{
      const {error}=await client().from('ks_bfia_prices').upsert(record,{onConflict:'company_id,model_id,currency',defaultToNull:false});
      if(error)throw error;
      if(loaded!==data||scope()!==data.context)return;
      data.prices.set(priceKey(record.model_id,currency),record);
      $('bfiaPriceListMessage').textContent='Source price saved.';
      if(button.isConnected&&$('bfiaPriceCurrency').value===currency)input.parentElement.classList.toggle('bsi-price-saved',record.price!==null);
    }finally{button.disabled=!canEdit();}
  }

  async function saveRate(currency,multiplier){
    const data=loaded;
    if(!canEdit()||!data||data.context!==scope())throw Error('BFI-A Price List access is unavailable.');
    const {error}=await client().from('ks_bfia_rates').upsert({currency,multiplier},{onConflict:'company_id,currency',defaultToNull:false});
    if(error)throw error;
    if(loaded!==data||scope()!==data.context)throw Error('Your session changed. Reload BFI-A Price List.');
    data.multipliers[currency]=multiplier;
  }

  async function pageShown(page){
    if(!['productBfia','bfiaPriceList'].includes(page))return;
    const feedback=$(page==='productBfia'?'bfiaProductStatus':'bfiaPriceListMessage');
    try{
      if(loaded?.context!==scope())feedback.textContent='Loading BFI-A catalogue…';
      const data=await load();
      if(!$(page).classList.contains('active'))return;
      feedback.textContent=data?.models.length?'':'BFI-A is unavailable under your current series assignment.';
      if(page==='productBfia')renderProduct();
      else{renderPrices();window.KeySuitePriceList?.renderBrhSettings('bfia');}
    }catch(error){feedback.textContent='BFI-A catalogue unavailable. '+error.message;}
  }

  $('bfiaModelSearch').oninput=renderProduct;
  $('bfiaPriceSearch').oninput=renderPrices;
  $('bfiaProductGrid').onclick=event=>{
    const button=event.target.closest('[data-bfia-action]');
    if(button)action(button.closest('[data-stock-product-id]').dataset.stockProductId,button.dataset.bfiaAction)
      .catch(error=>{$('bfiaProductStatus').textContent=error.message;});
  };
  $('bfiaPriceRows').onclick=event=>{
    const button=event.target.closest('[data-bfia-save]');
    if(button)saveRow(button).catch(error=>{$('bfiaPriceListMessage').textContent=error.message;});
  };
  window.addEventListener('keysuite-permissions-changed',()=>{
    loaded=pending=null;
    $('bfiaProductGrid').replaceChildren();
    $('bfiaPriceRows').replaceChildren();
    pageShown(document.querySelector('.page.active')?.id);
  });
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_CLEARED',()=>{
    loaded=pending=null;
    $('bfiaProductGrid').replaceChildren();
    $('bfiaPriceRows').replaceChildren();
  });
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>{load().catch(()=>{});});
  window.KeySuiteBFIA={pageShown,findPrice,rates,saveRate,renderPrices};
})();
