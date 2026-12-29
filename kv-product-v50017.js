/* KeySuite V5.00.43 — KV Product catalogue and Safari-safe standard selector bridge (compatibility filename retained). */
(()=>{'use strict';
  const $=id=>document.getElementById(id),esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),db=()=>window.KeySuiteKVData||{models:[],curves:{}};
  let frameReady=false,queued=null,selectedSeries='',curveRequestSequence=0,activeCurveRequest=null;
  let curveLoadTimer;
  function clearCurveLoadTimer(){
    clearTimeout(curveLoadTimer);
    $('kvProductCurveLoadError')?.remove();
  }
  function watchCurveLoad(frame,host,requestId){
    clearCurveLoadTimer();
    curveLoadTimer=setTimeout(()=>{
      if(activeCurveRequest?.requestId!==requestId||frame.parentNode!==host)return;
      delete host.dataset.ks3963Loading;
      const alert=document.createElement('div');
      alert.id='kvProductCurveLoadError';
      alert.className='notice';
      alert.setAttribute('role','alert');
      alert.textContent='The KV curve did not load. Reopen the curve to retry.';
      host.prepend(alert);
    },10000);
  }
  function options(){return {material:$('kvProductMaterial')?.value||'KV',seal:$('kvProductSeal')?.value||'Carbon V Silicon Carbide (Ca SiC)',elastomer:$('kvProductElastomer')?.value||'Viton',bare:!!$('kvProductBareShaft')?.checked}}
  const catalogue=()=>[...db().models,...(db().catalogue_only_models||[])];
  const hasCurve=row=>!!row&&db().models.includes(row)&&!!db().curves?.[row.series];
  function rowFor(model){return catalogue().find(row=>String(row.model).toLowerCase()===String(model||'').toLowerCase())||null}
  function displayModel(model,material=options().material){return String(model||'').replace(/^KV\b/i,String(material||'KV').toUpperCase())}
  function payloadFor(model){const row=rowFor(model);if(!row)return null;const opts=options(),curve=db().curves?.[row.series]||{},shown=displayModel(row.model,opts.material);return {source:'KeySuite-KV-Product-V5.00.27',family:'KV',product:'KV',model:row.model,base_model:row.model,display_model:shown,quotation_model:shown,series:row.series,stages:row.stages,connection:row.connection,motor_kw:Number(row.motor_kw||0),motor_hp:Number(row.motor_hp||0),...(hasCurve(row)?{speed_rpm:Number(curve.speed_rpm||2900),pole:2,frequency_hz:50,motor_efficiency_class:'IE3',motor_phase:'3Ph',motor_voltage:415}:{catalogueOnly:true}),product_mode:true,keysuite_product_group_code:'KV',keysuite_price_group_code:'KV',keysuite_material:opts.material,keysuite_seal:opts.seal,keysuite_elastomer:opts.elastomer,keysuite_bare_shaft:opts.bare,keysuite_supply_mode:opts.bare?'BARE':'COMPLETE',keysuite_dimension_override:row.dimensions||null,max_operating_pressure_bar:row.max_operating_pressure_bar,weight_kg:row.weight_kg}}
  function ensureFrame(){const frame=$('productKvSelectorFrame');if(!frame)return frame;const current=frame.getAttribute('src')||'about:blank';if(current==='about:blank'||!current.includes('selector-kv/index.html')){frameReady=false;frame.src=frame.dataset.src||'selector-kv/index.html?product=1&v=50114002'}return frame}
  function clearPinnedModelIdentity(frame){
    if(!frame?.contentWindow)return;
    for(const key of ['__KEYSUITE_MODEL_PRESENTATION_CONTEXT','__KEYSUITE_PDF_PRESENTATION_SNAPSHOT','keysuiteExportPayload']){
      try{
        const current=frame.contentWindow[key];if(!current||typeof current!=='object')continue;
        const next={...current};
        ['masterModel','displayModel','master_model','display_model','keysuite_master_model','keysuite_display_model','base_model','quotation_model','model'].forEach(name=>delete next[name]);
        frame.contentWindow[key]=next;
      }catch(_){ }
    }
  }
  function post(model,action='view',requestId=activeCurveRequest?.requestId||''){const frame=ensureFrame();if(!frame)return;const message={type:'KEYSUITE_PRODUCT_MODEL',model,action,requestId,options:options()};if(frameReady){queued=null;frame.contentWindow.postMessage(message,'*')}else queued=message}
  function cleanupCurve(){clearCurveLoadTimer();const frame=$('productKvSelectorFrame');queued=null;if(frame){frame.style.display='none';frame.style.visibility='hidden';frame.style.opacity='0';frame.dataset.active='0'}const dialog=$('productCurveDialog');if(dialog?.dataset.keysuiteCurveFamily==='KV')delete dialog.dataset.keysuiteCurveFamily}
  function openCurve(model){if(!hasCurve(rowFor(model)))return;const frame=$('productKvSelectorFrame'),host=$('productCurveHost'),dialog=$('productCurveDialog');if(!frame||!host||!dialog)return;if(frame.parentNode!==host)host.appendChild(frame);ensureFrame();const requestId=`kv-product-${++curveRequestSequence}`;activeCurveRequest={requestId,model:String(model||'')};frame.dataset.kvCurveRequestId=requestId;frame.dataset.kvCurveModel=activeCurveRequest.model;clearPinnedModelIdentity(frame);watchCurveLoad(frame,host,requestId);post(model,'view',requestId);host.querySelectorAll('iframe').forEach(other=>{other.style.display=other===frame?'block':'none';other.dataset.active=other===frame?'1':'0'});frame.style.visibility='visible';frame.style.opacity='1';dialog.dataset.keysuiteCurveFamily='KV';$('productCurveTitle').textContent=displayModel(model);dialog.showModal()}
  function route(model,route){const payload=typeof model==='object'?model:payloadFor(model);if(payload)routeSelection(payload,route)}
  function render(){
    const natural=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
    const all=window.KeySuitePumpCatalogue.sort('KV',catalogue());
    const series=[...new Set(all.map(row=>row.series).filter(Boolean))].sort(natural);
    if(!series.includes(selectedSeries))selectedSeries=series[0]||'';
    const query=String($('kvProductModelInput')?.value||'').trim().toLowerCase();
    const rows=all.filter(row=>(!selectedSeries||row.series===selectedSeries)&&row.model.toLowerCase().includes(query));
    const list=$('kvProductModelOptions'),host=$('kvProductModelGrid'),seriesHost=$('kvProductSeriesList');
    if(list)list.innerHTML=all.map(row=>`<option value="${esc(row.model)}"></option>`).join('');
    if(seriesHost){
      seriesHost.innerHTML=series.map(name=>`<button class="${name===selectedSeries?'active':''}" aria-pressed="${name===selectedSeries}" type="button" data-kv-series="${esc(name)}">${esc(name)}</button>`).join('');
      seriesHost.querySelectorAll('[data-kv-series]').forEach(button=>button.onclick=()=>{
        selectedSeries=button.dataset.kvSeries;render();if(host)host.scrollTop=0;
        seriesHost.querySelector('button.active')?.focus({preventScroll:true});
      });
    }
    if($('kvProductSeriesTitle'))$('kvProductSeriesTitle').textContent=selectedSeries?`${selectedSeries} Models`:'KV Models';
    if($('kvProductModelCount'))$('kvProductModelCount').textContent=`${rows.length} model${rows.length===1?'':'s'}`;
    if(!host)return;
    host.innerHTML=rows.length?rows.map(row=>{
      const name=esc(row.model),curve=hasCurve(row);
      return `<div class="product-model-row"><div><h3>${name}</h3><div class="muted">${Number(row.motor_kw).toFixed(2)} kW · ${row.stages} stages · ${esc(row.series==='KV 100'?`${row.connection} x ${row.connection}`:row.connection)}</div></div>
        <div class="product-model-actions">
        <button class="btn secondary product-action-button" type="button" data-kv-curve="${name}" ${curve?'':'disabled title="Verified hydraulic data required"'}>Curve</button>
        <button class="btn action-assembly product-action-button" type="button" data-kv-assembly="${name}">Assembly</button>
        <button class="btn action-quote product-action-button" type="button" data-kv-quote="${name}">Quote</button></div></div>`;
    }).join(''):'<div class="product-empty">No matching KV model in this group.</div>';
    host.querySelectorAll('[data-kv-curve]').forEach(button=>button.onclick=()=>openCurve(button.dataset.kvCurve));
    host.querySelectorAll('[data-kv-assembly]').forEach(button=>button.onclick=()=>route(button.dataset.kvAssembly,'assembly'));
    host.querySelectorAll('[data-kv-quote]').forEach(button=>button.onclick=()=>route(button.dataset.kvQuote,'quotation'));
  }
  function routeSelection(payload,route='quotation'){payload=window.KeySuiteCommercialIdentity?.captureSelection({...payload,family:'KV'})||payload;
    if(!window.KeySuiteApp?.ensureQuotationPricingContext?.(`add a KV pump to the ${route==='assembly'?'Assembly':'quotation'}`))return;
    const model=String(payload.base_model||payload.model||''),opts=options(),bare=payload.keysuite_bare_shaft===true||payload.keysuite_supply_mode==='BARE',material=payload.keysuite_material||opts.material,sellingModel=String(payload.display_model||payload.quotation_model||displayModel(model,material)),found=window.KeySuitePricing?.findKvPrice?.(model,{...payload,material,seal:payload.keysuite_seal||opts.seal,elastomer:payload.keysuite_elastomer||opts.elastomer,bareShaft:bare,pricingMode:route==='assembly'?'assembly':'quotation'}),description=window.KeySuitePricing?.kvDescription?.(sellingModel,found?.product||rowFor(model),{...payload,material,seal:payload.keysuite_seal||opts.seal,elastomer:payload.keysuite_elastomer||opts.elastomer,bareShaft:bare})||`B.G.Reich Vertical Multistage Pump Model: ${sellingModel}`;
    if(!found||window.KeySuitePricing.quoteBlockReason(found.calc)){void window.KeySuiteManualPrice.offer({model:sellingModel,description,productFamily:'KV',pumpData:{...payload,base_model:model,display_model:sellingModel,quotation_model:sellingModel},pricingSource:found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'KV',technical_model:model,...(payload.catalogueOnly?{material_variant:material,bare_shaft:bare}:{})}},payload.catalogueOnly&&bare?'Automatic bare-shaft pricing requires verified motor specifications.':window.KeySuitePricing.quoteBlockReason(found?.calc)||`No active price for ${sellingModel}`);return}
    const item={model:sellingModel,description,qty:1,unitPrice:Number(found.calc.finalPrice||0),pricingSource:window.KeySuitePricing.sourceSnapshot(found),productFamily:'KV',pumpData:{...payload,base_model:model,quotation_model:sellingModel,display_model:sellingModel,keysuite_bare_shaft:bare}};
    if(route==='assembly'){item.assemblyLevel=bare?'PUMPSET_COMPONENT':'COMPLETE_PUMPSET';item.assemblySection=bare?'pump':'pumpset';window.KeySuiteAssembly?.addItem?.(item);return}
    const quoteRow=window.KeySuiteApp?.addExternalQuoteItem?.(item);if(quoteRow)window.KeySuiteApp.showPage('quotation');
  }
  window.addEventListener('message',event=>{const frame=$('productKvSelectorFrame'),message=event.data||{};if(event.source!==frame?.contentWindow)return;if(message.type==='KEYSUITE_PRODUCT_FRAME_READY'){frameReady=true;if(queued){const next=queued;queued=null;frame.contentWindow.postMessage(next,'*')}}});
  window.addEventListener('message',event=>{
    const frame=$('productKvSelectorFrame'),message=event.data;
    if(event.source!==frame?.contentWindow||message?.type!=='KEYSUITE_PRODUCT_CURVE_STATE')return;
    if(message.requestId===activeCurveRequest?.requestId&&message.model===activeCurveRequest.model)clearCurveLoadTimer();
  });
  document.addEventListener('input',event=>{if(event.target?.id==='kvProductModelInput')render()});document.addEventListener('change',event=>{if(['kvProductMaterial','kvProductSeal','kvProductElastomer','kvProductBareShaft'].includes(event.target?.id)){render();const frame=$('productKvSelectorFrame');if(frameReady&&frame?.closest('#productCurveHost')){const model=activeCurveRequest?.model||'';$('productCurveTitle').textContent=displayModel(model);clearPinnedModelIdentity(frame);post(model,'view')}}});
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{if(event.detail?.page!=='productKv')cleanupCurve()});
  window.KeySuiteKVProduct={version:'5.00.43',render,pageShown:id=>{if(id==='productKv')render();else cleanupCurve()},payloadFor,routeSelection,cleanupCurve,clearPinnedModelIdentity,activeCurveRequest:()=>activeCurveRequest?{...activeCurveRequest}:null};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})();
