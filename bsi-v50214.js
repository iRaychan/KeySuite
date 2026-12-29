(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[char]);
  const currencies = ['MYR','USD','RMB'];
  const phases = ['1Ph','3Ph'];
  const materials = {SS304:'Stainless Steel 304', SS316:'Stainless Steel 316'};
  const faces = {'Car/Cer':'Carbon / Ceramic', 'Car/SiC':'Carbon / SiC', 'SiC/SiC':'SiC / SiC', 'TC/TC':'TC / TC'};
  const elastomers = ['Viton','EPDM','NBR'];
  const rarityLabels = {many:'Many',common:'Common',rare:'Rare',fixed:'Fixed'};
  const priceKey = (id,currency) => id+':'+currency;
  const prefix = material => material==='SS316'?'BSIN':'BSI';
  const searchKey = value => String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const secure = () => window.KEYSUITE_SECURE_DATA;
  const can = name => ['full','view'].includes(window.KeySuitePermissions?.level(name));
  const canQuote = () => can('view_costing_breakdown') && window.KeySuitePermissions?.level('create_quotations')==='full';
  const quoteRestriction = 'BSI quotation changes require both Costing and Quotation authority.';
  const familyOf=item=>String(item?.pricingSource?.product_family||item?.productFamily||'').toUpperCase();
  const isQuoteItem=item=>familyOf(item)!=='ASSEMBLY'&&
    (familyOf(item)==='BSI'||/(^|\s)BSIN?\s+\d/i.test(String(item?.model||'')));
  const containsPump=item=>isQuoteItem(item)||
    (item?.pricingSource?.assembly_items||item?.pumpsetData?.bom||[]).some(containsPump);
  const canChangeQuoteItem = item => !containsPump(item) || canQuote();
  function localQuoteItem(item) {
    if (!isQuoteItem(item)) return item;
    const source=item.pricingSource||{};
    const publicKeys=['product_family','product_id','variant','pump_material','motor_phase','seal_faces','seal_elastomer',
      'v391_brand_id','v41413_price_group_code','bsi_audit_ref','manual_override','quotation_manual_unit_price'];
    return {model:item.model,description:item.description,qty:item.qty,unitPrice:item.unitPrice,unit:item.unit,
      brand:item.brand,brandId:item.brandId,productFamily:'BSI',deliverySettings:item.deliverySettings,
      displayHeader:item.displayHeader,itemHeader:item.itemHeader,internalRemark:item.internalRemark,
      pricingSource:Object.fromEntries(publicKeys.filter(key=>Object.hasOwn(source,key)).map(key=>[key,source[key]]))};
  }
  const canEdit = () => window.KeySuitePermissions?.level('manage_price_list')==='full';
  const matching = (query,...labels) => labels.some(label=>searchKey(label).includes(searchKey(query)));
  let current, pending, pendingSecure, series = 'ALL';

  function context() {
    const api = window.KeySuiteV391;
    const brand = api?.state?.brands?.find(row=>row.active!==false && /^b\.g\.reich$/i.test(row.brand_name));
    if (!brand || !window.KeySuiteAuthority?.isBrandSeriesAllowed(brand.id,'BSI')) return null;
    const selected = api.brandContext(brand.id,'BSI','','BSI');
    return selected?.id===String(brand.id)?selected:null;
  }

  async function read(client,relation,columns) {
    const response = await client.from(relation).select(columns);
    if (response.error) throw response.error;
    return response.data||[];
  }

  async function load() {
    const data = secure();
    const client = window.KeySuiteAuth?.getClient?.();
    if (!data || !client) return null;
    if (current?.data===data) return current;
    if (pending && pendingSecure===data) return pending;
    pendingSecure = data;
    const mayReadPrices = can('view_costing_breakdown') || can('manage_price_list');
    const request = Promise.all([
      read(client,'ks_bsi_models','id,series,kw,hp,inlet,outlet,source_row'),
      read(client,'ks_bsi_skus','id,model_id,material,phase,model'),
      read(client,'ks_bsi_seals','code,face,elastomer,label,standard'),
      ...(mayReadPrices?[
        read(client,'ks_bsi_prices','sku_id,currency,price,rarity'),
        read(client,'ks_bsi_rates','currency,multiplier'),
        read(client,'ks_bsi_seal_adjustments','seal_code,amount')
      ]:[[],[],[]])
    ]).then(([models,skus,seals,prices,rates,adjustments])=>{
      if (data!==secure() || pending!==request) return null;
      models.sort((a,b)=>window.KeySuitePumpCatalogue.compare('BSI',a.model,b.model)||a.source_row-b.source_row);
      const byModel = new Map(models.map(model=>[model.id,model]));
      for (const sku of skus) sku.base = byModel.get(sku.model_id);
      return current = {data,models,skus,seals:seals.map(seal=>({...seal,label:seal.label.replaceAll('Â·','·')})),
        prices:new Map(prices.map(row=>[priceKey(row.sku_id,row.currency),row])),
        rates:new Map(rates.map(row=>[row.currency,Number(row.multiplier)])),
        adjustments:new Map(adjustments.map(row=>[row.seal_code,Number(row.amount)]))
      };
    }).finally(()=>{if (pending===request) pending=null;});
    pending = request;
    return request;
  }

  function rates() {
    const data = secure()||{};
    const stored = current?.data===data?current.rates:null;
    return {MYR:1, USD:stored?.get('USD')??Number(data.usd_multiplier??5.8), RMB:stored?.get('RMB')??Number(data.rmb_multiplier??.65)};
  }

  const stockVariant = sku => prefix(sku.material)+':'+sku.phase;
  function findPrice(id,options={}) {
    if (!current || current.data!==secure()) return null;
    const product = current.skus.find(sku=>sku.id===id);
    const seal = current.seals.find(row=>row.code===options.sealCode);
    const customer = options.customer||window.KeySuiteApp?.getPricingCustomer?.();
    const category = options.category||secure()?.categories?.find(row=>row.id===customer?.pricingCategoryId);
    const brandId = options.v391_brand_id||context()?.id;
    if (!product || !seal || !customer || !category || !brandId) return null;
    const book = {}, rarityBook = {};
    for (const currency of currencies) {
      const row = current.prices.get(priceKey(id,currency));
      book[currency] = {[seal.code]:row?.price??null};
      rarityBook[currency] = {[seal.code]:row?.rarity??'many'};
    }
    const amount = seal.standard?0:current.adjustments.get(seal.code);
    const stockRarity=currencies.map(currency=>rarityBook[currency][seal.code]).find(value=>value!=='fixed'&&value!=='many')||'many';
    const pricing = window.KeySuitePricing;
    const settings = {
      ...options,customer,rarityBook,stockRarity,perCurrencyRarity:true,stockProductId:id,stockVariant:stockVariant(product),
      useSelectedBrand:false,v391_brand_id:brandId
    };
    const base = pricing.calculatePrice(book,seal.code,category,'BSI',settings);
    const calc = amount>0 && base && !base.fixedPrice
      ? pricing.calculatePrice(book,seal.code,category,'BSI',{...settings,sourceAccessory:{amount,label:seal.label}}) : base;
    if (!calc) return null;
    if (amount==null && !calc.fixedPrice) {
      calc.componentPricingError = 'Enter the BSI seal adjustment before quoting this configuration.';
      calc.finalPrice = null;
    }
    return {family:'BSI',product,customer,category,material:product.material,variant:seal.code,calc,
      sourceExtra:{pump_material:product.material,motor_phase:product.phase,seal_faces:seal.face,seal_elastomer:seal.elastomer}};
  }

  function description(sku,seal) {
    const supply = sku.phase==='1Ph'?'240V / 1Ph / 50Hz':'415V / 3Ph / 50Hz';
    return [
      'B.G.Reich Horizontal Multistage Pump Model: '+sku.model,
      'c/w\t'+sku.base.hp+' HP ('+sku.base.kw+' kW) Motor ('+supply+')',
      'Suction & Discharge: '+sku.base.inlet+' x '+sku.base.outlet,
      'Material: '+materials[sku.material]+' / Mechanical Seal - '+seal.label
    ].join('\n');
  }

  async function action(sku,seal,type) {
    const status = $('bsiProductStatus');
    status.textContent = '';
    const app = window.KeySuiteApp;
    if (type!=='cost' && !canQuote()) {status.textContent=quoteRestriction;return;}
    if (!sku || !seal || (type==='cost' && !can('view_costing_breakdown')) ||
        (type!=='cost' && !app?.canEditQuotation?.(true)) || !app?.ensureQuotationPricingContext?.('price a BSI pump')) return;
    const brand = context(), customer = app.getPricingCustomer();
    const prefs = window.KeySuiteV40001CustomerBrandSettings;
    if (!brand || !customer || !await prefs?.checkPriceAccess(brand.id,'BSI',customer.id)) {
      status.textContent = 'BSI pricing is unavailable for this customer.';
      return;
    }
    await window.KeySuiteStockCost?.refresh();
    if (app.getPricingCustomer()?.id!==customer.id || context()?.id!==brand.id) return;
    const found = findPrice(sku.id,{customer,v391_brand_id:brand.id,sealCode:seal.code,
      pricingMode:type==='assembly'?'assembly':'quotation',auditOnly:type==='cost'});
    const pricing = window.KeySuitePricing;
    const identity = window.KeySuiteCommercialIdentity?.captureSelection({
      family:'BSI',model:sku.model,base_model:sku.model,product_id:sku.id
    },null,brand)?.commercialIdentity;
    const item = {
      model:sku.model,qty:1,unit:'unit',brand:'B.G.Reich',brandId:brand.id,productFamily:'BSI',
      commercialIdentity:identity?{...identity,model:sku.model}:undefined,description:description(sku,seal),
      unitPrice:found?.calc.finalPrice??null,
      pricingSource:{...(found?pricing.sourceSnapshot(found):{}),product_family:'BSI',product_id:sku.id,
        model:sku.model,variant:seal.code,stock_variant:stockVariant(sku),pump_material:sku.material,motor_phase:sku.phase,
        seal_faces:seal.face,seal_elastomer:seal.elastomer,v391_brand_id:brand.id,v41413_price_group_code:'BSI'}
    };
    if (type==='cost') {
      if (found?.calc && !found.calc.componentPricingError) window.KeySuiteCostingAudit?.open(item,sku.model+' Costing Audit');
      else status.textContent = pricing.quoteBlockReason(found?.calc);
      return;
    }
    const reason=pricing.quoteBlockReason(found?.calc);
    if(type==='assembly'){
      if(reason){status.textContent=reason;return;}
      await window.KeySuiteAssembly?.addItem(item,{type:'pumpset',section:'pump',completePump:true});
      return;
    }
    await window.KeySuiteManualPrice?.quote(item,reason);
  }

  function option(value,label) {
    return '<option value="'+escape(value)+'">'+escape(label)+'</option>';
  }
  function setOptions(select,values) {
    const selected = select.value;
    select.innerHTML = values.map(([value,label])=>option(value,label)).join('');
    if (values.some(([value])=>value===selected)) select.value=selected;
  }
  function renderProduct(data) {
    const material = $('bsiMaterial').value;
    const phase = $('bsiPhase').value;
    const facesControl = $('bsiSeal'), elastomerControl = $('bsiElastomer');
    const faceValues = [...new Set(data.seals.map(row=>row.face))].sort((a,b)=>
      (a==='Car/Cer'?-1:b==='Car/Cer'?1:a.localeCompare(b)));
    setOptions(facesControl,faceValues.map(face=>[face,faces[face]||face]));
    const seals = data.seals.filter(row=>row.face===facesControl.value)
      .sort((a,b)=>elastomers.indexOf(a.elastomer)-elastomers.indexOf(b.elastomer));
    setOptions(elastomerControl,seals.map(row=>[row.elastomer,row.elastomer]));
    const seal = seals.find(row=>row.elastomer===elastomerControl.value);
    const titles = ['ALL',...new Set(data.models.map(row=>String(row.series)))];
    $('bsiSeries').innerHTML = titles.map(value=>'<button type="button" class="product-series-button'+(series===value?' active':'')+
      '" data-bsi-series="'+value+'">'+(value==='ALL'?'All BSI':'BSI '+value)+'</button>').join('');
    const query = $('bsiModelSearch').value;
    const skus = data.skus.filter(sku=>sku.material===material && sku.phase===phase &&
      (series==='ALL'||String(sku.base.series)===series) &&
      matching(query,sku.model,sku.base.id)).sort((a,b)=>window.KeySuitePumpCatalogue.compare('BSI',a.model,b.model)||a.base.source_row-b.base.source_row);
    $('bsiCount').textContent = skus.length+' models';
    $('bsiProductStatus').textContent = canQuote() ? '' : quoteRestriction;
    $('bsiProductGrid').innerHTML = skus.map(sku=>'<div class="product-model-row" data-stock-product-id="'+escape(sku.id)+
      '" data-stock-model="'+escape(sku.model)+'" data-stock-variant="'+escape(stockVariant(sku))+'"><h3>'+escape(sku.model)+
      '</h3><div class="product-model-actions product-action-slots"><button class="keysuite-cost-button btn" data-product-action-slot="cost" data-bsi-action="cost" type="button" '+
      (can('view_costing_breakdown')?'':'disabled')+'>Cost</button><span data-product-action-slot="curve" aria-hidden="true"></span>'+
      '<button class="btn action-assembly" data-product-action-slot="assembly" data-bsi-action="assembly" type="button" '+
      (canQuote()?'':'disabled aria-describedby="bsiProductStatus"')+'>Assembly</button>'+
      '<button class="action-quote btn" data-product-action-slot="quote" data-bsi-action="quote" type="button" '+(canQuote()?'':'disabled aria-describedby="bsiProductStatus"')+
      '>Quote</button></div></div>').join('');
    $('bsiProductGrid').onclick = event=>{
      const button = event.target.closest('[data-bsi-action]');
      if (button) action(skus.find(row=>row.id===button.closest('[data-stock-product-id]').dataset.stockProductId),seal,button.dataset.bsiAction)
        .catch(error=>{$('bsiProductStatus').textContent=error.message;});
    };
    window.KeySuitePhaseStock?.schedule();
  }

  function renderPrices(data) {
    const material = $('bsiPriceMaterial').value, currency = $('bsiCurrency').value;
    const query = $('bsiPriceSearch').value, editable = canEdit();
    $('bsiPriceHeading').textContent = prefix(material)+' Models · '+materials[material];
    const indexed = new Map(data.skus.filter(sku=>sku.material===material).map(sku=>[sku.model_id+':'+sku.phase,sku]));
    const visible = data.models.filter(model=>matching(query,prefix(material)+' '+model.id,prefix(material)+' '+model.id+'T'));
    $('bsiPriceRows').innerHTML = visible.map(model=>{
      const label=prefix(material)+' '+model.id;
      const cells=phases.map(phase=>{
        const sku=indexed.get(model.id+':'+phase);
        if (!sku) return '<td>—</td><td>—</td>';
        const row=data.prices.get(priceKey(sku.id,currency)), saved=Number(row?.price)>0;
        const rarities=Object.entries(rarityLabels).filter(([code])=>code!=='fixed'||currency==='MYR');
        return '<td><div class="bsi-amount'+(saved?' bsi-price-saved':'')+'"><span>'+currency+
          '</span><input type="number" min="0.01" step="0.01" data-bsi-price="'+escape(sku.id)+
          '" aria-label="'+escape(sku.model+' source price')+'" value="'+escape(row?.price)+'" '+(editable?'':'disabled')+
          '></div></td><td><select data-bsi-rarity aria-label="'+escape(sku.model+' rarity')+'" '+(editable?'':'disabled')+'>'+
          rarities.map(([code,text])=>'<option value="'+code+'" '+(code===(row?.rarity||'many')?'selected':'')+'>'+text+'</option>').join('')+
          '</select></td>';
      }).join('');
      return '<tr><th scope="row">'+escape(label)+'</th>'+cells+
        '<td><button type="button" class="btn" data-bsi-save '+(editable?'':'disabled')+'>Save</button></td></tr>';
    }).join('');
  }

  async function save(relation,rows,conflict,columns) {
    if (!canEdit() || current?.data!==secure()) return null;
    const client=window.KeySuiteAuth?.getClient?.();
    if (!client) throw new Error('Supabase is unavailable.');
    const {data,error}=await client.from(relation).upsert(rows,{onConflict:conflict,defaultToNull:false}).select(columns);
    if (error) throw error;
    return data;
  }
  async function savePrices(button) {
    const data=current, currency=$('bsiCurrency').value;
    const inputs=[...button.closest('tr').querySelectorAll('[data-bsi-price]')];
    if (!inputs.every(input=>input.reportValidity())) return;
    const changes=inputs.map(input=>({sku_id:input.dataset.bsiPrice,currency,price:input.value===''?null:Number(input.value),
      rarity:input.closest('td').nextElementSibling.querySelector('[data-bsi-rarity]').value}));
    button.disabled=true;
    try {
      const rows=await save('ks_bsi_prices',changes,'company_id,sku_id,currency','sku_id,currency,price,rarity');
      if (data!==current || !rows) return;
      for (const row of rows) data.prices.set(priceKey(row.sku_id,row.currency),row);
      $('bsiPriceStatus').textContent='Source prices saved.';
      if ($('bsiCurrency').value===currency) {
        for (const input of inputs) input.parentElement.classList.toggle('bsi-price-saved',Number(input.value)>0);
      }
    } finally {button.disabled=!canEdit();}
  }

  function renderSettings(data) {
    const rateForm=$('bsiRates'), settings=$('bsiAdjustments'), editable=canEdit(), values=rates();
    for (const input of rateForm.querySelectorAll('input')) {
      input.value=values[input.name];
      input.disabled=!editable;
    }
    rateForm.querySelector('button').disabled=!editable;
    settings.innerHTML=data.seals.filter(seal=>!seal.standard).map(seal=>'<label>'+escape(seal.label)+
      ' (MYR)<input min="0" step="0.01" type="number" name="'+escape(seal.code)+'" value="'+
      escape(data.adjustments.get(seal.code))+'" '+(editable?'':'disabled')+'></label>').join('')+
      '<button class="btn" '+(editable?'':'disabled')+'>Save adjustments</button>';
  }

  const showError = error => {$('bsiPriceStatus').textContent=error.message;};
  $('bsiRates').onsubmit=async event=>{
    event.preventDefault();
    const data=current;
    try {
      const rows=await save('ks_bsi_rates',
        [...new FormData(event.target)].map(([currency,multiplier])=>({currency,multiplier:Number(multiplier)})),
        'company_id,currency','currency,multiplier');
      if (data!==current || !rows) return;
      for (const row of rows) data.rates.set(row.currency,Number(row.multiplier));
      $('bsiPriceStatus').textContent='Rates saved.';
    } catch (error) {showError(error);}
  };
  $('bsiAdjustments').onsubmit=async event=>{
    event.preventDefault();
    const data=current;
    const changes=[...new FormData(event.target)].filter(([,amount])=>amount!=='')
      .map(([seal_code,amount])=>({seal_code,amount:Number(amount)}));
    if (!changes.length) return;
    try {
      const rows=await save('ks_bsi_seal_adjustments',changes,'company_id,seal_code','seal_code,amount');
      if (data!==current || !rows) return;
      for (const row of rows) data.adjustments.set(row.seal_code,Number(row.amount));
      $('bsiPriceStatus').textContent='Seal and elastomer adjustments saved.';
    } catch (error) {showError(error);}
  };
  $('bsiPriceRows').onclick=event=>{
    const button=event.target.closest('[data-bsi-save]');
    if (button) savePrices(button).catch(showError);
  };
  $('bsiSeries').onclick=event=>{
    const button=event.target.closest('[data-bsi-series]');
    if (button && current) {series=button.dataset.bsiSeries;renderProduct(current);}
  };
  for (const id of ['bsiMaterial','bsiPhase','bsiSeal','bsiElastomer','bsiModelSearch']) {
    $(id).addEventListener(id==='bsiModelSearch'?'input':'change',()=>{if(current)renderProduct(current);});
  }
  for (const id of ['bsiPriceMaterial','bsiCurrency','bsiPriceSearch']) {
    $(id).addEventListener(id==='bsiPriceSearch'?'input':'change',()=>{if(current)renderPrices(current);});
  }
  async function pageShown(page) {
    if (page!=='productBsi' && page!=='bsiPriceList') return;
    const status=$(page==='productBsi'?'bsiProductStatus':'bsiPriceStatus');
    if (current?.data!==secure()) status.textContent='Loading BSI catalogue…';
    try {
      const data=await load();
      if (!data || !$(page).classList.contains('active')) return;
      status.textContent=data.models.length?'':'No BSI catalogue is available for your assigned series.';
      if (page==='productBsi') renderProduct(data);
      else {renderPrices(data);renderSettings(data);}
    } catch (error) {status.textContent='BSI catalogue unavailable. '+error.message;}
  }
  window.addEventListener('keysuite-permissions-changed',()=>{
    current=null;
    pending=null;
    $('bsiProductGrid').replaceChildren();
    $('bsiPriceRows').replaceChildren();
    pageShown(document.querySelector('.page.active')?.id);
  });
  window.KeySuiteBSI={pageShown,findPrice,rates,canChangeQuoteItem,localQuoteItem,quoteRestriction};
})();
