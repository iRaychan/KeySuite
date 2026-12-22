(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const html = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const currencies = ['MYR','USD','RMB'];
  const rarities = {many:'Many',common:'Common',rare:'Rare',fixed:'Fixed'};
  const variant = 'BRH:1Ph';
  const scope = () => window.KEYSUITE_SECURE_DATA;
  const client = () => window.KeySuiteAuth?.getClient?.();
  const level = name => window.KeySuitePermissions?.level(name) || 'none';
  const canEdit = () => level('manage_price_list') === 'full';
  const canCost = () => ['view','full'].includes(level('view_costing_breakdown'));
  const canQuote = () => canCost() && level('create_quotations') === 'full';
  const priceKey = (id,currency) => id+'|'+currency;
  const bySearch = (model,term) => model.model.toLowerCase().includes(term.trim().toLowerCase());
  let loaded, pending, series = '';

  function brand() {
    const api = window.KeySuiteV391;
    const master = api?.state?.brands?.find(row => row.active!==false && /^b\.g\.reich$/i.test(row.brand_name));
    return master && window.KeySuiteAuthority?.isBrandSeriesAllowed(master.id,'BRH') ? master : null;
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
      select('ks_brh_models','id,model,series,kw,hp,max_operating_pressure,source_model,outlet,stages,weight_kg'),
      mayReadPrice?select('ks_brh_prices','model_id,currency,price,rarity'):[],
      mayReadPrice?select('ks_brh_rates','currency,multiplier'):[]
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
    const calc=window.KeySuitePricing.calculatePrice(book,variant,category,'BRH',{
      ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity,stockProductId:id,
      stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(master.id)
    });
    return calc?{family:'BRH',product,customer,category,material:'Technopolymer',variant,calc,
      sourceExtra:{model:product.model,stock_variant:variant,pump_material:'Technopolymer',motor_phase:'1Ph'}}:null;
  }

  function description(product){
    return [
      'B.G.Reich Submersible Pump Model: '+product.model,
      'c/w\t'+Number(product.hp)+'HP 2Pole Motor (240V / 1Ph / 50Hz)',
      'Discharge: '+product.outlet,
      'Material: Technopolymer / Mechanical Seal',
      '* Built-in pressure switch *'
    ].join('\n');
  }

  async function action(id,type){
    const app=window.KeySuiteApp,master=brand(),data=loaded;
    const product=data?.models.find(model=>model.id===id);
    if(!product||!master||!canCost()||(type==='quote'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
      !app?.ensureQuotationPricingContext?.('price a BRH pump'))return;
    const customer=app.getPricingCustomer();
    if(!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(master.id,'BRH',customer.id)){
      $('brhProductStatus').textContent='BRH pricing is unavailable for this customer.';
      return;
    }
    if(scope()!==data.context||app.getPricingCustomer()?.id!==customer.id)return;
    const found=findPrice(id,{customer}), pricing=window.KeySuitePricing;
    const item={model:product.model,description:description(product),qty:1,unit:'unit',brand:'B.G.Reich',
      brandId:master.id,productFamily:'BRH',unitPrice:found?.calc?.finalPrice??null,
      pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:'BRH',product_id:id,
        model:product.model,variant,stock_variant:variant,pump_material:'Technopolymer',motor_phase:'1Ph',
        v391_brand_id:String(master.id),v41413_price_group_code:'BRH',customer_id:customer.id}};
    if(type==='cost'&&found)await window.KeySuiteCostingAudit?.open(item,product.model+' Costing Audit');
    else if(type==='quote')await window.KeySuiteManualPrice?.quote(item,pricing.quoteBlockReason(found?.calc));
    else $('brhProductStatus').textContent=pricing.quoteBlockReason(found?.calc);
  }

  function renderProduct(){
    if(loaded?.context!==scope()||!loaded)return;
    $('brhSeries').innerHTML=[['','All BRH'],['2','BRH 2'],['4','BRH 4']].map(([value,label])=>
      `<button type="button" class="product-series-button${value===series?' active':''}" data-brh-series="${value}">${label}</button>`).join('');
    const visible=loaded.models.filter(model=>(!series||String(model.series)===series)&&bySearch(model,$('brhModelSearch').value));
    $('brhCount').textContent=visible.length+' models';
    $('brhProductGrid').innerHTML=visible.map(model=>
      `<div class="product-model-row" data-stock-product-id="${html(model.id)}" data-stock-model="${html(model.model)}" data-stock-variant="${variant}">
        <h3>${html(model.model)}</h3><div class="product-model-actions product-action-slots">
          <button class="btn keysuite-cost-button" data-brh-action="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
          <button class="btn secondary" type="button" disabled title="No BRH curve data supplied">Curve</button>
          <button class="btn secondary action-assembly" type="button" disabled title="Assembly is unavailable for BRH">Assembly</button>
          <button class="btn action-quote" data-brh-action="quote" type="button" ${canQuote()?'':'disabled'}>Quote</button>
        </div></div>`).join('');
    window.KeySuitePhaseStock?.schedule();
  }

  function renderPrices(){
    if(loaded?.context!==scope()||!loaded)return;
    const currency=$('brhPriceCurrency').value;
    $('brhPriceRows').innerHTML=loaded.models.filter(model=>bySearch(model,$('brhPriceSearch').value)).map(model=>{
      const row=loaded.prices.get(priceKey(model.id,currency));
      const disabled=canEdit()?'':'disabled';
      return `<tr data-brh-model="${html(model.id)}"><th scope="row">${html(model.model)}</th>
        <td><div class="bsi-amount${Number(row?.price)>0?' bsi-price-saved':''}"><span>${currency}</span>
          <input name="price" type="number" min="0" step="0.01" aria-label="${html(model.model)} source price" value="${html(row?.price)}" ${disabled}></div></td>
        <td><select name="rarity" aria-label="${html(model.model)} rarity" ${disabled}>${Object.entries(rarities)
          .filter(([code])=>code!=='fixed'||currency==='MYR').map(([code,label])=>
            `<option value="${code}" ${code===(row?.rarity||'many')?'selected':''}>${label}</option>`).join('')}</select></td>
        <td><button type="button" class="btn" data-brh-save ${disabled}>Save</button></td></tr>`;
    }).join('');
  }

  async function saveRow(button){
    if(!canEdit()||!loaded||loaded.context!==scope())return;
    const row=button.closest('[data-brh-model]'),input=row.querySelector('[name=price]');
    if(!input.reportValidity())return;
    const data=loaded,currency=$('brhPriceCurrency').value;
    const record={model_id:row.dataset.brhModel,currency,price:Number(input.value)>0?Number(input.value):null,
      rarity:row.querySelector('[name=rarity]').value};
    button.disabled=true;
    try{
      const {error}=await client().from('ks_brh_prices').upsert(record,{onConflict:'company_id,model_id,currency',defaultToNull:false});
      if(error)throw error;
      if(loaded!==data||scope()!==data.context)return;
      data.prices.set(priceKey(record.model_id,currency),record);
      $('brhPriceListMessage').textContent='Source price saved.';
      if(button.isConnected&&$('brhPriceCurrency').value===currency)input.parentElement.classList.toggle('bsi-price-saved',record.price!==null);
    }finally{button.disabled=!canEdit();}
  }

  async function saveRate(currency,multiplier){
    const data=loaded;
    if(!canEdit()||!data||data.context!==scope())throw Error('BRH Price List access is unavailable.');
    const {error}=await client().from('ks_brh_rates').upsert({currency,multiplier},{onConflict:'company_id,currency',defaultToNull:false});
    if(error)throw error;
    if(loaded!==data||scope()!==data.context)throw Error('Your session changed. Reload BRH Price List.');
    data.multipliers[currency]=multiplier;
  }

  async function pageShown(page){
    if(!['productBrh','brhPriceList'].includes(page))return;
    const feedback=$(page==='productBrh'?'brhProductStatus':'brhPriceListMessage');
    try{
      if(loaded?.context!==scope())feedback.textContent='Loading BRH catalogue…';
      const data=await load();
      if(!$(page).classList.contains('active'))return;
      feedback.textContent=data?.models.length?'':'BRH is unavailable under your current series assignment.';
      if(page==='productBrh')renderProduct();
      else{renderPrices();window.KeySuitePriceList?.renderBrhSettings();}
    }catch(error){feedback.textContent='BRH catalogue unavailable. '+error.message;}
  }

  $('brhModelSearch').oninput=renderProduct;
  $('brhPriceSearch').oninput=renderPrices;
  $('brhSeries').onclick=event=>{
    const button=event.target.closest('[data-brh-series]');
    if(button){series=button.dataset.brhSeries;renderProduct();}
  };
  $('brhProductGrid').onclick=event=>{
    const button=event.target.closest('[data-brh-action]');
    if(button)action(button.closest('[data-stock-product-id]').dataset.stockProductId,button.dataset.brhAction)
      .catch(error=>{$('brhProductStatus').textContent=error.message;});
  };
  $('brhPriceRows').onclick=event=>{
    const button=event.target.closest('[data-brh-save]');
    if(button)saveRow(button).catch(error=>{$('brhPriceListMessage').textContent=error.message;});
  };
  window.addEventListener('keysuite-permissions-changed',()=>{
    loaded=pending=null;
    $('brhProductGrid').replaceChildren();
    $('brhPriceRows').replaceChildren();
    pageShown(document.querySelector('.page.active')?.id);
  });
  window.KeySuiteBRH={pageShown,findPrice,rates,saveRate,renderPrices};
})();
