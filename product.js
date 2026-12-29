(() => {
  'use strict';

  const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const natural=(a,b)=>String(a??'').localeCompare(String(b??''),undefined,{numeric:true,sensitivity:'base'});
  let selectedSeries='',selectedEsSeries='',frameReady=false,queued=null,currentCurveModel='',currentCurveFamily='CHC',esFrameReady=false,esQueued=null;
  const catalogueRefreshSeq={GWS:0,KEYPLC:0};

  const products=()=>window.KEYSUITE_SECURE_DATA?.products||[];
  const g1Data=()=>window.KeySuiteCHCG1ProductData||{models:[],byModel:()=>null,dimensionFor:()=>null};
  const CHC_GENERATION_KEY='keysuite-v41412-product-chc-generation';
  let selectedChcGeneration=(()=>{try{return sessionStorage.getItem(CHC_GENERATION_KEY)==='G1'?'G1':'G2'}catch(_){return 'G2'}})();
  const g1Products=()=>g1Data().models||[];
  const activeChcProducts=()=>selectedChcGeneration==='G1'?g1Products():products();
  const gwsProducts=()=>window.KEYSUITE_SECURE_DATA?.gwsProducts||[];
  const esProducts=()=>window.KEYSUITE_SECURE_DATA?.esProducts||[];
  const keyplcProducts=()=>window.KEYSUITE_SECURE_DATA?.keyplcProducts||[];
  const ES_DEFAULT_MATERIAL='CI / SS / SS / MS';
  const ES_DEFAULT_SEAL='Carbon Ceramic (Ca Ce)';
  const ES_DEFAULT_ELASTOMER='Viton';
  const ES_SEALS=['Carbon Ceramic (Ca Ce)','Silicon Carbide (Sic Sic)','Tungsten (Tuc Tuc)'];
  const ES_ELASTOMERS=['Viton','EPDM','NBR'];
  const seriesName=model=>{const m=String(model||'').match(/^CHC\s+(\d+)/i);return m?`CHC ${m[1]}`:'Other'};
  const esSeriesName=model=>{const m=String(model||'').match(/^(?:ES\s+)?(\d+)-/i);return m?`ES ${m[1]}`:'Other'};
  const orderedSeries=()=>[...new Set(activeChcProducts().map(p=>seriesName(p.model)))].sort((a,b)=>Number((a.match(/\d+/)||[999])[0])-Number((b.match(/\d+/)||[999])[0]));
  const orderedEsSeries=()=>[...new Set(esProducts().map(p=>esSeriesName(p.model)))].sort((a,b)=>Number((a.match(/\d+/)||[999])[0])-Number((b.match(/\d+/)||[999])[0]));
  const normMaterial=value=>String(value||'').toUpperCase().replace(/[^A-Z0-9]+/g,'');

  function updateDefaultState(control){
    if(!control)return;
    if(control.type==='checkbox'){
      const defaultChecked=String(control.dataset.defaultChecked||'false')==='true';
      (control.closest('.default-choice-control')||control).classList.toggle('non-default-selection',control.checked!==defaultChecked);
      return;
    }
    if(control.dataset.defaultValue!==undefined)control.classList.toggle('non-default-selection',String(control.value)!==String(control.dataset.defaultValue));
  }

  function bindDefaultState(control){if(!control||control.dataset.defaultStateBound==='1')return;control.dataset.defaultStateBound='1';const refresh=()=>updateDefaultState(control);control.addEventListener('change',refresh);control.addEventListener('input',refresh);refresh()}
  function bindStaticDefaults(){['pumpMaterial','sealFaces','sealElastomer','connectionType','bareShaft','productMaterial','productSeal','productElastomer','productConnection','productBareShaft'].forEach(id=>bindDefaultState($(id)))}

  // V4.22.08: Curve return is owned by the shared Product dialog for C4/C6/ES.
  // These compatibility methods remain so older runtime callers do not fail.
  function captureCurveReturnState(){return null}
  function restoreCurveReturnState(){return false}

  function ensureFrame(){const frame=$('productSelectorFrame');if(!frame)return frame;const wanted=selectedChcGeneration==='G1'?(frame.dataset.g1Src||'selector-g1/product.html?product=1&v=42314'):(frame.dataset.g2Src||frame.dataset.src||'selector/product.html?product=1&v=42314');const current=frame.getAttribute('src')||'about:blank';if(current==='about:blank'||(!current.includes(wanted.split('?')[0]))){frameReady=false;queued=null;frame.src=wanted}return frame}
  function options(){return {material:$('productMaterial')?.value||'SS304 (Cast Iron Connection)',seal:$('productSeal')?.value||'Car/Cer',elastomer:$('productElastomer')?.value||'Viton',connection:$('productConnection')?.value||'round',bare:!!$('productBareShaft')?.checked,hz:50}}
  function postToFrame(frame,message){try{frame.contentWindow.postMessage(message,'*')}catch(error){console.error('Unable to contact CHC product frame.',error)}}
  let pendingProductTransfer=null;
  function consumeProductTransfer(event, payload){
    if(event.origin!==location.origin||event.source!==$('productSelectorFrame')?.contentWindow)return null;
    const request=pendingProductTransfer;
    if(!request||payload.family!=='CHC'||payload.generation_code!==request.generation||event.data.route!==request.route||
       String(payload.base_model||payload.model||'').trim().toUpperCase()!==request.model.toUpperCase())return null;
    if(event.data.quoteRequestId!==request.id)return null;
    pendingProductTransfer=null;
    return {context:request.context,assemblyAction:request.assemblyAction};
  }
  function send(model,action){
    const opts=options();
    let quoteRequestId='';
    if(['add','assembly'].includes(action)){
      const context=window.KeySuiteV391?.brandContext?.(undefined,'CHC',opts.material,'CHC_'+selectedChcGeneration);
      if(!context?.id){alert('Select the selling brand and series again.');return;}
      quoteRequestId=crypto.randomUUID();
      pendingProductTransfer={id:quoteRequestId,model,context,generation:selectedChcGeneration,route:action==='add'?'quotation':'assembly',
        assemblyAction:action==='assembly'?window.KeySuiteProductActionNavigationV42317?.currentAssemblyAction?.():null};
    }
    const frame=ensureFrame();if(!frame)return;
    const message={type:'KEYSUITE_PRODUCT_MODEL',model,action,options:opts,quoteRequestId};
    if(frameReady){queued=null;postToFrame(frame,message)}else queued=message;
  }

  function directG1Payload(model){
    const row=g1Data().byModel?.(model)||g1Products().find(x=>String(x.model||'').toLowerCase()===String(model||'').toLowerCase());
    if(!row)return null;
    const opts=options(),dimension=g1Data().dimensionFor?.(row.model,opts.material)||null;
    return {
      source:'KeySuite-CHC-G1-Direct-V4.14.14',
      model:row.model,
      base_model:row.model,
      display_model:row.model,
      quotation_model:row.model,
      generation_code:'G1',
      technical_source_model:String(row.g2Model||''),
      series:`CHC ${row.family||''}`.trim(),
      stages:Number(row.stages||row.stage||1),
      connection:String(row.connection||''),
      motor_kw:Number(row.kw||0),
      motor_hp:Number(row.hp||0),
      shutoff_head_m:Number(row.shutoffHeadM||0)||null,
      shutoff_head_source:String(row.shutoffHeadSource||''),
      speed_rpm:2900,
      pole:2,
      frequency_hz:50,
      motor_efficiency_class:'IE2',
      motor_phase:'3Ph',
      motor_voltage:415,
      product_mode:true,
      keysuite_material:opts.material,
      keysuite_seal:opts.seal,
      keysuite_elastomer:opts.elastomer,
      keysuite_connection_type:opts.connection,
      keysuite_bare_shaft:!!opts.bare,
      keysuite_supply_mode:opts.bare?'BARE':'COMPLETE',
      keysuite_dimension_override:dimension
    };
  }
  function sendG1(model,action){
    const payload=directG1Payload(model);if(!payload)return;
    // Pin the Product selling identity before Quotation changes pages/customer context.
    const brands=window.KeySuiteV391,context=brands?.brandContext?.();
    if(action==='add'&&(!context?.id||context.family!=='CHC'||context.productGroup!=='CHC_G1')){alert('The selected selling brand is unavailable. Select the Brand and series again before quoting.');return;}
    if(context?.id&&context.family==='CHC'&&context.productGroup==='CHC_G1'){
      payload.keysuite_brand_id=context.id;
      payload.keysuite_brand_name=context.name;
      payload.keysuite_selling_brand_id=context.id;
      payload.keysuite_selling_model=brands.resolveChcIdentity?.(context.id,'CHC_G1',payload.model,payload.keysuite_material)?.sellingModel||'';
    }
    const captured=window.KeySuiteCommercialIdentity?.captureSelection(payload)||payload;
    window.postMessage({type:'KEYSUITE_ADD_SELECTION',route:action==='add'?'quotation':action,payload:captured},'*');
  }
  function ensureEsFrame(){const frame=$('productEsSelectorFrame');if(frame&&frame.src==='about:blank'){esFrameReady=false;frame.src=frame.dataset.src}return frame}
  function esProductSealSync(){const type=$('esProductSealType'),mat=$('esProductSealMaterial');if(!type||!mat)return;if(type.value===window.KeySuiteESConfigurationOrder?.dynamic.seal){updateDefaultState(type);updateDefaultState(mat);return;}if(type.value==='Gland Packing'){mat.innerHTML='<option value="Graphite">Graphite</option>';mat.value='Graphite'}else{const keep=['Carbon Ceramic','Silicon Carbide','Tungsten'].includes(mat.value)?mat.value:'Carbon Ceramic';mat.innerHTML='<option value="Carbon Ceramic">Carbon Ceramic</option><option value="Silicon Carbide">Silicon Carbide</option><option value="Tungsten">Tungsten</option>';mat.value=keep}updateDefaultState(type);updateDefaultState(mat)}
  function esProductChoices(){const dynamic=window.KeySuiteESConfigurationOrder?.dynamic;
    if(dynamic&&$('esProductMaterial')?.value===dynamic.code)return {material:dynamic.code,pricingMaterial:dynamic.code,sealType:dynamic.seal,sealMaterial:'',pricingSeal:'',elastomer:''};
    const material=$('esProductMaterial')?.value||'CI / SS / SS',sealType=$('esProductSealType')?.value||'Mechanical Seal',sealMaterial=$('esProductSealMaterial')?.value||(sealType==='Gland Packing'?'Graphite':'Carbon Ceramic'),elastomer=$('esProductElastomer')?.value||ES_DEFAULT_ELASTOMER;const pricingMaterial=window.KeySuiteESConfigurationOrder?.pricingKey(material,sealType)||material;const pricingSeal=sealMaterial==='Carbon Ceramic'?ES_DEFAULT_SEAL:sealMaterial==='Silicon Carbide'?'Silicon Carbide (Sic Sic)':sealMaterial==='Tungsten'?'Tungsten (Tuc Tuc)':sealMaterial;return {material,pricingMaterial,sealType,sealMaterial,pricingSeal,elastomer}}
  function sendEsProduct(model,action){const frame=ensureEsFrame();if(!frame)return;const c=esProductChoices(),message={type:'KEYSUITE_PRODUCT_MODEL',model,action,options:{material:c.material,sealType:c.sealType,sealMaterial:c.sealMaterial,elastomer:c.elastomer}};if(esFrameReady){esQueued=null;postToFrame(frame,message)}else esQueued=message}


  function chcDisplayModel(model){
    const brands=window.KeySuiteV391;
    const context=brands?.brandContext?.(undefined,'CHC',options().material,'CHC_'+selectedChcGeneration);
    return context?brands.displayModelAlias(model,context):model;
  }
  function matchesChcModel(model,query){
    return [model,chcDisplayModel(model)].some(label=>String(label).toLowerCase().includes(query));
  }
  function renderSeries(){
    const series=orderedSeries();if(!selectedSeries||!series.includes(selectedSeries))selectedSeries=series[0]||'';
    $('productSeriesList').innerHTML=series.map(name=>`<button type="button" class="product-series-button ${name===selectedSeries?'active':''}" data-product-series="${esc(name)}">${esc(chcDisplayModel(name))}</button>`).join('');
    $('productSeriesList').querySelectorAll('[data-product-series]').forEach(button=>button.onclick=()=>{selectedSeries=button.dataset.productSeries;renderSeries();renderModels()});
  }

  function curveIcon(){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18c4-10 8 2 12-8 2-4 4-5 6-5"></path><path d="M3 20h18"></path></svg>'}


  function openSharedCurve(family,model,group){
    const runtime=window.KeySuiteV394411ProductCurve||window.KeySuiteV394410ProductCurve||window.KeySuiteV39449ProductCurve||window.KeySuiteV39448ProductCurve;
    try{if(runtime&&typeof runtime.open==='function'&&runtime.open(family,model,group)!==false)return true}catch(error){console.warn('Shared Product curve route failed; using native fallback.',error)}
    return false;
  }
  function renderModelsG2(){
    const query=String($('productModelInput')?.value||'').trim().toLowerCase();let rows=products().filter(p=>seriesName(p.model)===selectedSeries);rows=window.KeySuitePumpCatalogue.sort('CHC',rows);if(query)rows=rows.filter(p=>matchesChcModel(p.model,query));
    $('productSeriesTitle').textContent=selectedSeries?chcDisplayModel(selectedSeries):'Models';$('productModelCount').textContent=`${rows.length} model${rows.length===1?'':'s'}`;
    $('productModelGrid').innerHTML=rows.length?rows.map(p=>`<div class="product-model-row"><h3>${esc(chcDisplayModel(p.model))}</h3><div class="product-model-actions"><button class="btn secondary product-action-button" type="button" data-product-view="${esc(p.model)}">Curve</button><button class="btn action-assembly product-action-button" type="button" data-product-assembly="${esc(p.model)}">Assembly</button><button class="btn action-quote product-action-button" type="button" data-product-add="${esc(p.model)}">Quote</button></div></div>`).join(''):'<div class="product-empty">No matching CHC models.</div>';
    const grid=$('productModelGrid');
    grid.querySelectorAll('[data-product-view]').forEach(button=>button.onclick=()=>{const model=button.dataset.productView;if(openSharedCurve('CHC',model,'CHC_G2'))return;currentCurveFamily='CHC';currentCurveModel=model;$('productCurveTitle').textContent=model;const frame=ensureFrame(),host=$('productCurveHost');if(frame.parentNode!==host)host.appendChild(frame);frame.style.display='block';$('productCurveDialog').showModal();send(model,'view')});
    grid.querySelectorAll('[data-product-add]').forEach(button=>button.onclick=()=>{if(!window.KeySuiteApp?.ensureQuotationPricingContext?.('add a product to the quotation'))return;send(button.dataset.productAdd,'add')});
    grid.querySelectorAll('[data-product-assembly]').forEach(button=>button.onclick=()=>{if(!window.KeySuiteApp?.ensureQuotationPricingContext?.('add a product to Assembly'))return;send(button.dataset.productAssembly,'assembly')});
  }

  function renderModelsG1(){
    const query=String($('productModelInput')?.value||'').trim().toLowerCase();let rows=g1Products().filter(p=>seriesName(p.model)===selectedSeries);rows=window.KeySuitePumpCatalogue.sort('CHC',rows);if(query)rows=rows.filter(p=>matchesChcModel(p.model,query));
    $('productSeriesTitle').textContent=selectedSeries?chcDisplayModel(selectedSeries):'Models';$('productModelCount').textContent=`${rows.length} C4 model${rows.length===1?'':'s'}`;
    $('productModelGrid').innerHTML=rows.length?rows.map(p=>`<div class="product-model-row" data-product-generation="G1"><h3>${esc(chcDisplayModel(p.model))}</h3><div class="product-model-actions"><button class="btn secondary product-action-button" type="button" data-product-g1-view="${esc(p.model)}">Curve</button><button class="btn action-assembly product-action-button" type="button" data-product-g1-assembly="${esc(p.model)}">Assembly</button><button class="btn action-quote product-action-button" type="button" data-product-g1-add="${esc(p.model)}">Quote</button></div></div>`).join(''):'<div class="product-empty">No matching CHC C4 models.</div>';
    const grid=$('productModelGrid');
    grid.querySelectorAll('[data-product-g1-view]').forEach(button=>button.onclick=()=>{const model=button.dataset.productG1View;if(openSharedCurve('CHC',model,'CHC_G1'))return;currentCurveFamily='CHC';currentCurveModel=model;$('productCurveTitle').textContent=model;const frame=ensureFrame(),host=$('productCurveHost');if(frame.parentNode!==host)host.appendChild(frame);frame.style.display='block';$('productCurveDialog').showModal();send(model,'view')});
    grid.querySelectorAll('[data-product-g1-add]').forEach(button=>button.onclick=()=>{if(!window.KeySuiteApp?.ensureQuotationPricingContext?.('add a product to the quotation'))return;send(button.dataset.productG1Add,'add')});
    grid.querySelectorAll('[data-product-g1-assembly]').forEach(button=>button.onclick=()=>{if(!window.KeySuiteApp?.ensureQuotationPricingContext?.('add a product to Assembly'))return;send(button.dataset.productG1Assembly,'assembly')});
  }
  function renderModels(){return selectedChcGeneration==='G1'?renderModelsG1():renderModelsG2()}


  function gwsSeriesKey(product){
    const name=String(product?.seriesName||'').trim();
    return /superflow/i.test(name)?'Superflow Series':name;
  }

  function gwsSeriesOptions(){
    const select=$('gwsProductSeries');if(!select)return;
    const current=select.value||'ALL',series=[...new Set(gwsProducts().map(gwsSeriesKey).filter(Boolean))].sort(natural);
    select.innerHTML='<option value="ALL">All Series</option>'+series.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');select.value=series.includes(current)?current:'ALL';
  }

  function gwsModelOptions(){
    const select=$('gwsProductModel');if(!select)return;
    const series=$('gwsProductSeries')?.value||'ALL',current=select.value||'ALL';
    const rows=gwsProducts().filter(product=>series==='ALL'||gwsSeriesKey(product)===series);
    const models=[...new Set(rows.map(product=>String(product.model||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    select.innerHTML='<option value="ALL">All Models</option>'+models.map(model=>`<option value="${esc(model)}">${esc(model)}</option>`).join('');
    select.value=models.includes(current)?current:'ALL';
  }

  function renderGws(){
    const body=$('gwsProductRows');if(!body)return;gwsSeriesOptions();gwsModelOptions();
    const series=$('gwsProductSeries')?.value||'ALL',model=$('gwsProductModel')?.value||'ALL';
    const rows=gwsProducts().filter(product=>(series==='ALL'||gwsSeriesKey(product)===series)&&(model==='ALL'||String(product.model)===model)).sort((a,b)=>natural(gwsSeriesKey(a),gwsSeriesKey(b))||natural(a.model,b.model)||Number(a.pressureBar||0)-Number(b.pressureBar||0));
    const canCost=window.KeySuitePermissions?.can?.('view_costing_breakdown')===true;
    body.innerHTML=rows.map(product=>`<tr data-stock-product-id="${esc(product.id)}" data-stock-variant="SKU"><td>${esc(product.seriesName)}</td><td><b>${esc(product.model)}</b></td><td>${esc(product.sizeLitres)} Litres</td><td>${esc(product.pressureBar)} Bar</td><td style="text-align:right"><div class="route-actions product-action-slots">${canCost?`<button class="btn keysuite-cost-button" data-product-action-slot="cost" type="button" data-gws-cost="${esc(product.id)}">Cost</button>`:''}<button class="btn action-assembly" type="button" data-gws-assembly="${esc(product.id)}">Assembly</button><button class="btn action-quote" type="button" data-gws-quote="${esc(product.id)}">Quote</button></div></td></tr>`).join('')||'<tr><td colspan="5" class="muted">No matching GWS Tank models.</td></tr>';
    $('gwsProductCount').textContent=`${rows.length} valid tank SKU${rows.length===1?'':'s'}`;
    body.querySelectorAll('[data-gws-cost]').forEach(button=>button.addEventListener('click',()=>{
      const product=rows.find(row=>String(row.id)===button.dataset.gwsCost);
      if(!product)return;
      const source={product_family:'GWS',product_id:product.id,variant:'SKU',stock_variant:'SKU',model:product.model};
      window.KeySuiteCostingAudit?.open({model:product.model,qty:1,productFamily:'GWS',pricingSource:source},product.model+' Costing Audit');
    }));
    body.querySelectorAll('[data-gws-quote]').forEach(button=>button.addEventListener('click',()=>window.KeySuitePricing?.addGwsToQuotation?.(button.dataset.gwsQuote,null)));
    body.querySelectorAll('[data-gws-assembly]').forEach(button=>button.addEventListener('click',()=>{if(!window.KeySuiteApp?.ensureQuotationPricingContext?.('add a tank to Assembly'))return;const item=window.KeySuitePricing?.buildGwsAssemblyItem?.(button.dataset.gwsAssembly,null);if(item){item.assemblyLevel='SYSTEM_COMPONENT';item.assemblySection='tank';window.KeySuiteAssembly?.addItem?.(item)}else alert('No price is available for this GWS Tank SKU.')}));
  }


  function hasEsCurve(model){
    const exact=String(model||'').replace(/^ES\s+/i,'').trim().toUpperCase();
    return !!window.ES_SELECTOR_DB?.pumps?.some(pump=>String(pump.model).toUpperCase()===exact
      && pump.flow_lps?.length>1 && pump.flow_lps.length===pump.head_m?.length);
  }
  function renderEs(){
    const body=$('esProductModelGrid'),list=$('esProductSeriesList');if(!body||!list)return;const q=String($('esProductSearch')?.value||'').trim().toLowerCase(),series=orderedEsSeries();
    if(!selectedEsSeries||!series.includes(selectedEsSeries))selectedEsSeries=series[0]||'';
    list.innerHTML=series.map(name=>`<button type="button" class="product-series-button ${name===selectedEsSeries?'active':''}" data-es-product-series="${esc(name)}">${esc(name)}</button>`).join('');
    list.querySelectorAll('[data-es-product-series]').forEach(button=>button.onclick=()=>{selectedEsSeries=button.dataset.esProductSeries;renderEs()});
    const rows=esProducts().filter(x=>esSeriesName(x.model)===selectedEsSeries&&(!q||x.model.toLowerCase().includes(q))).sort((a,b)=>natural(a.model,b.model));
    $('esProductSeriesTitle').textContent=selectedEsSeries||'ES Models';
    body.innerHTML=rows.map(x=>`<div class="product-model-row" data-es-product-row="${esc(x.id)}"><h3>${esc(x.model)}</h3><div class="product-model-actions">${hasEsCurve(x.model)?`<button class="btn secondary product-action-button" type="button" data-es-curve="${esc(x.id)}">Curve</button>`:''}<button class="btn action-assembly product-action-button" type="button" data-es-assembly="${esc(x.id)}">Assembly</button><button class="btn action-quote product-action-button" type="button" data-es-quote="${esc(x.id)}">Quote</button></div></div>`).join('')||'<div class="product-empty">No matching ES models.</div>';
    $('esProductCount').textContent=`${rows.length} model${rows.length===1?'':'s'}`;
    const productFor=id=>rows.find(x=>String(x.id)===String(id))||esProducts().find(x=>String(x.id)===String(id));
    body.querySelectorAll('[data-es-curve]').forEach(b=>b.onclick=()=>{const p=productFor(b.dataset.esCurve);if(!p)return;currentCurveFamily='ES';currentCurveModel=p.model;$('productCurveTitle').textContent=p.model;const frame=ensureEsFrame(),host=$('productCurveHost');if(frame.parentNode!==host)host.appendChild(frame);frame.style.display='block';$('productCurveDialog').showModal();sendEsProduct(p.model,'view')});
    body.querySelectorAll('[data-es-assembly]').forEach(b=>b.onclick=()=>{const c=esProductChoices();window.KeySuitePricing?.addEs?.(b.dataset.esAssembly,'assembly',c.pricingMaterial,{seal:c.pricingSeal,sealType:c.sealType,sealMaterial:c.sealMaterial,elastomer:c.elastomer})});
    body.querySelectorAll('[data-es-quote]').forEach(b=>b.onclick=()=>{const c=esProductChoices();window.KeySuitePricing?.addEs?.(b.dataset.esQuote,'quotation',c.pricingMaterial,{seal:c.pricingSeal,sealType:c.sealType,sealMaterial:c.sealMaterial,elastomer:c.elastomer})});
  }
  function renderKeyplc(){
    const body=$('keyplcProductRows');if(!body)return;
    const q=String($('keyplcProductSearch')?.value||'').trim().toLowerCase();
    const rows=keyplcProducts().filter(x=>!q||String(x.model||'').toLowerCase().includes(q)).sort((a,b)=>natural(a.model,b.model));
    const pumpOptions=Array.from({length:6},(_,i)=>`<option value="${i+1}" ${i+1===2?'selected':''}>${i+1} ${i===0?'Pump':'Pumps'}</option>`).join('');
    const actions=(product,type)=>`<div class="route-actions keyplc-route-actions product-no-curve-actions"><button class="btn secondary keysuite-cost-button" type="button" data-keyplc-cost="${esc(product.id)}" data-keyplc-type="${type}">Cost</button><button class="btn action-assembly" type="button" data-keyplc-assembly="${esc(product.id)}" data-keyplc-type="${type}">Assembly</button><button class="btn action-quote" type="button" data-keyplc-quote="${esc(product.id)}" data-keyplc-type="${type}">Quote</button></div>`;
    body.innerHTML=rows.map(product=>`<tr data-keyplc-product-row="${esc(product.id)}"><td><b>${esc(product.model)}</b></td><td><select data-keyplc-pump-count data-default-value="2" aria-label="Number of pumps for ${esc(product.model)}">${pumpOptions}</select></td><td>${actions(product,'indoor')}</td><td>${actions(product,'sheltered')}<div class="keyplc-surcharge-note">Indoor + RM 1,000.00</div></td></tr>`).join('')||'<tr><td colspan="4" class="muted">No matching KeyPLC panel models.</td></tr>';
    $('keyplcProductCount').textContent=`${rows.length} panel model${rows.length===1?'':'s'}`;
    const qtyFor=button=>Number(button.closest('[data-keyplc-product-row]')?.querySelector('[data-keyplc-pump-count]')?.value||1);
    body.querySelectorAll('[data-keyplc-pump-count]').forEach(bindDefaultState);
    if(window.KeySuitePermissions?.can?.('view_costing_breakdown')!==true)body.querySelectorAll('[data-keyplc-cost]').forEach(button=>button.remove());
    body.querySelectorAll('[data-keyplc-cost]').forEach(button=>button.addEventListener('click',()=>{const qty=qtyFor(button),type=button.dataset.keyplcType||'indoor',found=window.KeySuitePricing?.findKeyplcPrice?.(button.dataset.keyplcCost,qty,{enclosure:type});const model=found?window.KeySuitePricing.keyplcTitle(found.product,qty,type):`KeyPLC ${button.closest('tr')?.querySelector('b')?.textContent||''}`;const item={model,description:found?window.KeySuitePricing.keyplcDescription(found.product,qty,type):'',qty:1,unitPrice:found?.calc?.finalPrice,pricingSource:found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'KEYPLC',product_id:button.dataset.keyplcCost,variant:`P${qty}`,panel_type:type}};window.KeySuiteCostingAudit?.open?.(item,`${model} Costing Audit`)}));
    body.querySelectorAll('[data-keyplc-assembly]').forEach(button=>button.addEventListener('click',()=>window.KeySuitePricing?.addKeyplc?.(button.dataset.keyplcAssembly,qtyFor(button),'assembly',button.dataset.keyplcType||'indoor')));
    body.querySelectorAll('[data-keyplc-quote]').forEach(button=>button.addEventListener('click',()=>window.KeySuitePricing?.addKeyplc?.(button.dataset.keyplcQuote,qtyFor(button),'quotation',button.dataset.keyplcType||'indoor')));
  }

  function mapGwsProduct(p){return {id:p.id,model:p.model,source_row:p.source_row,seriesCode:p.series_code||'',seriesName:p.series_name||'',sizeCode:p.size_code||p.model,sizeLitres:Number(p.size_litres||String(p.size_code||p.model).replace(/\D/g,'')||0),pressureBar:Number(p.pressure_bar||0),systemConnection:p.system_connection||'',prechargeText:p.precharge_text||'',maxWorkingPressureText:p.max_working_pressure_text||'',maxWorkingTemperatureText:p.max_working_temperature_text||'',pricesByCurrency:{USD:{SKU:p.price_usd===null?null:Number(p.price_usd)},RMB:{SKU:p.price_rmb===null?null:Number(p.price_rmb)},MYR:{SKU:p.price_myr===null?null:Number(p.price_myr)}},rarityByCurrency:{USD:{SKU:String(p.rarity_usd||'common').toLowerCase()},RMB:{SKU:String(p.rarity_rmb||'common').toLowerCase()},MYR:{SKU:String(p.rarity_myr||'common').toLowerCase()}}}}
  function mapKeyplcProduct(p){return {id:p.id,model:p.model,motorKw:Number(p.motor_kw||String(p.model||'').replace(/[^0-9.]/g,'')||0),source_row:p.source_row,rarity:String(p.rarity||'common').toLowerCase(),variants:Array.isArray(p.variants)?p.variants:(typeof p.variants==='object'&&p.variants?p.variants:[])}}
  function syncCatalogue(field,rows){const secure=window.KEYSUITE_SECURE_DATA||(window.KEYSUITE_SECURE_DATA={}),current=secure[field];if(Array.isArray(current)){current.splice(0,current.length,...rows)}else secure[field]=rows;window.KeySuitePricing?.syncPriceListSettings?.({[field]:secure[field]});return secure[field]}
  function catalogueState(family,text,error=false){const gws=family==='GWS',body=$(gws?'gwsProductRows':'keyplcProductRows'),count=$(gws?'gwsProductCount':'keyplcProductCount'),cols=gws?5:4;if(body)body.innerHTML=`<tr><td colspan="${cols}" class="muted">${esc(text)}${error?' <button class="btn secondary" type="button" data-product-catalogue-retry="'+family+'">Retry</button>':''}</td></tr>`;if(count)count.textContent=text;body?.querySelector('[data-product-catalogue-retry]')?.addEventListener('click',()=>refreshCatalogue(family,true))}
  async function refreshCatalogue(family,force=false){const isGws=family==='GWS',field=isGws?'gwsProducts':'keyplcProducts',existing=isGws?gwsProducts():keyplcProducts(),client=window.KeySuiteAuth?.getClient?.();if(!client){if(!existing.length)catalogueState(family,`No active ${isGws?'GWS Tank':'KeyPLC Panel'} models available.`,true);return existing}const seq=++catalogueRefreshSeq[family];if(!existing.length||force)catalogueState(family,`Loading ${isGws?'GWS Tank':'KeyPLC Panel'} catalogue...`);try{const table=isGws?'ks_products_gws':'ks_products_keyplc',result=await client.from(table).select('*').eq('status','active').order('source_row');if(seq!==catalogueRefreshSeq[family])return isGws?gwsProducts():keyplcProducts();if(result.error)throw result.error;const rows=(result.data||[]).map(isGws?mapGwsProduct:mapKeyplcProduct);syncCatalogue(field,rows);if(isGws)renderGws();else renderKeyplc();if(!rows.length)catalogueState(family,`No active ${isGws?'GWS Tank':'KeyPLC Panel'} models available.`);return rows}catch(error){console.error(`${family} Product catalogue refresh failed`,error);if(existing.length){if(isGws)renderGws();else renderKeyplc();const count=$(isGws?'gwsProductCount':'keyplcProductCount');if(count)count.textContent=`Using loaded catalogue · refresh failed`;}else catalogueState(family,`${isGws?'GWS Tank':'KeyPLC Panel'} catalogue could not be loaded.`,true);return existing}}

  function setChcGeneration(code='G2'){
    const previouslyRendered=lastChcGeneration;
    selectedChcGeneration=String(code||'G2').toUpperCase()==='G1'?'G1':'G2';
    try{sessionStorage.setItem(CHC_GENERATION_KEY,selectedChcGeneration)}catch(_){}
    const series=orderedSeries();if(!selectedSeries||!series.includes(selectedSeries))selectedSeries=series[0]||'';
    if(previouslyRendered===selectedChcGeneration)return selectedChcGeneration;
    const input=$('productModelInput');if(input)input.value='';
    const visibleGeneration=selectedChcGeneration==='G1'?'C4':'C6';
    const h1=document.querySelector('#productChc h1');if(h1)h1.textContent=`Product · CHC ${visibleGeneration}`;
    const seriesHeading=document.querySelector('#productChc .product-layout > .card:first-child h2');if(seriesHeading)seriesHeading.textContent=`CHC ${visibleGeneration} Series`;
    const help=document.querySelector('#productChc .page-title-row .muted');
    const frame=$('productSelectorFrame');if(frame){frameReady=false;queued=null;frame.src='about:blank'}
    if(help)help.textContent=selectedChcGeneration==='G1'
      ?'CHC C4 hydraulic/product range. Curve, duty points, PDF, Quote and Assembly use the C4 hydraulic master data and IE2 motors.'
      :'CHC C6 current product range. Curve uses the C6 Product curve path.';
    renderChc();
    return selectedChcGeneration;
  }
  const getChcGeneration=()=>selectedChcGeneration;

  let lastChcGeneration;
  function renderChc(){
    lastChcGeneration=selectedChcGeneration;
    if($('productModelOptions'))$('productModelOptions').innerHTML=activeChcProducts().map(p=>`<option value="${esc(chcDisplayModel(p.model))}"></option>`).join('');bindStaticDefaults();renderSeries();renderModels()}
  function render(){renderChc();renderEs();renderGws();renderKeyplc()}
  function pageShown(id){if(id==='productChc'){setChcGeneration(selectedChcGeneration);return}if(id==='productEs'){renderEs();return}if(id==='productGws'){renderGws();refreshCatalogue('GWS');return}if(id==='productKeyplc'){renderKeyplc();refreshCatalogue('KEYPLC')}}

  window.addEventListener('message',event=>{const data=event.data||{};if(data.type==='KEYSUITE_PRODUCT_FRAME_READY'){if(event.source===$('productSelectorFrame')?.contentWindow){frameReady=true;if(queued){const message=queued;queued=null;postToFrame($('productSelectorFrame'),message)}}if(event.source===$('productEsSelectorFrame')?.contentWindow){esFrameReady=true;if(esQueued){const message=esQueued;esQueued=null;postToFrame($('productEsSelectorFrame'),message)}}return}if(data.type==='KEYSUITE_PRODUCT_CURVE_STATE'){if(data.family&&data.family!==currentCurveFamily)return;if(data.model&&String(data.model).replace(/^ES\s+/i,'')!==String(currentCurveModel).replace(/^ES\s+/i,''))return;return}});
  document.addEventListener('DOMContentLoaded',()=>{
    $('productModelInput')?.addEventListener('input',()=>{const query=$('productModelInput').value.trim().toLowerCase();const exact=activeChcProducts().find(p=>[p.model,chcDisplayModel(p.model)].some(label=>String(label).toLowerCase()===query));if(exact)selectedSeries=seriesName(exact.model);renderSeries();renderModels()});
    bindStaticDefaults();
    window.KeySuiteESConfigurationOrder?.mount($('esProductMaterial'),$('esProductSealType'),'ES',undefined,[$('esProductSealMaterial'),$('esProductElastomer')]);$('closeProductCurve')?.addEventListener('click',()=>$('productCurveDialog')?.close());['esProductMaterial','esProductSealType','esProductSealMaterial','esProductElastomer'].forEach(id=>{const el=$(id);if(el){bindDefaultState(el);el.addEventListener('change',()=>{if(id==='esProductSealType')esProductSealSync();if(currentCurveFamily==='ES'&&currentCurveModel)sendEsProduct(currentCurveModel,'view')})}});esProductSealSync();$('esProductSearch')?.addEventListener('input',renderEs);$('gwsProductSeries')?.addEventListener('change',()=>{if($('gwsProductModel'))$('gwsProductModel').value='ALL';renderGws()});$('gwsProductModel')?.addEventListener('change',renderGws);$('keyplcProductSearch')?.addEventListener('input',renderKeyplc);
  });
  window.KeySuiteProduct={pageShown,render,esProductChoices,refreshCatalogue,setChcGeneration,getChcGeneration,captureCurveReturnState,restoreCurveReturnState,consumeProductTransfer};
})();
