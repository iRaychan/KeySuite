(() => {
  'use strict';

  const catalogue=window.KeySuitePumpCatalogue;
  function createSeries(family, spec, groups) {
    const {prefix,material,slots:phases}=spec;
    const productPage='product'+prefix[0].toUpperCase()+prefix.slice(1);
    const $ = suffix => document.getElementById(prefix+suffix);
    const pricePage = prefix+'PriceList';
    const table = name => 'ks_horizontal_pump_'+name;
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
    const currencies = ['MYR','USD','RMB'];
    const rarities = {many:'Many',common:'Common',rare:'Rare',fixed:'Fixed'};
    const context = () => window.KEYSUITE_SECURE_DATA;
    const client = () => window.KeySuiteAuth?.getClient?.();
    const level = name => window.KeySuitePermissions?.level(name) || 'none';
    const canEdit = () => level('manage_price_list') === 'full';
    const canCost = () => ['view','full'].includes(level('view_costing_breakdown'));
    const canQuote = () => canCost() && level('create_quotations') === 'full';
    const phaseCode = slot => catalogue.slotCode(family,slot);
    const configurationSource = slot => spec.tank ? {} :
      {pump_material:material,motor_phase:catalogue.phase(slot)+'Ph'};
    const productName = (product,slot) => catalogue.productName(family,product.model,slot);
    const key = (id,phase,currency) => [id,phase,currency].join('|');
    const searches = (name,input) => name.toLowerCase().replace(/\s+/g,'').includes(input.value.toLowerCase().replace(/\s+/g,''));
    let cache, pending, group = groups[0];

    function brand(){
      const row=window.KeySuiteV391?.state?.brands?.find(b=>b.active!==false&&/^b\.g\.reich$/i.test(b.brand_name));
      return row&&window.KeySuiteAuthority?.isBrandSeriesAllowed(row.id,family)?row:null;
    }

    function commercialBrand(master, productModel, requestedId){
      const state=window.KeySuiteV391?.state;
      const id=requestedId||(state?.selectedFamily===family?state.selectedBrandId:'')||master.id;
      if(String(id)===String(master.id))return master;
      const selling=state?.brands?.find(row=>String(row.id)===String(id)&&row.active!==false);
      if(!selling||/^(master|independent)$/i.test(selling.brand_type||'')||
        /^(keylargo|gws|dp|b\.g\.reich)$/i.test(String(selling.brand_key||'').trim())||
        !window.KeySuiteAuthority?.isBrandSeriesAllowed(selling.id,family))return null;
      const model=productModel.trim().toUpperCase();
      return state.mappings?.some(mapping=>{
        const series=String(mapping.master_series||'').trim().toUpperCase();
        return series&&String(mapping.brand_id)===String(selling.id)&&mapping.active!==false&&
          String(mapping.master_family||'').trim().toUpperCase()===family&&
          (model===series||model.startsWith(series+' ')||model.startsWith(series+'-'));
      })?selling:null;
    }

    async function select(table,columns){
      const {data,error}=await client().from(table).select(columns).eq('family',family);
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
        select(table('models'),'id,model,product_group,kw,hp,inlet,outlet,max_pressure,inlet_pressure,stages,weight_kg'+(spec.tank?',capacity_l':'')),
        select(table('configurations'),'model_id,phase'),
        readPrices?select(table('prices'),'model_id,phase,currency,price,rarity'):[],
        readPrices?select(table('rates'),'currency,multiplier'):[]
      ]).then(([models,configs,prices,multipliers])=>{
        if(pending!==request||context()!==current)return null;
        const products=models.map(model=>({...model,phases:configs.filter(c=>c.model_id===model.id).map(c=>c.phase)}));
        products.sort((a,b)=>groups.indexOf(a.product_group)-groups.indexOf(b.product_group)||
          catalogue.compare(family,a.model,b.model));
        return cache={current,products,prices:new Map(prices.map(p=>[key(p.model_id,p.phase,p.currency),p])),
          multipliers:Object.fromEntries(multipliers.map(r=>[r.currency,Number(r.multiplier)]))};
      }).finally(()=>{if(pending===request)pending=null;});
      pending=request;
      return request.promise;
    }

    const rates = () => ({MYR:1,STOCK:1,...(cache?.current===context()?cache?.multipliers:{})});

    function findPrice(id,variant,options={}){
      const master=brand(), product=cache?.products.find(p=>p.id===id);
      const phase=phases.find(p=>variant===phaseCode(p));
      const customer=options.customer||window.KeySuiteApp?.getPricingCustomer?.();
      const category=options.category||context()?.categories?.find(c=>String(c.id)===String(customer?.pricingCategoryId));
      if(!canCost()||cache?.current!==context()||!product?.phases.includes(phase)||!customer||!category||!master)return null;
      const model=productName(product,phase);
      const selling=commercialBrand(master,model,options.v391_brand_id);
      if(!selling)return null;
      const book={},rarityBook={}, multipliers=rates();
      for(const currency of currencies){
        const row=cache.prices.get(key(id,phase,currency));
        book[currency]={[variant]:multipliers[currency]>0?row?.price??null:null};
        rarityBook[currency]={[variant]:row?.rarity||'many'};
      }
      const stockRarity=currencies.map(currency=>rarityBook[currency][variant])
        .find(rarity=>rarity==='common'||rarity==='rare')||'many';
      const calc=window.KeySuitePricing.calculatePrice(book,variant,category,family,{
        ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity,stockProductId:id,
        stockModel:model,stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(selling.id)
      });
      return calc?{family,product:{...product,model},customer,category,material,variant,calc,
        sourceExtra:{model,stock_variant:variant,...configurationSource(phase)}}:null;
    }

    function description(product,phase){
      return catalogue.description(family,product,phase);
    }

    async function action(id,variant,type,assemblyAction){
      const app=window.KeySuiteApp, master=brand(), data=cache;
      const product=data?.products.find(p=>p.id===id);
      const phase=phases.find(p=>variant===phaseCode(p));
      if(!product?.phases.includes(phase)||!master||!canCost()||
        (type!=='cost'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
        !app?.ensureQuotationPricingContext?.('price a '+family+' '+(spec.tank?'tank':'pump')))return;
      const model=productName(product,phase),selling=commercialBrand(master,model);
      const customer=app.getPricingCustomer();
      if(!selling||!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(selling.id,family,customer.id)){
        $('ProductStatus').textContent=family+' pricing is unavailable for this customer.';
        return;
      }
      await window.KeySuiteStockCost?.refresh();
      if(cache!==data||context()!==data.current||app.getPricingCustomer()?.id!==customer.id||
        String(commercialBrand(master,model)?.id)!==String(selling.id)||!brand())return;
      const found=findPrice(id,variant,{customer,v391_brand_id:selling.id,auditOnly:type==='cost',pricingMode:type==='assembly'?'assembly':'quotation'});
      const pricing=window.KeySuitePricing, presentation=window.KeySuiteCommercialIdentity;
      const oem=String(selling.id)!==String(master.id);
      const identity=oem?presentation?.captureSelection({family,model,base_model:model,keysuite_selling_brand_id:selling.id}).commercialIdentity:null;
      if(oem&&(!identity||String(identity.brandId)!==String(selling.id)))return;
      const rawDescription=description(product,phase);
      const item={model:identity?.model||model,description:identity?presentation.description(rawDescription,identity):rawDescription,
        qty:1,unit:'unit',brand:selling.brand_name,brandId:selling.id,productFamily:family,unitPrice:found?.calc?.finalPrice??null,
        ...(identity?{commercialIdentity:identity}:{}),
        pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:family,product_id:id,
          model,variant,stock_variant:variant,...configurationSource(phase),
          v391_brand_id:String(selling.id),v41413_price_group_code:family,customer_id:customer.id}};
      const reason=pricing.quoteBlockReason(found?.calc);
      if(type==='cost'&&found)await window.KeySuiteCostingAudit?.open(item,model+' Costing Audit');
      else if(type==='cost')$('ProductStatus').textContent=reason||family+' costing is unavailable.';
      else if(reason)$('ProductStatus').textContent=reason;
      else if(type==='quote')await window.KeySuiteManualPrice?.quote(item,reason);
      else if(type==='assembly')await window.KeySuiteAssembly?.addItem(item,
        spec.tank?{type:'system',section:'tank'}:{type:'pumpset',section:'pump',completePump:true},assemblyAction);
    }

    function renderProduct(){
      const master=brand();
      if(!cache||cache.current!==context()||!master)return;
      const supply=spec.tank?0:Number($('Supply').value),auto=$('Automatic');
      if(auto){
        if(supply===3)auto.value='no';
        auto.disabled=supply===3;
        auto.querySelector('option[value=yes]').disabled=supply===3;
      }
      const phase=supply===1&&auto?.value==='yes'?11:supply;
      const visible=cache.products.flatMap(p=>{
        if(!p.phases.includes(phase)||(group!==groups[0]&&p.product_group!==group))return [];
        const model=productName(p,phase),selling=commercialBrand(master,model);
        if(!selling)return [];
        const display=String(selling.id)===String(master.id)?model:window.KeySuiteCommercialIdentity?.captureSelection({
          family,model,base_model:model,keysuite_selling_brand_id:selling.id
        }).commercialIdentity?.model;
        if(!display||(!searches(display,$('ModelSearch'))&&!searches(model,$('ModelSearch'))))return [];
        return [{p,model,display}];
      });
      $('Count').textContent=visible.length+' models';
      $('Series').innerHTML=groups.map(label=>
        `<button type="button" data-horizontal-pump-group="${label}" aria-pressed="${label===group}" class="product-series-button ${label===group?'active':''}">${label}</button>`).join('');
      $('ProductGrid').innerHTML=visible.map(({p,model,display})=>{
        const layout=family==='SLK'?' slk-model-row complete-pump-model-row':spec.singleRow?' complete-pump-model-row':'';
        const connection=esc(catalogue.connection(family,p,' × '));
        const specifications=spec.tank
          ? `<span>${p.capacity_l} Litres · ${esc(p.product_group)} · ${connection} · ${p.max_pressure} Bar</span>`
          : family==='BMB'
          ? `<span>${p.kw} kW / ${p.hp} HP · 2 Pole · ${catalogue.phase(phase)}Ph · ${connection}</span>`
          : family==='BWD'
          ? `<span>${Number(p.kw).toFixed(2)} kW / ${Number(p.hp).toFixed(2)} HP · 2 Pole · 1Ph · ${connection}</span>`
          : `<span>${Number(p.kw)} kW / ${family==='SLK'?Number(p.hp).toFixed(2):Number(p.hp)} HP</span><span>${connection}</span>`;
        return `<div class="product-model-row${layout}" data-stock-product-id="${esc(p.id)}" data-stock-model="${esc(model)}" data-stock-variant="${phaseCode(phase)}">
          <div class="horizontal-pump-model-details"><h3>${esc(display)}</h3>${specifications}</div>
          <div class="product-model-actions product-action-slots">
            <button class="btn keysuite-cost-button" data-horizontal-pump-action="cost" data-product-action-slot="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
            <button class="btn action-assembly" data-horizontal-pump-action="assembly" data-product-action-slot="assembly" type="button" ${canQuote()?'':'disabled'}>Assembly</button>
            <button class="btn action-quote" data-horizontal-pump-action="quote" data-product-action-slot="quote" type="button" ${canQuote()?'':'disabled'}>Quote</button>
          </div></div>`;
      }).join('');
      window.KeySuitePhaseStock?.schedule();
    }

    function renderPrices(){
      if(!cache||cache.current!==context()||!brand())return;
      const currency=$('PriceCurrency').value, disabled=canEdit()?'':'disabled';
      $('PriceRows').innerHTML=cache.products.filter(p=>searches(p.model,$('PriceSearch'))||
        p.phases.some(slot=>searches(productName(p,slot),$('PriceSearch')))).map(p=>{
        const cells=phases.map(phase=>{
          if(!p.phases.includes(phase))return '<td colspan="2" class="muted">Unavailable</td>';
          const row=cache.prices.get(key(p.id,phase,currency)), model=productName(p,phase);
          return `<td><select data-horizontal-pump-rarity="${phase}" aria-label="${esc(model)} rarity" ${disabled}>${Object.entries(rarities)
            .filter(([code])=>code!=='fixed'||currency==='MYR').map(([code,label])=>
              `<option value="${code}" ${code===(row?.rarity||'many')?'selected':''}>${label}</option>`).join('')}</select></td>
            <td><div class="bsi-amount${row?.price?' bsi-price-saved':''}"><span>${currency}</span>
              <input data-horizontal-pump-price="${phase}" type="number" min="0.01" step="0.01" max="999999999999.99"
                aria-label="${esc(model)} source price" value="${esc(row?.price)}" ${disabled}></div></td>`;
        }).join('');
        return `<tr data-horizontal-pump-model="${esc(p.id)}"><th scope="row">${esc(p.model)}</th>${cells}
          <td><button type="button" class="btn" data-horizontal-pump-save ${disabled}>Save</button></td></tr>`;
      }).join('');
    }

    async function saveRow(button){
      if(!canEdit()||!brand()||!cache||cache.current!==context())return;
      const row=button.closest('[data-horizontal-pump-model]'), inputs=[...row.querySelectorAll('[data-horizontal-pump-price]')];
      if(!inputs.every(input=>input.reportValidity()))return;
      const data=cache, currency=$('PriceCurrency').value;
      const records=inputs.map(input=>{
        const phase=Number(input.dataset.horizontalPumpPrice);
        return {family,model_id:row.dataset.horizontalPumpModel,phase,currency,price:input.value===''?null:Number(input.value),
          rarity:row.querySelector('[data-horizontal-pump-rarity="'+phase+'"]').value};
      }).filter(r=>r.price!==null||r.rarity!=='many'||data.prices.has(key(r.model_id,r.phase,r.currency)));
      if(!records.length)return;
      if(records.some(r=>r.rarity==='fixed'&&r.price===null))throw Error('A Fixed MYR entry requires a source price.');
      button.disabled=true;
      try{
        const {error}=await client().from(table('prices')).upsert(records,{onConflict:'company_id,family,model_id,phase,currency',defaultToNull:false});
        if(error)throw error;
        if(cache!==data||context()!==data.current)return;
        for(const r of records)data.prices.set(key(r.model_id,r.phase,r.currency),r);
        $('PriceListMessage').textContent='Source prices saved.';
        if(button.isConnected&&$('PriceCurrency').value===currency)renderPrices();
      }finally{button.disabled=!canEdit();}
    }

    async function saveRate(currency,multiplier){
      const data=cache;
      if(!canEdit()||!brand()||!data||data.current!==context())throw Error(family+' Pricelist access is unavailable.');
      if(!['USD','RMB'].includes(currency)||!Number.isFinite(multiplier)||multiplier<0.000001||multiplier>999999.999999||
        Number(multiplier.toFixed(6))!==multiplier)throw Error('Enter a positive multiplier with at most six decimal places.');
      const {error}=await client().from(table('rates')).upsert({family,currency,multiplier},{onConflict:'company_id,family,currency',defaultToNull:false});
      if(error)throw error;
      if(cache!==data||context()!==data.current)throw Error('Your session changed. Reload the '+family+' Pricelist.');
      data.multipliers[currency]=multiplier;
    }

    async function pageShown(page){
      if(![productPage,pricePage].includes(page))return;
      const product=page===productPage, feedback=$(product?'ProductStatus':'PriceListMessage');
      try{
        if(!cache||cache.current!==context())feedback.textContent='Loading '+family+' catalogue…';
        const data=await load();
        if(!document.getElementById(page).classList.contains('active'))return;
        feedback.textContent=data?.products.length?'':family+' is unavailable under your current series assignment.';
        if(data){
          if(product)renderProduct();
          else window.KeySuitePriceList?.renderBrhSettings(prefix);
        }
      }catch(error){feedback.textContent=family+' catalogue unavailable. '+error.message;}
    }

    function clear(){
      cache=pending=null;
      for(const id of ['ProductGrid','PriceRows','Count'])$(id).replaceChildren();
      for(const id of ['UsdMultiplier','RmbMultiplier'])$(id).value='';
    }
    if($('Supply'))$('Supply').onchange=renderProduct;
    if($('Automatic'))$('Automatic').onchange=renderProduct;
    $('ModelSearch').oninput=renderProduct;
    $('PriceSearch').oninput=renderPrices;
    $('Series').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-group]');
      if(button){group=button.dataset.horizontalPumpGroup;renderProduct();}
    };
    $('ProductGrid').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-action]');
      if(!button)return;
      const row=button.closest('[data-stock-product-id]');
      action(row.dataset.stockProductId,row.dataset.stockVariant,button.dataset.horizontalPumpAction,
        window.KeySuiteProductActionNavigationV42317?.currentAssemblyAction?.())
        .catch(error=>{$('ProductStatus').textContent=error.message;});
    };
    $('PriceRows').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-save]');
      if(button)saveRow(button).catch(error=>{$('PriceListMessage').textContent=error.message;});
    };
    function prepareCurrentSeries(){
      const page=document.querySelector('.page.active')?.id;
      if(page===productPage||page===pricePage)void pageShown(page);
      else load().catch(()=>{});
    }
    window.addEventListener('keysuite-permissions-changed',()=>{
      clear();
      prepareCurrentSeries();
    });
    window.addEventListener('KEYSUITE_AUTH_CONTEXT_CLEARED',clear);
    window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',prepareCurrentSeries);
    window.addEventListener('KEYSUITE_BRANDS_READY',prepareCurrentSeries);
    window.addEventListener('KEYSUITE_AUTHORITY_CHANGED',()=>{
      if(!brand())clear();
      else prepareCurrentSeries();
    });
    return {pageShown,findPrice,rates,saveRate,renderPrices};
  }

  window.KeySuiteHorizontalPumps=Object.fromEntries(Object.entries(catalogue.families).map(([family,spec])=>[
    family,createSeries(family,spec,family==='BGH'
      ? ['All BGH','BGH 2','BGH 4','BGH 8','BGH 12','BGH 16','BGH 20'] : ['All '+spec.label,...(spec.groups||[])])
  ]));
})();
