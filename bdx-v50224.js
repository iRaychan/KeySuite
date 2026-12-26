(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const material = 'Stainless Steel 304';
  const currencies = ['MYR','USD','RMB'];
  const rarities = {many:'Many',common:'Common',rare:'Rare',fixed:'Fixed'};
  const groups = ['All BDX','BDX 70','BDX 90','BDX 120','BDX 200','2BDX 70','2BDX 120','2BDX 200'];
  const context = () => window.KEYSUITE_SECURE_DATA;
  const client = () => window.KeySuiteAuth?.getClient?.();
  const level = name => window.KeySuitePermissions?.level(name) || 'none';
  const canEdit = () => level('manage_price_list') === 'full';
  const canCost = () => ['view','full'].includes(level('view_costing_breakdown'));
  const canQuote = () => canCost() && level('create_quotations') === 'full';
  const phaseCode = phase => 'BDX:'+phase+'Ph';
  const productName = (product,phase) => product.model+(phase===1?'M':'T');
  const key = (id,phase,currency) => [id,phase,currency].join('|');
  const searches = (name,input) => name.toLowerCase().replace(/\s+/g,'').includes(input.value.toLowerCase().replace(/\s+/g,''));
  let cache, pending, group = groups[0];

  function brand(){
    const row=window.KeySuiteV391?.state?.brands?.find(b=>b.active!==false&&/^b\.g\.reich$/i.test(b.brand_name));
    return row&&window.KeySuiteAuthority?.isBrandSeriesAllowed(row.id,'BDX')?row:null;
  }

  async function select(table,columns){
    const {data,error}=await client().from(table).select(columns);
    if(error)throw error;
    return data||[];
  }

  async function load(){
    const current=context();
    if(!current||!client()||!brand())return null;
    if(cache?.current===current)return cache;
    if(pending?.current===current)return pending.promise;
    const request={current};
    const readPrices=canCost()||level('manage_price_list')!=='none';
    request.promise=Promise.all([
      select('ks_bdx_models','id,model,product_group,kw,hp,inlet,outlet'),
      select('ks_bdx_configurations','model_id,phase'),
      readPrices?select('ks_bdx_prices','model_id,phase,currency,price,rarity'):[],
      readPrices?select('ks_bdx_rates','currency,multiplier'):[]
    ]).then(([models,configs,prices,multipliers])=>{
      if(pending!==request||context()!==current)return null;
      const products=models.map(model=>({...model,phases:configs.filter(c=>c.model_id===model.id).map(c=>c.phase)}));
      products.sort((a,b)=>groups.indexOf(a.product_group)-groups.indexOf(b.product_group)||
        a.model.localeCompare(b.model,'en',{numeric:true}));
      return cache={current,products,prices:new Map(prices.map(p=>[key(p.model_id,p.phase,p.currency),p])),
        multipliers:Object.fromEntries(multipliers.map(r=>[r.currency,Number(r.multiplier)]))};
    }).finally(()=>{if(pending===request)pending=null;});
    pending=request;
    return request.promise;
  }

  const rates = () => ({MYR:1,STOCK:1,...(cache?.current===context()?cache?.multipliers:{})});

  function findPrice(id,variant,options={}){
    const master=brand(), product=cache?.products.find(p=>p.id===id);
    const phase=[1,3].find(p=>variant===phaseCode(p));
    const customer=options.customer||window.KeySuiteApp?.getPricingCustomer?.();
    const category=options.category||context()?.categories?.find(c=>String(c.id)===String(customer?.pricingCategoryId));
    if(cache?.current!==context()||!product?.phases.includes(phase)||!customer||!category||!master||
      (options.v391_brand_id&&String(options.v391_brand_id)!==String(master.id)))return null;
    const book={},rarityBook={}, multipliers=rates();
    for(const currency of currencies){
      const row=cache.prices.get(key(id,phase,currency));
      book[currency]={[variant]:multipliers[currency]>0?row?.price??null:null};
      rarityBook[currency]={[variant]:row?.rarity||'many'};
    }
    const stockRarity=currencies.map(currency=>rarityBook[currency][variant])
      .find(rarity=>rarity==='common'||rarity==='rare')||'many';
    const model=productName(product,phase);
    const calc=window.KeySuitePricing.calculatePrice(book,variant,category,'BDX',{
      ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity,stockProductId:id,
      stockModel:model,stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(master.id)
    });
    return calc?{family:'BDX',product:{...product,model},customer,category,material,variant,calc,
      sourceExtra:{model,stock_variant:variant,pump_material:material,motor_phase:phase+'Ph'}}:null;
  }

  function description(product,phase){
    return [
      'B.G.Reich SS Close-Coupled Pump Model: '+productName(product,phase),
      'c/w\t'+Number(product.hp)+'HP 2Pole Motor ('+(phase===1?240:415)+'V / '+phase+'Ph / 50Hz)',
      'Suction & Discharge: '+product.inlet+' x '+product.outlet,
      'Material: '+material+' / Mechanical Seal'
    ].join('\n');
  }

  async function action(id,variant,type,assemblyAction){
    const app=window.KeySuiteApp, master=brand(), data=cache;
    const product=data?.products.find(p=>p.id===id);
    const phase=[1,3].find(p=>variant===phaseCode(p));
    if(!product?.phases.includes(phase)||!master||!canCost()||
      (type!=='cost'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
      !app?.ensureQuotationPricingContext?.('price a BDX pump'))return;
    const customer=app.getPricingCustomer();
    if(!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(master.id,'BDX',customer.id)){
      $('bdxProductStatus').textContent='BDX pricing is unavailable for this customer.';
      return;
    }
    await window.KeySuiteStockCost?.refresh();
    if(cache!==data||context()!==data.current||app.getPricingCustomer()?.id!==customer.id||!brand())return;
    const found=findPrice(id,variant,{customer,auditOnly:type==='cost',pricingMode:type==='assembly'?'assembly':'quotation'});
    const pricing=window.KeySuitePricing, model=productName(product,phase);
    const item={model,description:description(product,phase),qty:1,unit:'unit',brand:'B.G.Reich',
      brandId:master.id,productFamily:'BDX',unitPrice:found?.calc?.finalPrice??null,
      pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:'BDX',product_id:id,
        model,variant,stock_variant:variant,pump_material:material,motor_phase:phase+'Ph',
        v391_brand_id:String(master.id),v41413_price_group_code:'BDX',customer_id:customer.id}};
    const reason=pricing.quoteBlockReason(found?.calc);
    if(type==='cost'&&found)await window.KeySuiteCostingAudit?.open(item,model+' Costing Audit');
    else if(type==='cost')$('bdxProductStatus').textContent=reason||'BDX costing is unavailable.';
    else if(reason)$('bdxProductStatus').textContent=reason;
    else if(type==='quote')await window.KeySuiteManualPrice?.quote(item,reason);
    else if(type==='assembly')await window.KeySuiteAssembly?.addItem(item,
      {type:'pumpset',section:'pump',completePump:true},assemblyAction);
  }

  function renderProduct(){
    if(!cache||cache.current!==context())return;
    const phase=Number($('bdxSupply').value);
    const visible=cache.products.filter(p=>p.phases.includes(phase)&&(group===groups[0]||p.product_group===group)&&
      searches(productName(p,phase),$('bdxModelSearch')));
    $('bdxCount').textContent=visible.length+' models';
    $('bdxSeries').innerHTML=groups.map(label=>
      `<button type="button" data-bdx-group="${label}" aria-pressed="${label===group}" class="product-series-button ${label===group?'active':''}">${label}</button>`).join('');
    $('bdxProductGrid').innerHTML=visible.map(p=>{
      const model=productName(p,phase);
      return `<div class="product-model-row" data-stock-product-id="${esc(p.id)}" data-stock-model="${esc(model)}" data-stock-variant="${phaseCode(phase)}">
        <div class="bdx-model-details"><h3>${esc(model)}</h3><span>${Number(p.kw)} kW / ${Number(p.hp)} HP</span><span>${esc(p.inlet)} × ${esc(p.outlet)}</span></div>
        <div class="product-model-actions product-action-slots">
          <button class="btn keysuite-cost-button" data-bdx-action="cost" data-product-action-slot="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
          <button class="btn action-assembly" data-bdx-action="assembly" data-product-action-slot="assembly" type="button" ${canQuote()?'':'disabled'}>Assembly</button>
          <button class="btn action-quote" data-bdx-action="quote" data-product-action-slot="quote" type="button" ${canQuote()?'':'disabled'}>Quote</button>
        </div></div>`;
    }).join('');
    window.KeySuitePhaseStock?.schedule();
  }

  function renderPrices(){
    if(!cache||cache.current!==context())return;
    const currency=$('bdxPriceCurrency').value, disabled=canEdit()?'':'disabled';
    $('bdxPriceRows').innerHTML=cache.products.filter(p=>searches(p.model,$('bdxPriceSearch'))).map(p=>{
      const cells=[1,3].map(phase=>{
        if(!p.phases.includes(phase))return '<td colspan="2" class="muted">Unavailable</td>';
        const row=cache.prices.get(key(p.id,phase,currency)), model=productName(p,phase);
        return `<td><select data-bdx-rarity="${phase}" aria-label="${esc(model)} rarity" ${disabled}>${Object.entries(rarities)
          .filter(([code])=>code!=='fixed'||currency==='MYR').map(([code,label])=>
            `<option value="${code}" ${code===(row?.rarity||'many')?'selected':''}>${label}</option>`).join('')}</select></td>
          <td><div class="bsi-amount${row?.price?' bsi-price-saved':''}"><span>${currency}</span>
            <input data-bdx-price="${phase}" type="number" min="0.01" step="0.01" max="999999999999.99"
              aria-label="${esc(model)} source price" value="${esc(row?.price)}" ${disabled}></div></td>`;
      }).join('');
      return `<tr data-bdx-model="${esc(p.id)}"><th scope="row">${esc(p.model)}</th>${cells}
        <td><button type="button" class="btn" data-bdx-save ${disabled}>Save</button></td></tr>`;
    }).join('');
  }

  async function saveRow(button){
    if(!canEdit()||!cache||cache.current!==context())return;
    const row=button.closest('[data-bdx-model]'), inputs=[...row.querySelectorAll('[data-bdx-price]')];
    if(!inputs.every(input=>input.reportValidity()))return;
    const data=cache, currency=$('bdxPriceCurrency').value;
    const records=inputs.map(input=>{
      const phase=Number(input.dataset.bdxPrice);
      return {model_id:row.dataset.bdxModel,phase,currency,price:input.value===''?null:Number(input.value),
        rarity:row.querySelector('[data-bdx-rarity="'+phase+'"]').value};
    }).filter(r=>r.price!==null||r.rarity!=='many'||data.prices.has(key(r.model_id,r.phase,r.currency)));
    if(!records.length)return;
    if(records.some(r=>r.rarity==='fixed'&&r.price===null))throw Error('A Fixed MYR entry requires a source price.');
    button.disabled=true;
    try{
      const {error}=await client().from('ks_bdx_prices').upsert(records,{onConflict:'company_id,model_id,phase,currency',defaultToNull:false});
      if(error)throw error;
      if(cache!==data||context()!==data.current)return;
      for(const r of records)data.prices.set(key(r.model_id,r.phase,r.currency),r);
      $('bdxPriceListMessage').textContent='Source prices saved.';
      if(button.isConnected&&$('bdxPriceCurrency').value===currency)renderPrices();
    }finally{button.disabled=!canEdit();}
  }

  async function saveRate(currency,multiplier){
    const data=cache;
    if(!canEdit()||!data||data.current!==context())throw Error('BDX Pricelist access is unavailable.');
    if(!['USD','RMB'].includes(currency)||!Number.isFinite(multiplier)||multiplier<0.000001||multiplier>999999.999999||
      Number(multiplier.toFixed(6))!==multiplier)throw Error('Enter a positive multiplier with at most six decimal places.');
    const {error}=await client().from('ks_bdx_rates').upsert({currency,multiplier},{onConflict:'company_id,currency',defaultToNull:false});
    if(error)throw error;
    if(cache!==data||context()!==data.current)throw Error('Your session changed. Reload the BDX Pricelist.');
    data.multipliers[currency]=multiplier;
  }

  async function pageShown(page){
    if(!['productBdx','bdxPriceList'].includes(page))return;
    const product=page==='productBdx', feedback=$(product?'bdxProductStatus':'bdxPriceListMessage');
    try{
      if(!cache||cache.current!==context())feedback.textContent='Loading BDX catalogue…';
      const data=await load();
      if(!$(page).classList.contains('active'))return;
      feedback.textContent=data?.products.length?'':'BDX is unavailable under your current series assignment.';
      if(data){
        if(product)renderProduct();
        else window.KeySuitePriceList?.renderBrhSettings('bdx');
      }
    }catch(error){feedback.textContent='BDX catalogue unavailable. '+error.message;}
  }

  function clear(){
    cache=pending=null;
    for(const id of ['bdxProductGrid','bdxPriceRows','bdxCount'])$(id).replaceChildren();
    for(const id of ['bdxUsdMultiplier','bdxRmbMultiplier'])$(id).value='';
  }
  $('bdxSupply').onchange=renderProduct;
  $('bdxModelSearch').oninput=renderProduct;
  $('bdxPriceSearch').oninput=renderPrices;
  $('bdxSeries').onclick=event=>{
    const button=event.target.closest('[data-bdx-group]');
    if(button){group=button.dataset.bdxGroup;renderProduct();}
  };
  $('bdxProductGrid').onclick=event=>{
    const button=event.target.closest('[data-bdx-action]');
    if(!button)return;
    const row=button.closest('[data-stock-product-id]');
    action(row.dataset.stockProductId,row.dataset.stockVariant,button.dataset.bdxAction,
      window.KeySuiteProductActionNavigationV42317?.currentAssemblyAction?.())
      .catch(error=>{$('bdxProductStatus').textContent=error.message;});
  };
  $('bdxPriceRows').onclick=event=>{
    const button=event.target.closest('[data-bdx-save]');
    if(button)saveRow(button).catch(error=>{$('bdxPriceListMessage').textContent=error.message;});
  };
  window.addEventListener('keysuite-permissions-changed',()=>{
    clear();
    pageShown(document.querySelector('.page.active')?.id);
  });
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_CLEARED',clear);
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>{load().catch(()=>{});});
  window.KeySuiteBDX={pageShown,findPrice,rates,saveRate,renderPrices};
})();
