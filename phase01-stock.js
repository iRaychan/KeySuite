(() => {
  'use strict';

  const FAMILY = {
    productChc:'CHC_G2',productEs:'ES',productBfi:'BFI',productBgf:'BGF',productBsv:'BSV',
    productBsw:'BSW',productCr:'CR',productKv:'KV',productIso:'ISO',productSo:'SO',
    productHSC:'HSC',productG:'G',productB:'B',productBCP:'BCP',productBGJ:'BGJ',
    productGws:'GWS',productMotor:'MOTOR',productEngine:'ENGINE',productCoupling:'COUPLING',
    productBaseplate:'BASEPLATE',productManifold:'MANIFOLD',productKeyplc:'KEYPLC'
  };
  const ASSEMBLY = new Set(['ASSEMBLY','PUMPSET','SYSTEM']);
  const COMPONENTS = new Set(['MOTOR','ENGINE','COUPLING','BASEPLATE','GWS','MANIFOLD','KEYPLC']);
  const badgeQuery = '.phase-stock-badge';
  const id = name => document.getElementById(name);
  const value = name => id(name)?.value;
  const normalize = value => String(value??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const modelKey = (family,model) => {
    let key=normalize(model);
    if(family==='BFI')key=key.replace(/^BFIN/,'BFI').replace(/[TE]$/,'');
    if(family==='CHC_G1'||family==='CHC_G2')key=key.replace(/^CHC[SN](?=\d)/,'CHC');
    return key;
  };
  const allowed = () => !!window.KEYSUITE_SECURE_DATA &&
    !!window.KeySuitePermissions && window.KeySuitePermissions.level('view_stock')!=='none';
  let requests = new Map();
  let generation = 0;
  let scheduled = false;
  let pendingPaint = 0;

  function stockData(families=null) {
    if(!allowed())return Promise.resolve([]);
    const auth=window.KEYSUITE_SECURE_DATA;
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client)return Promise.resolve([]);
    const key=families?[...new Set(families)].sort().join(','):'*';
    const full=requests.get('*'), previous=requests.get(key);
    const reusable=entry=>entry?.auth===auth&&(!entry.at||Date.now()-entry.at<12000);
    if(reusable(full))return full.promise;
    if(reusable(previous))return previous.promise;
    const current=requests;
    const entry={auth,at:0};
    entry.promise=(async()=>{
      try{
        const {data,error}=await client.rpc('keysuite_quick_stock_v50210',{p_families:families});
        if(error||!Array.isArray(data))throw error||new Error('Stock response unavailable');
        if(current!==requests||auth!==window.KEYSUITE_SECURE_DATA||!allowed())return [];
        entry.at=Date.now();
        return data;
      }catch(error){
        if(current.get(key)===entry)current.delete(key);
        console.warn('Quick Stock Check unavailable',error?.message||error);
        return [];
      }
    })();
    requests.set(key,entry);
    return entry.promise;
  }

  function canonicalFamily(family,generation) {
    return family==='CHC'?(generation==='G1'?'CHC_G1':'CHC_G2'):family;
  }
  function variantFor(family,material,phase) {
    if(family!=='BFI')return material;
    if(!phase)return '';
    return (['SS316','BFIN'].includes(normalize(material))?'BFIN':'BFI')+':'+phase;
  }
  function esKey(material,type) {
    return window.KeySuiteESConfigurationOrder?.pricingKey(material,type)||material;
  }
  function configurationOptions(family) {
    const es=window.KeySuiteProduct?.esProductChoices();
    const controls={
      CHC_G1:['productMaterial','productSeal','productElastomer','productConnection'],
      CHC_G2:['productMaterial','productSeal','productElastomer','productConnection'],
      BFI:['bfiProductMaterial','bfiProductSeal','bfiProductElastomer','','bfiProductPhase'],
      CR:['crProductMaterial','crProductSeal','crProductElastomer','crProductConnection'],
      KV:['kvProductMaterial','kvProductSeal','kvProductElastomer'],
      ISO:['isoMaterial','isoSeal','isoElastomer','','','isoSealType'],
      SO:['soMaterial','soSeal','soElastomer','','','soSealType'],
      HSC:['hscMaterial','hscSeal','hscElastomer','','','hscSealType'],
      BGJ:['bgjMaterial'],G:['','','','','gProductPhase'],
      BSW:['','','','','bswProductPhase','','bswProductFloat'],
      BSV:['','','','','bsvProductPhase','','bsvProductFloat']
    }[family]||[];
    const [material,seal,elastomer,connection,phase,type,floatSwitch]=controls.map(value);
    const optionLabels=Object.fromEntries(['material','seal','elastomer','connection','phase','type','floatSwitch'].map(
      (name,index)=>[name,id(controls[index])?.selectedOptions?.[0]?.text]).filter(([,value])=>value));
    if(family==='ES')return {variant:es?.pricingMaterial,material:es?.material,seal:es?.sealMaterial,type:es?.sealType,elastomer:es?.elastomer};
    const variant=['ISO','SO','HSC'].includes(family)?esKey(material,type):variantFor(family,material,phase);
    return {variant,material,seal,type,elastomer,connection,phase,floatSwitch,optionLabels};
  }

  function productReference(row,actions,family) {
    if(family==='CHC_G2'&&row.querySelector('[data-product-g1-view]'))family='CHC_G1';
    const direct=row.querySelector('[data-product-g1-view],[data-product-view]');
    const heading=row.querySelector('h3,th[scope=row],td b,td strong,td:first-child');
    let model=direct?.dataset.productG1View||direct?.dataset.productView||heading?.dataset.model||heading?.textContent?.trim();
    if(!model)return null;
    const config=configurationOptions(family);
    let productId=row.dataset.esProductRow;
    if(family==='BFI'){
      model=actions.querySelector('[data-bfi-model]')?.dataset.bfiModel||model;
      config.phase=row.dataset.bfiStockPhase||config.phase;
      config.variant=variantFor(family,config.material,config.phase);
      delete config.optionLabels.phase;
    }
    if(family==='BSW'){
      const identity=window.KeySuiteBSWPricing?.identity(model,{motor_phase:config.phase,float_switch:config.floatSwitch==='Yes'});
      if(identity?.base){model=identity.base.model;config.variant=identity.variant}
    }
    if(family==='BSV'){
      const base=actions.querySelector('[data-model]')?.dataset.model;
      const variant=config.phase==='1Ph'?'MA':'T';
      model=base||model.replace(new RegExp(variant+'$','i'),'').trim();
      config.variant=variant;
    }
    if(['CHC_G1','CHC_G2'].includes(family)){
      config.variant=({'SS304 (Cast Iron Connection)':'CHC',SS304:'CHCS',SS316:'CHCN'})[config.material]||config.variant;
    }
    if(family==='GWS')productId=actions.querySelector('[data-gws-quote]')?.dataset.gwsQuote;
    if(family==='KEYPLC')productId=actions.querySelector('[data-keyplc-quote]')?.dataset.keyplcQuote;
    return {family,model,productId,...config};
  }

  function itemSource(item) {
    const source=item.pricingSource||item.pricing_source||item.source||{};
    if(typeof source==='object')return source;
    try{return JSON.parse(source)||{}}catch{return {}}
  }

  function quotationReference(item) {
    const source=itemSource(item);
    const pump=item.pumpData||{};
    const family=canonicalFamily(source.product_family||item.productFamily||pump.product,source.generation_code||pump.generation_code);
    if(item.manualItem||!family||family==='MANUAL')return null;
    const children=source.assembly_items||item.pumpsetData?.bom||item.items||[];
    if(ASSEMBLY.has(family)){
      const references=children.map(quotationReference).filter(Boolean);
      const pumps=references.filter(ref=>!COMPONENTS.has(ref.family));
      // One pump in a set is authoritative. Distinct pumps in a system need a delivery rule.
      const unique=new Map(pumps.map(ref=>[JSON.stringify(ref),ref]));
      if(unique.size===1)return unique.values().next().value;
      if(family==='ASSEMBLY'&&!pumps.length&&references.length===1)return references[0];
      return null;
    }
    const phase=source.motor_phase||pump.motor_phase;
    let variant=source.stock_check?.stockVariant||source.material_variant||source.variant||source.material||pump.keysuite_material;
    if(family==='BFI'&&!String(variant||'').includes(':'))variant=variantFor(family,source.pump_material||variant,phase);
    const type=source.seal_type||pump.keysuite_seal_type;
    if(['ES','ISO','SO','HSC'].includes(family))variant=esKey(variant,type);
    return {
      family,productId:source.stock_check?.stockProductId||source.product_id||pump.es_product_id||pump.iso_product_id,
      configurationId:source.stock_check?.stockConfigurationId||source.stock_configuration_id||source.configuration?.stock_configuration_id,
      model:source.stock_check?.stockModel||source.technical_model||source.price_model||pump.base_model||pump.model||source.model||item.model,
      variant,material:source.pump_material||source.material||pump.keysuite_material,
      seal:source.seal_material||source.seal_faces||source.seal||pump.keysuite_seal,type,
      elastomer:source.elastomer||source.seal_elastomer||pump.keysuite_elastomer,
      connection:source.connection||pump.connection||pump.keysuite_connection,phase,
      floatSwitch:source.float_switch??pump.float_switch
    };
  }

  const optionKey = input => {
    const normalized=normalize(input);
    return ({
      CARCER:'CARBONCERAMIC',CARBONCERAMICCACE:'CARBONCERAMIC',
      SILICONCARBIDESICSIC:'SILICONCARBIDE',SICSIC:'SILICONCARBIDE',
      TUNGSTENTUCTUC:'TUNGSTEN',MECHSEAL:'MECHANICALSEAL',MS:'MECHANICALSEAL',
      GP:'GLANDPACKING',STAINLESSSTEEL304:'SS304',STAINLESSSTEEL316:'SS316',
      TRUE:'YES',FALSE:'NO',SINGLEPHASE:'1PH',THREEPHASE:'3PH'
    })[normalized]||normalized;
  };
  function configurationMatches(configuration,reference) {
    return Object.values(configuration.dimensions||{}).every(({label,values})=>{
      const field=({
        MATERIAL:'material',PUMPMATERIAL:'material',SEALTYPE:'type',SEALMATERIAL:'seal',
        MECHANICALSEAL:'seal',SEALFACES:'seal',ELASTOMER:'elastomer',CONNECTION:'connection',
        CONNECTIONTYPE:'connection',PHASE:'phase',SUPPLY:'phase',FLOATSWITCH:'floatSwitch'
      })[normalize(label)];
      if(!field||reference[field]==null||reference[field]==='')return true;
      const choices=[reference[field],reference.optionLabels?.[field]];
      if(field==='material')choices.push(reference.variant);
      return values.some(v=>choices.some(choice=>choice!=null&&optionKey(v)===optionKey(choice)));
    });
  }
  function findQuantity(rows,reference) {
    if(!reference)return null;
    const {family,model,productId,configurationId,variant}=reference;
    const candidates=rows.filter(row=>row.family===family);
    const exactKey=productId&&(String(productId).startsWith(family+':')?productId:family+':'+productId);
    const byId=candidates.filter(row=>row.key===exactKey);
    const models=byId.length?byId:candidates.filter(row=>modelKey(family,row.model)===modelKey(family,model));
    if(models.length!==1)return null;
    let configurations=models[0].configurations||[];
    if(configurationId)configurations=configurations.filter(c=>c.id===configurationId);
    else {
      configurations=configurations.filter(c=>configurationMatches(c,reference));
      if(variant){
        const exact=configurations.filter(c=>normalize(c.variant)===normalize(variant));
        // Some catalogues track an unqualified configuration with no price-list link.
        // Never substitute an unlinked configuration when the model has variant links.
        if(exact.length||configurations.some(c=>c.variant))configurations=exact;
      }else if(configurations.some(c=>c.variant)&&configurations.length!==1)return null;
    }
    if(configurations.length!==1)return null;
    const count=Number(configurations[0].on_hand);
    return Number.isFinite(count)&&count>=0?count:null;
  }

  function paintBadge(badge,count) {
    const text=count==null?'—':String(count);
    if(badge.textContent!==text)badge.textContent=text;
    badge.dataset.stockState=count==null?'unknown':count>0?'available':'zero';
    badge.setAttribute('aria-label',count==null?'On Hand unavailable':`${count} On Hand`);
  }
  function badge() {
    const element=document.createElement('span');
    element.className='phase-stock-badge no-print';
    paintBadge(element,null);
    return element;
  }

  function productBadges(page,family) {
    const output=[];
    for(const actions of page.querySelectorAll('.product-model-actions,.route-actions')){
      if(!actions.querySelector('button'))continue;
      const row=actions.closest('.product-model-row,tr');
      if(!row)continue;
      const reference=productReference(row,actions,family);
      if(!reference)continue;
      let element=actions.querySelector(badgeQuery);
      if(!element){element=badge();actions.prepend(element)}
      if(actions.firstElementChild!==element)actions.prepend(element);
      output.push([element,reference]);
    }
    return output;
  }

  async function paintActive() {
    const page=document.querySelector('.page.active');
    if(!page)return;
    const token=++pendingPaint;
    const gen=generation;
    if(!allowed()){
      page.querySelectorAll(badgeQuery).forEach(node=>paintBadge(node,null));
      return;
    }
    const productFamily=FAMILY[page.id];
    const entries=productFamily?productBadges(page,productFamily):[];
    if(page.id==='quotation'){
      for(const row of page.querySelectorAll('.quote-item')){
        const data=window.getQuoteItemData?.(row);
        const anchor=row.querySelector(badgeQuery);
        if(anchor&&data)entries.push([anchor,quotationReference(data),row]);
      }
    }
    if(!entries.length)return;
    const families=[...new Set(entries.map(([,ref])=>ref?.family).filter(Boolean))];
    const rows=families.length?await stockData(families):[];
    if(token!==pendingPaint||gen!==generation||!page.classList.contains('active'))return;
    for(const [element,reference,row] of entries){
      if(!element.isConnected)continue;
      const count=findQuantity(rows,reference);
      paintBadge(element,count);
      if(row)window.KeySuiteItemDelivery?.setStock(row,count);
    }
  }

  function schedule() {
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{
      scheduled=false;
      void paintActive();
    });
  }

  function invalidate() {
    ++generation;
    requests=new Map();
    document.querySelectorAll(badgeQuery).forEach(node=>paintBadge(node,null));
    schedule();
    if(id('quickStockDialog')?.open)void loadDialog();
  }

  function paintDialog(rows,search='') {
    const query=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const fragment=document.createDocumentFragment();
    const limit=150;
    let matches=0;
    for(const row of rows){
      for(const config of row.configurations?.length?row.configurations:[null]){
        const dimensions=Object.values(config?.dimensions||{}).map(({values})=>values.join(' / ')).filter(Boolean);
        const configText=[config?.variant,...dimensions].filter(Boolean).join(' · ')||'—';
        const searchable=[row.model,row.family,configText].join(' ').toLowerCase();
        if(!query.every(term=>searchable.includes(term)))continue;
        if(++matches>limit)continue;
        const element=document.createElement('tr');
        for(const [index,text] of [row.model,row.family,configText,config?.total,config?.reserve,config?.incomplete,config?.on_hand].entries()){
          const cell=element.insertCell();
          cell.textContent=text==null?'—':String(text);
          if(index===6)cell.dataset.stockState=text==null?'unknown':Number(text)>0?'available':'zero';
        }
        fragment.append(element);
      }
    }
    id('quickStockRows').replaceChildren(fragment);
    id('quickStockStatus').textContent=!rows.length?'Stock information is unavailable.':
      !matches?'No stock matches this search.':matches>limit?'Showing '+limit+' of '+matches+' configurations. Refine the search.':'';

  }
  async function loadDialog() {
    const gen=generation;
    const dialog=id('quickStockDialog');
    id('quickStockStatus').textContent=allowed()?'Loading stock…':'Stock viewing permission is required.';
    id('quickStockRows').replaceChildren();
    id('quickStockSearch').oninput=null;
    if(!allowed())return;
    const rows=await stockData();
    if(!dialog.open||gen!==generation)return;
    id('quickStockStatus').textContent=rows.length?'':'Stock information is unavailable.';
    const search=id('quickStockSearch');
    search.oninput=()=>paintDialog(rows,search.value);
    paintDialog(rows,search.value);
  }
  function openDialog(){
    const dialog=id('quickStockDialog');
    if(!dialog||dialog.open)return;
    dialog.showModal();
    id('quickStockSearch').focus();
    void loadDialog();
  }
  function quickStockButton(){
    const button=document.createElement('button');
    button.type='button';
    button.className='dashboard-tool-button phase-quick-stock-button no-print';
    button.title='Quick Stock Check';
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l7-3 7 3-7 3zM3 5v10l7 4v-11m7-3v5"></path><circle cx="16" cy="15" r="4"></circle><path d="m19 18 3 3"></path></svg>';
    button.addEventListener('click',openDialog);
    return button;
  }
  function install(){
    for(const note of document.querySelectorAll('#dashboardNotesButton,.page-note-access')){
      note.closest('.page')?.querySelector('.phase-stock-tools')?.remove();
      if(!note.previousElementSibling?.classList.contains('phase-quick-stock-button'))note.before(quickStockButton());
    }
    const page=document.querySelector('.page.active');
    if(!page||page.querySelector('.phase-quick-stock-button'))return;
    const header=page.querySelector(':scope > .page-title-row,:scope > .dashboard-page-title');
    const toolbar=document.createElement('div');
    toolbar.className='page-note-tools phase-stock-tools no-print';
    toolbar.append(quickStockButton());
    if(header)header.append(toolbar);
    else page.prepend(toolbar);
  }
  function initialize(){
    install();
    id('quickStockClose')?.addEventListener('click',()=>id('quickStockDialog').close());
    const observer=new MutationObserver(records=>{
      const relevant=records.some(({target,type,addedNodes})=>
        type==='attributes'?target.matches('section.page'):
          [...addedNodes].some(node=>node.nodeType===1&&
            (node.matches('.product-model-row,.quote-item,.page-note-access,.route-actions,tr')||
              node.querySelector('.product-model-row,.quote-item,.page-note-access,.route-actions'))));
      if(relevant){install();schedule()}
    });
    observer.observe(id('appView'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    document.addEventListener('change',event=>{
      const page=event.target.closest('.page.active');
      if(page?.id in FAMILY){
        ++pendingPaint;
        page.querySelectorAll(badgeQuery).forEach(node=>paintBadge(node,null));
        schedule();
      }
    });
    window.addEventListener('focus',schedule);
    for(const type of ['KEYSUITE_STOCK_REFRESHED','KEYSUITE_AUTH_CONTEXT_READY','KEYSUITE_AUTH_CONTEXT_CLEARED','keysuite-permissions-changed'])
      window.addEventListener(type,invalidate);
    schedule();
  }
  document.addEventListener('DOMContentLoaded',initialize,{once:true});
  window.KeySuitePhaseStock={badge,schedule,quotationReference,findQuantity};
})();
