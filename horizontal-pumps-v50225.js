(() => {
  'use strict';

  const catalogue=window.KeySuitePumpCatalogue;
  const sealColumns=['ca_sic','sic_sic','tc_tic'];
  const saveIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg>';
  function createSeries(family, spec, groups) {
    const {prefix,slots:phases}=spec;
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
    const configurationSource = (product,slot) => spec.tank ? {} :
      {pump_material:catalogue.material(family,product,slot),motor_phase:catalogue.phase(slot)+'Ph'};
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
    async function selectSlots(name,columns,sort){
      if(!spec.vertical)return select(table(name),columns);
      const rows=[];
      for(let first=0;;first+=500){
        let request=client().from(table(name)).select(columns).eq('family',family);
        for(const field of sort)request=request.order(field);
        const {data,error}=await request.range(first,first+499);
        if(error)throw error;
        rows.push(...(data||[]));
        if(!data||data.length<500)return rows;
      }
    }

    async function load(){
      const current=context();
      if(!current||!client()||!brand())return null;
      if(cache?.current===current)return cache;
      if(pending?.current===current)return pending.promise;
      const request={current};
      const readPrices=canCost()||level('manage_price_list')!=='none';
      request.promise=Promise.all([
        select(table('models'),'id,model,product_group,kw,hp,inlet,outlet,max_pressure,inlet_pressure,stages,weight_kg'+(spec.tank?',capacity_l':'')+(family==='PM'?',max_rpm':'')),
        selectSlots('configurations','model_id,phase'+(spec.vertical?',default_rarity':''),['model_id','phase']),
        readPrices?selectSlots('prices','model_id,phase,currency,price,rarity',['model_id','phase','currency']):[],
        readPrices?select(table('rates'),'currency,multiplier'):[],
        readPrices&&spec.vertical?select('ks_vertical_seal_prices_v50231','company_id,seal_group,ca_sic,sic_sic,tc_tic'):[]
      ]).then(([models,configs,prices,multipliers,seals])=>{
        if(pending!==request||context()!==current)return null;
        const slotsByModel=new Map();
        for(const c of configs){
          if(!slotsByModel.has(c.model_id))slotsByModel.set(c.model_id,[]);
          slotsByModel.get(c.model_id).push(c);
        }
        const engineering=new Map((window.KeySuiteVerticalPumpData?.[family]?.models||[]).map(row=>[row.id,row]));
        const products=models.map(model=>{
          const slots=slotsByModel.get(model.id)||[];
          return {...model,engineering:engineering.get(model.id),phases:slots.map(c=>c.phase),
            defaultRarities:Object.fromEntries(slots.map(c=>[c.phase,c.default_rarity]))};
        });
        const compare=(a,b)=>spec.vertical?window.KeySuiteVerticalPumps.compare(a,b):catalogue.compare(family,a.model,b.model);
        products.sort((a,b)=>groups.indexOf(a.product_group)-groups.indexOf(b.product_group)||
          compare(a,b));
        const sealBooks=new Map();
        for(const seal of seals)if(seal.company_id||!sealBooks.has(seal.seal_group))sealBooks.set(seal.seal_group,seal);
        return cache={current,products,prices:new Map(prices.map(p=>[key(p.model_id,p.phase,p.currency),p])),
          multipliers:Object.fromEntries(multipliers.map(r=>[r.currency,Number(r.multiplier)])),sealBooks};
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
        rarityBook[currency]={[variant]:row?.rarity||catalogue.defaultRarity(family,product,phase)};
      }
      const stockRarity=currencies.map(currency=>rarityBook[currency][variant])
        .find(rarity=>rarity==='common'||rarity==='rare')||'many';
      const calc=window.KeySuitePricing.calculatePrice(book,variant,category,family,{
        ...options,customer,rarityBook,perCurrencyRarity:true,stockRarity,stockProductId:id,
        stockModel:model,stockVariant:variant,useSelectedBrand:false,v391_brand_id:String(selling.id)
      });
      if(!calc)return null;
      const material=catalogue.material(family,product,phase);
      const found={family,product:{...product,model},customer,category,material,variant,calc,
        sourceExtra:{model,stock_variant:variant,...configurationSource(product,phase)}};
      if(!spec.vertical)return found;
      const engineering=product.engineering;
      if(!engineering)return null;
      const sealKey=window.KeySuiteVerticalPumps.sealColumn(options.seal);
      const addon=cache.sealBooks.get(engineering.seal_group)?.[sealKey];
      if(addon==null)return null;
      const price=window.KeySuitePricing.priceVerticalPackage(calc,engineering,family,product.model,Number(addon),{...options,customer,category});
      return price?{...found,calc:price.calc,sourceExtra:{...found.sourceExtra,...price.source,
        technical_model:product.model,material_description:material+' / '+price.calc.sealDescription}}:null;
    }

    function description(product,phase){
      return catalogue.description(family,product,phase);
    }

    function verticalOptions(){
      return {seal:$('Seal')?.value,elastomer:$('Elastomer')?.value,bareShaft:!!$('BareShaft')?.checked};
    }
    async function action(id,variant,type,assemblyAction,selection){
      const app=window.KeySuiteApp, master=brand(), data=cache;
      const product=data?.products.find(p=>p.id===id);
      const phase=phases.find(p=>variant===phaseCode(p));
      if(!product?.phases.includes(phase)||!master||!canCost()||
        (type!=='cost'&&(!canQuote()||!app?.canEditQuotation?.(true)))||
        !app?.ensureQuotationPricingContext?.('price a '+family+' '+(spec.tank?'tank':'pump')))return;
      const opts=spec.vertical?(selection||verticalOptions()):{};
      const model=productName(product,phase),selling=commercialBrand(master,model,selection?.brandId);
      const customer=app.getPricingCustomer();
      if(!selling||!customer||!await window.KeySuiteV40001CustomerBrandSettings?.checkPriceAccess(selling.id,family,customer.id)){
        $('ProductStatus').textContent=family+' pricing is unavailable for this customer.';
        return;
      }
      await window.KeySuiteStockCost?.refresh();
      if(cache!==data||context()!==data.current||app.getPricingCustomer()?.id!==customer.id||
        String(commercialBrand(master,model,selection?.brandId)?.id)!==String(selling.id)||!brand())return;
      const found=findPrice(id,variant,{...opts,customer,v391_brand_id:selling.id,auditOnly:type==='cost',pricingMode:type==='assembly'?'assembly':'quotation'});
      const pricing=window.KeySuitePricing, presentation=window.KeySuiteCommercialIdentity;
      const oem=String(selling.id)!==String(master.id);
      const identity=oem?presentation?.captureSelection({family,model,base_model:model,keysuite_selling_brand_id:selling.id}).commercialIdentity:null;
      if(oem&&(!identity||String(identity.brandId)!==String(selling.id)))return;
      const rawDescription=spec.vertical?window.KeySuiteVerticalPumps.description(family,product,phase,opts):description(product,phase);
      const item={model:identity?.model||model,description:identity?presentation.description(rawDescription,identity):rawDescription,
        qty:1,unit:'unit',brand:selling.brand_name,brandId:selling.id,productFamily:family,unitPrice:found?.calc?.finalPrice??null,
        ...(identity?{commercialIdentity:identity}:{}),
        pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:family,product_id:id,
          model,variant,stock_variant:variant,...configurationSource(product,phase),
          v391_brand_id:String(selling.id),v41413_price_group_code:family,customer_id:customer.id},
        ...(spec.vertical?{pumpData:{...selection,family,model,base_model:product.model,keysuite_material:catalogue.material(family,product,phase),
          keysuite_seal:opts.seal,keysuite_elastomer:opts.elastomer,keysuite_bare_shaft:!!opts.bareShaft}}:{})};
      const reason=pricing.quoteBlockReason(found?.calc);
      if(type==='cost'&&found)await window.KeySuiteCostingAudit?.open(item,model+' Costing Audit');
      else if(type==='cost')$('ProductStatus').textContent=reason||family+' costing is unavailable.';
      else if(reason)$('ProductStatus').textContent=reason;
      else if(type==='quote')await window.KeySuiteManualPrice?.quote(item,reason);
      else if(type==='assembly')await window.KeySuiteAssembly?.addItem(item,
        spec.tank?{type:'system',section:'tank'}:{type:'pumpset',section:'pump',completePump:!opts.bareShaft},assemblyAction);
    }

    function renderProduct(){
      const master=brand();
      if(!cache||cache.current!==context()||!master)return;
      const supply=spec.tank?0:Number($(spec.vertical?'Material':'Supply').value),auto=$('Automatic');
      if(auto){
        if(supply===3)auto.value='no';
        auto.disabled=supply===3;
        auto.querySelector('option[value=yes]').disabled=supply===3;
      }
      const phase=supply===1&&auto?.value==='yes'?11:supply;
      const visible=cache.products.flatMap(p=>{
        if(!p.phases.includes(phase)||((spec.vertical||spec.grouped||group!==groups[0])&&p.product_group!==group))return [];
        if(spec.vertical&&$('Connection').value&&$('Connection').value!==p.outlet)return [];
        const model=productName(p,phase),selling=commercialBrand(master,model);
        if(!selling)return [];
        const display=String(selling.id)===String(master.id)?model:window.KeySuiteCommercialIdentity?.captureSelection({
          family,model,base_model:model,keysuite_selling_brand_id:selling.id
        }).commercialIdentity?.model;
        if(!display||(!searches(display,$('ModelSearch'))&&!searches(model,$('ModelSearch'))))return [];
        return [{p,model,display}];
      });
      $('Count').textContent=visible.length+' models';
      if(spec.vertical)$('SeriesTitle').textContent=group;
      $('Series').innerHTML=groups.map(label=>
        `<button type="button" data-horizontal-pump-group="${label}" aria-pressed="${label===group}" class="product-series-button ${label===group?'active':''}">${label}</button>`).join('');
      $('ProductGrid').innerHTML=visible.map(({p,model,display})=>{
        const layout=family==='SLK'?' slk-model-row complete-pump-model-row':spec.singleRow?' complete-pump-model-row':'';
        const connection=esc(catalogue.connection(family,p,' × '));
        const specifications=spec.tank
          ? `<span>${p.capacity_l} Litres · ${esc(p.product_group)} · ${connection} · ${p.max_pressure} Bar</span>`
          : spec.grouped
          ? `<span>${p.kw} kW / ${p.hp} HP · ${family==='PM'?p.max_rpm+' RPM':'2Pole'} · ${catalogue.phase(phase)}Ph · ${connection}</span>`
          : family==='BMB'
          ? `<span>${p.kw} kW / ${p.hp} HP · 2 Pole · ${catalogue.phase(phase)}Ph · ${connection}</span>`
          : family==='BWD'
          ? `<span>${Number(p.kw).toFixed(2)} kW / ${Number(p.hp).toFixed(2)} HP · 2 Pole · 1Ph · ${connection}</span>`
          : `<span>${Number(p.kw)} kW / ${family==='SLK'?Number(p.hp).toFixed(2):Number(p.hp)} HP</span><span>${connection}</span>`;
        return `<div class="product-model-row${layout}" data-stock-product-id="${esc(p.id)}" data-stock-model="${esc(model)}" data-stock-variant="${phaseCode(phase)}">
          <div class="horizontal-pump-model-details"><h3>${esc(display)}</h3>${spec.vertical?'':specifications}</div>
          <div class="product-model-actions product-action-slots">
            <button class="btn keysuite-cost-button" data-horizontal-pump-action="cost" data-product-action-slot="cost" type="button" ${canCost()?'':'disabled'}>Cost</button>
            ${spec.vertical&&p.engineering?'<button class="btn secondary product-action-button" data-horizontal-pump-action="curve" data-product-action-slot="curve" type="button">Curve</button>':''}
            <button class="btn action-assembly" data-horizontal-pump-action="assembly" data-product-action-slot="assembly" type="button" ${canQuote()?'':'disabled'}>Assembly</button>
            <button class="btn action-quote" data-horizontal-pump-action="quote" data-product-action-slot="quote" type="button" ${canQuote()?'':'disabled'}>Quote</button>
          </div></div>`;
      }).join('');
      window.KeySuitePhaseStock?.schedule();
    }

    function renderPrices(){
      if(!cache||cache.current!==context()||!brand())return;
      const currency=$('PriceCurrency').value, disabled=canEdit()?'':'disabled';
      let lastGroup;
      $('PriceRows').innerHTML=cache.products.filter(p=>searches(p.model,$('PriceSearch'))||
        p.phases.some(slot=>searches(productName(p,slot),$('PriceSearch')))).map(p=>{
        const groupHeading=spec.grouped&&lastGroup!==p.product_group
          ? `<tr><th scope="colgroup" colspan="${2*phases.length+2}">${esc(p.product_group)}</th></tr>`:'';
        lastGroup=p.product_group;
        const cells=phases.map(phase=>{
          if(!p.phases.includes(phase))return '<td colspan="2" class="muted">Unavailable</td>';
          const row=cache.prices.get(key(p.id,phase,currency)), model=productName(p,phase);
          const rarity=`<td><select data-horizontal-pump-rarity="${phase}" aria-label="${esc(model)} rarity" ${disabled}>${Object.entries(rarities)
            .filter(([code])=>code!=='fixed'||currency==='MYR').map(([code,label])=>
              `<option value="${code}" ${code===(row?.rarity||catalogue.defaultRarity(family,p,phase))?'selected':''}>${label}</option>`).join('')}</select></td>`;
          const input=`<td><div class="${spec.vertical?'currency-price-input':'bsi-amount'+(row?.price?' bsi-price-saved':'')}"><span>${currency}</span>
              <input data-horizontal-pump-price="${phase}" type="number" min="0.01" step="0.01" max="999999999999.99"
                aria-label="${esc(model)} source price" value="${esc(row?.price)}" ${disabled}></div></td>`;
          return spec.vertical?input+rarity:rarity+input;
        }).join('');
        return `${groupHeading}<tr data-horizontal-pump-model="${esc(p.id)}"><th scope="row">${esc(p.model)}</th>${cells}
          <td ${spec.vertical?'class="pricelist-row-actions"':''}><button type="button" class="btn ${spec.vertical?'icon-save-button':''}" aria-label="Save ${esc(p.model)}" data-horizontal-pump-save ${disabled}>${spec.vertical?saveIcon:'Save'}</button></td></tr>`;
      }).join('');
      if(spec.vertical)renderSeals();
    }

    function renderSeals(){
      $('SealRows').innerHTML=[...cache.sealBooks.values()].map(row=>
        `<tr data-seal-group="${esc(row.seal_group)}"><th scope="row">${spec.label} ${esc(row.seal_group)}</th>${sealColumns.map((code,i)=>
          `<td class="seal-price-cell"><div class="currency-price-input"><span>MYR</span><input type="number" min="0" max="9999999999.99" step="0.01" required aria-label="${esc(code)}" data-seal-column="${code}" value="${esc(row[code])}" ${i===0?'readonly':''} ${canEdit()?'':'disabled'}></div></td>`).join('')}
          <td class="pricelist-row-actions"><button type="button" class="btn icon-save-button" data-save-seal aria-label="Save seal group ${esc(row.seal_group)}" ${canEdit()?'':'disabled'}>${saveIcon}</button></td></tr>`).join('');
    }
    async function saveSeal(button){
      if(!canEdit()||!brand()||cache?.current!==context())return;
      const data=cache, row=button.closest('[data-seal-group]'), inputs=[...row.querySelectorAll('[data-seal-column]')];
      if(!inputs.every(input=>input.reportValidity()))return;
      const record={family,seal_group:row.dataset.sealGroup,
        ...Object.fromEntries(inputs.map(input=>[input.dataset.sealColumn,Number(input.value)]))};
      button.disabled=true;
      try{
        const {error}=await client().from('ks_vertical_seal_prices_v50231').upsert(record,
          {onConflict:'company_id,family,seal_group',defaultToNull:false});
        if(error)throw error;
        if(cache!==data||context()!==data.current)return;
        data.sealBooks.set(record.seal_group,record);
        $('PriceListMessage').textContent='Mechanical seal values saved.';
      }finally{button.disabled=!canEdit();}
    }

    async function saveRow(button){
      if(!canEdit()||!brand()||!cache||cache.current!==context())return;
      const row=button.closest('[data-horizontal-pump-model]'), inputs=[...row.querySelectorAll('[data-horizontal-pump-price]')];
      if(!inputs.every(input=>input.reportValidity()))return;
      const data=cache, currency=$('PriceCurrency').value;
      const product=data.products.find(p=>p.id===row.dataset.horizontalPumpModel);
      const records=inputs.map(input=>{
        const phase=Number(input.dataset.horizontalPumpPrice);
        return {family,model_id:row.dataset.horizontalPumpModel,phase,currency,price:input.value===''?null:Number(input.value),
          rarity:row.querySelector('[data-horizontal-pump-rarity="'+phase+'"]').value};
      }).filter(r=>r.price!==null||r.rarity!==catalogue.defaultRarity(family,product,r.phase)||data.prices.has(key(r.model_id,r.phase,r.currency)));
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
          if(product){
            if(spec.vertical){
              const field=$('Connection'),selected=field.value;
              const connections=[...new Set(data.products.map(product=>product.outlet))].sort((a,b)=>catalogue.compare('',a,b));
              field.replaceChildren(new Option('All catalogue connections',''),...connections.map(label=>new Option(label,label)));
              if(connections.includes(selected))field.value=selected;
            }
            renderProduct();
          }
          else window.KeySuitePriceList?.renderBrhSettings(prefix);
        }
      }catch(error){feedback.textContent=family+' catalogue unavailable. '+error.message;}
    }

    function clear(){
      cache=pending=null;
      for(const id of ['ProductGrid','PriceRows','Count'])$(id).replaceChildren();
      $('SealRows')?.replaceChildren();
      for(const id of ['UsdMultiplier','RmbMultiplier'])$(id).value='';
    }
    if($('Supply'))$('Supply').onchange=renderProduct;
    if($('Automatic'))$('Automatic').onchange=renderProduct;
    for(const field of ['Material','Connection'])if($(field))$(field).onchange=renderProduct;
    $('ModelSearch').oninput=renderProduct;
    $('PriceSearch').oninput=renderPrices;
    $('Series').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-group]');
      if(button){
        group=button.dataset.horizontalPumpGroup;
        const supply=$('Supply');
        if(spec.grouped&&supply&&!cache?.products.some(p=>p.product_group===group&&p.phases.includes(Number(supply.value)))){
          const available=cache?.products.find(p=>p.product_group===group)?.phases[0];
          if(available!=null)supply.value=String(available);
        }
        renderProduct();
      }
    };
    $('ProductGrid').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-action]');
      if(!button)return;
      const row=button.closest('[data-stock-product-id]');
      if(button.dataset.horizontalPumpAction==='curve'){
        const product=cache?.products.find(p=>p.id===row.dataset.stockProductId);
        const selling=product&&brand()&&commercialBrand(brand(),row.dataset.stockModel);
        if(selling)window.KeySuiteVerticalPumps.open(family,product.model,{
          ...verticalOptions(),slot:Number($('Material').value),brandId:selling.id
        });
        return;
      }
      action(row.dataset.stockProductId,row.dataset.stockVariant,button.dataset.horizontalPumpAction,
        window.KeySuiteProductActionNavigationV42317?.currentAssemblyAction?.())
        .catch(error=>{$('ProductStatus').textContent=error.message;});
    };
    $('PriceRows').onclick=event=>{
      const button=event.target.closest('[data-horizontal-pump-save]');
      if(button)saveRow(button).catch(error=>{$('PriceListMessage').textContent=error.message;});
    };
    if($('SealRows'))$('SealRows').onclick=event=>{
      const button=event.target.closest('[data-save-seal]');
      if(button)saveSeal(button).catch(error=>{$('PriceListMessage').textContent=error.message;});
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
    async function routeCurve(payload,route){
      const data=await load();
      const product=data?.products.find(row=>row.model===payload.base_model);
      if(!product)return;
      return action(product.id,phaseCode(payload.slot),route==='assembly'?'assembly':'quote',
        window.KeySuiteProductActionNavigationV42317?.currentAssemblyAction?.(),payload);
    }
    return {pageShown,findPrice,rates,saveRate,renderPrices,routeCurve};
  }

  window.KeySuiteHorizontalPumps=Object.fromEntries(Object.entries(catalogue.families).map(([family,spec])=>[
    family,createSeries(family,spec,family==='BGH'
      ? ['All BGH','BGH 2','BGH 4','BGH 8','BGH 12','BGH 16','BGH 20']
      : spec.vertical?Object.keys(window.KeySuiteVerticalPumpData[family].curves)
      : spec.grouped?spec.groups:['All '+spec.label,...(spec.groups||[])])
  ]));
})();
