/* KeyStock V1.05 */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid=()=>crypto.randomUUID(), sort=(a,b)=>(a.sort_order-b.sort_order)||String(a.id).localeCompare(String(b.id));
  let state=null, tab='check', selected='', family='', query='', location='', busy=false, request=0, entryId=uid(), correction=null;
  let stockCodes=null, codeEditing=false, codeSeries=null, codeQuery='', codePage=0;
  const codeDraft=new Map();
  const codeCatalogueCache=new WeakMap();
  const codePageSize=50;
  const pages={
    check:['Stock Check','M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
    missing:['Missing Parts','M12 3l9 5v8l-9 5-9-5V8l9-5Zm0 5v5m0 3v.1'],
    reservations:['Reservations','M6 4h12v16l-6-4-6 4z'],
    movement:['Stock Movement','M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4'],
    history:['Stock History','M3 12a9 9 0 1 0 3-7M3 3v5h5m4-2v6l4 2'],
    serial:['SN Search','M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
    receive:['Add Stock','M4 7l8-4 8 4v10l-8 4-8-4V7zm0 0 8 4 8-4m-8 4v10'],
    dropdowns:['Dropdown Management','M3 4h18v3l-7 7v6l-4-2v-4L3 7z'],
    references:['Supplier & Location','M4 5h16v14H4z'],
    codes:['Stock Code','M3 7h18M3 12h18M3 17h18'],
    summary:['Stock Summary','M4 19h16M7 16v-4m5 4V8m5 8V4']
  };
  const navIcon=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`;
  const locationLabel=id=>state.locations.find(l=>l.id===id)?.label||'Not Assigned';
  let stockFilter=emptyStockFilter();
  let historyFilter=emptyHistoryFilter();
  let movementFilter={period:'1',from:'',to:'',open:false};
  let dropdownFilter=['','','',''];
  let dropdownSeries='', dropdownKind='critical', dropdownOption='', optionDraft=null, criticalDraft=null;
  let missingFilter={model:'',series:'',component:''};
  let newestFirst=false, batchEdit=null;
  const detailFilters={critical:'',normal:''};
  const detailSections={critical:false,normal:false};
  const expandedConfigurations=new Set();
  const stockV105=()=>state?.config_version==='v105';
  const stockVersion=()=>stockV105()?'V1.05':state.config_version==='v104'?'V1.04':state.config_version==='v103'?'V1.03':ledger()?'V1.02':'V1.01';
  const statusChoices=['','unconfigured','zero','positive'];
  const statusPreferenceKey=()=>{
    const a=window.KEYSUITE_ACCESS||{},user=window.KeySuiteAuth?.getSession?.()?.user?.id||a.user_id||a.email||window.KEYSUITE_PROFILE?.email;
    return a.company_id&&user?`keysuite:stock-status:${a.company_id}:${String(user).toLowerCase()}`:'';
  };
  function stockStatusPreference(value){
    const key=statusPreferenceKey();
    if(!key)return '';
    try{
      if(value===undefined){
        const saved=localStorage.getItem(key)||'';
        return statusChoices.includes(saved)?saved:'';
      }
      if(value)localStorage.setItem(key,value);
      else localStorage.removeItem(key);
    }catch(_){}
    return '';
  }

  const timeFrameDays={stockMovementTime:[1,7,30,90],stockHistoryTime:[1,7,30,90,365]};
  let restoredPreferenceKey='';
  let sidebarCollapsed=false;
  const sidebarTabHeights=new Map();
  function setSidebarCollapsed(collapsed, persist=false){
    sidebarCollapsed=collapsed;
    const tabs=$('stockTabs'),workspace=tabs?.closest('.stock-workspace');
    if(!workspace)return;
    const wasCollapsed=workspace.classList.contains('stock-sidebar-collapsed');
    for(const button of tabs.querySelectorAll('[data-tab]')){
      if(collapsed&&!wasCollapsed){
        const height=button.getBoundingClientRect().height;
        if(height)sidebarTabHeights.set(button.dataset.tab,height);
      }
      const height=collapsed&&sidebarTabHeights.get(button.dataset.tab);
      button.style.height=height?height+'px':'';
    }
    workspace.classList.toggle('stock-sidebar-collapsed',collapsed);
    tabs.inert=collapsed;
    $('stockSidebarExpand').hidden=!collapsed;
    const key=statusPreferenceKey();
    if(persist&&key)try{localStorage.setItem(key.replace(':stock-status:',':stock-sidebar:'),collapsed?'collapsed':'expanded');}catch(_){}
  }
  function timeFramePreference(id,filter,read=false){
    const key=statusPreferenceKey();
    if(!key)return;
    const storageKey=key.replace(':stock-status:',':stock-period:')+':'+id+':today-default';
    try{
      if(!read){
        const next=JSON.stringify({period:filter.period,from:filter.from,to:filter.to});
        if(localStorage.getItem(storageKey)!==next)localStorage.setItem(storageKey,next);
        return;
      }
      const prior=JSON.parse(localStorage.getItem(storageKey));
      if(!prior||!['all','custom',...timeFrameDays[id].map(String)].includes(prior.period))return;
      filter.period=prior.period;
      for(const field of ['from','to'])filter[field]=/^\d{4}-\d{2}-\d{2}$/.test(prior[field])?prior[field]:'';
    }catch(_){}
  }
  const ledger=()=>state?.ledger;
  const ledgerCap=key=>state?.ledger_permissions?.[key]===true;
  const canSummary=()=>window.KeySuitePermissions?.level('view_stock_summary')==='full';
  const canViewStock=()=>window.KeySuitePermissions?.level('view_stock')!=='none';
  const canDropdowns=()=>ledger()?ledgerCap('manage_stock_dropdowns'):state.can_manage;
  let actionContext=null, movementDraft=null, snTerm='';
  // Shared dispatch context: memory only, never part of the saved user preferences.
  let sharedDispatch={customerId:'',customerName:'',invoice:''};
  let checkWorkflow=true;
  const clearSharedDispatch=()=>{sharedDispatch={customerId:'',customerName:'',invoice:''};};
  function finishCheckAction(){
    const linked=actionContext?.fromCheck;
    actionContext=null;movementDraft=null;
    if(linked&&trail.at(-1)?.tab==='detail')back();
  }
  function sharedCustomerDraft(){
    return {customer_id:sharedDispatch.customerId,customer_name:sharedDispatch.customerName};
  }
  const caps = key => state?.permissions?.[key] === true;
  const mayEdit = () => ['add_stock_model','edit_stock_model','delete_stock_model'].some(caps);
  const natural = new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  const catalogueOrder=window.KeySuiteCatalogueOrder;
  const orderConfigurations=(rows,series,key=x=>x.variant||x.id||x.code)=>catalogueOrder?.sort(series,rows,key)||
    (series==='ES'&&window.KeySuiteESConfigurationOrder?[...rows].sort((a,b)=>window.KeySuiteESConfigurationOrder.rank(key(a))-window.KeySuiteESConfigurationOrder.rank(key(b))):rows);
  const legacyStockLabels={CHC_G1:'CHC C4',CHC_G2:'CHC C6'};
  const seriesLabel=code=>legacyStockLabels[code]||window.KeySuiteProductFamilies?.label(code)||code;
  const orderSeries=(rows,key=value=>value)=>[...rows].sort((a,b)=>
    natural.compare(seriesLabel(key(a)),seriesLabel(key(b)))||natural.compare(key(a),key(b)));
  const eligibleCatalogue=()=> (state?.catalog||[]).filter(i=>!i.unavailable&&!i.independent);
  const eligibleSeries=()=>orderSeries([...new Set(eligibleCatalogue().map(i=>i.family))]);
  const displayModel=(code,name)=>catalogueOrder?.modelName(code,name)??name;
  const rating = i => {
    if (i.family.toUpperCase() !== 'MOTOR') return null;
    const explicit = i.model.match(/(\d+(?:\.\d+)?)\s*(kW|HP)\b/i);
    const model = i.model.match(/^\d?BM(\d+(?:\.\d+)?)-/i);
    const value = explicit?.[1] ?? i.rating ?? model?.[1];
    return value == null || value === '' || !Number.isFinite(Number(value))
      ? null : {value:Number(value),unit:(explicit?.[2] || i.rating_unit || 'HP').toUpperCase()};
  };
  function modelCompare(a,b) {
    const order = natural.compare(a.brand,b.brand) || natural.compare(a.family,b.family);
    if (order) return order;
    const x=rating(a), y=rating(b);
    if (x && y) {
      const motorOrder=natural.compare(x.unit,y.unit) || x.value-y.value;
      if (motorOrder) return motorOrder;
    } else if (x || y) return x ? -1 : 1;
    return window.KeySuitePumpCatalogue.compare(a.family,a.model,b.model) || natural.compare(a.key,b.key);
  }
  let authContext=0;
  let editMode=false, editKey='', status='';
  let detailPhase='';
  const trail=[];
  const expanded=new Set();
  const scrollRoot=()=>document.querySelector('main');
  function moveTo(next,key,phase='') {
    if (next===tab && (!key || key===selected) && phase===detailPhase) return;
    if(activeReceiptForm||busyReceiptForm())return;
    if(!approveLeavingCodes())return;
    if(next==='check')checkWorkflow=true;
    if(next==='summary'&&tab!=='summary')stockSummaryMode='Series';
    movementDraft=null;
    trail.push({tab,selected,family,query,location,status,detailPhase,scroll:scrollRoot()?.scrollTop||0,y:window.scrollY});
    if (trail.length>40) trail.shift();
    tab=next;
    detailPhase=next==='detail'?phase:'';
    if(next==='history')historyFilter.period='1';
    batchEdit=null;
    if(next==='detail'){
      detailFilters.critical=detailFilters.normal='';
      detailSections.critical=detailSections.normal=false;
    }
    if(key){selected=key;if(next!=='detail'){family=item().family;query='';}}
    correction=null;
    entryId=uid();
    render();
    scrollRoot()?.scrollTo(0,0);
    window.scrollTo(0,0);
  }
  function back() {
    if(!approveLeavingCodes())return true;
    const prev=trail.pop();
    if(!prev)return false;
    ({tab,selected,family,query,location,status,detailPhase}=prev);
    if(tab==='history')historyFilter.period='1';
    actionContext=null;movementDraft=null;
    if(tab==='check')checkWorkflow=true;

    correction=null;batchEdit=null;entryId=uid();render();
    requestAnimationFrame(()=>{scrollRoot()?.scrollTo(0,prev.scroll);window.scrollTo(0,prev.y);});
    return true;
  }
  // A release, focus loss or pointer cancellation cancels the gesture. Keyboard Space also works.
  function hold(button, seconds, callback) {
    const label=button.textContent;
    button.cancelStockHold?.();
    button.textContent=label;
    button.stockHoldEvents?.abort();
    const events=button.stockHoldEvents=new AbortController();
    let timer, started;
    function cancel(){clearTimeout(timer);timer=undefined;button.textContent=label;}
    button.cancelStockHold=cancel;
    function start(){
      if(timer || button.disabled || busy)return;
      started=performance.now();
      const tick=()=>{
        const left=seconds-(performance.now()-started)/1000;
        if(left<=0){
          cancel();
          // The release click must not activate the freshly rendered Done Editing action.
          const suppress=e=>{e.preventDefault();e.stopImmediatePropagation();};
          const events=['pointerup','keyup','blur','pointercancel'];
          const release=()=>setTimeout(()=>{
            button.removeEventListener('click',suppress,true);
            events.forEach(name=>button.removeEventListener(name,release));
          },0);
          button.addEventListener('click',suppress,{capture:true,once:true});
          events.forEach(name=>button.addEventListener(name,release));
          callback();return;
        }
        button.textContent=`Hold ${Math.ceil(left)}s`;
        timer=setTimeout(tick,80);
      };
      tick();
    }
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      button.setPointerCapture(e.pointerId);
      start();
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture','blur']) button.addEventListener(event,cancel,{signal:events.signal});
    button.onkeydown=e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();if(!e.repeat)start();}};
    button.onkeyup=cancel;
    button.oncontextmenu=e=>e.preventDefault();
    button.onclick=e=>e.preventDefault();
  }
  function refOptions(type,value='',includeRetired=false) {
    return state[type+'s'].filter(r=>includeRetired||!r.retired||r.id===value)
      .sort((a,b)=>natural.compare(a.label,b.label))
      .map(r=>`<option value="${r.id}" ${r.id===value?'selected':''}>${esc(r.label)}${r.retired?' (retired)':''}</option>`).join('');
  }
  function inlineReference(type,value='') {
    const label=type==='location'?'Location':'Supplier (optional)';
    const empty=type==='location'?'Not Assigned':'None';
    return `<div class="stock-ref"><label>${label}<select name="${type}_id"><option value="">${empty}</option>${refOptions(type,value)}</select></label>
      ${caps('manage_stock_'+type+'s')?`<button type="button" class="btn secondary" data-inline-ref="${type}" aria-label="Add ${type}">+ Add</button>`:''}</div>`;
  }
  function bindInlineReferences(form) {
    form.querySelectorAll('[data-inline-ref]').forEach(button=>button.onclick=async()=>{
      if(busy)return;
      const type=button.dataset.inlineRef, label=window.prompt(type==='location'?'New location code':'New supplier name')?.trim();
      if(!label)return;
      busy=true;button.disabled=true;
      const id=uid(), snapshot=state, token=request;
      try {
        await rpc(type,{id,label});
        if(token!==request||state!==snapshot)return;
        state[type+'s'].push({id,label,retired:false});
        const select=form.elements[type+'_id'];
        select.innerHTML=`<option value="">${type==='location'?'Not Assigned':'None'}</option>`+refOptions(type,id);
        message(`${label} added and selected.`);
      } catch(e){message(e.message,true);}
      finally{busy=false;button.disabled=false;}
    });
  }
  let referenceTab='supplier',referenceFilter='';
  function referenceList(){
    const allowed=caps('manage_stock_'+referenceTab+'s')&&editMode;
    return state[referenceTab+'s'].filter(r=>textMatch(r.label,referenceFilter)).sort((a,b)=>natural.compare(a.label,b.label)).map(r=>`<li>${esc(r.label)}${r.retired?' (inactive)':''} ${allowed?`<button class="btn secondary" data-ref-type="${referenceTab}" data-rename-ref="${r.id}">Edit</button> ${r.retired?`<button class="btn secondary" data-ref-type="${referenceTab}" data-retire-ref="${r.id}">Restore</button>`:`<button class="btn secondary" data-remove-reference="${r.id}">Delete or deactivate</button>`}`:''}</li>`).join('');
  }
  function referencePage(){
    return `<h2>Supplier &amp; Location</h2><div class="stock-reference-tabs">${['supplier','location'].map(type=>`<button class="btn secondary" data-reference-tab="${type}" aria-pressed="${type===referenceTab}">${type==='supplier'?'Supplier':'Location'}</button>`).join('')}</div>
    <div class="stock-reference-filter"><label for="masterFilter">Filter</label><input type="search" id="masterFilter" value="${esc(referenceFilter)}"><button class="btn secondary" id="masterClear">Clear</button></div>
    ${editMode&&caps('manage_stock_'+referenceTab+'s')?`<form data-ref-form="${referenceTab}"><label>Name<input name="label" required></label><button class="btn">Add</button></form>`:''}
    <ul class="stock-ref-list" id="masterRows">${referenceList()}</ul>`;
  }
  function bindReferencePage(){
    const update=()=>{$('masterRows').innerHTML=referenceList();bindReferences();};
    $('masterFilter').oninput=e=>{referenceFilter=e.target.value;update()};
    $('masterClear').onclick=()=>{referenceFilter='';$('masterFilter').value='';update()};
    $('stockContent').querySelectorAll('[data-reference-tab]').forEach(b=>b.onclick=()=>{referenceTab=b.dataset.referenceTab;referenceFilter='';render()});
    $('masterRows').onclick=e=>{const id=e.target.closest('[data-remove-reference]')?.dataset.removeReference;if(id&&editMode&&confirm('Delete this unused entry, or deactivate it if it has history?'))save('delete_'+referenceTab,{id})};
    bindReferences();
  }
  function manageReferences(type) {
    if(!caps('manage_stock_'+type+'s'))return '';
    const label=type==='location'?'Locations':'Suppliers';
    return `<details><summary>Manage stock ${label.toLowerCase()}</summary>
      <form class="stock-tools" data-ref-form="${type}">
        <label>${type==='location'?'Location code':'Supplier name'}<input name="label" required></label>
        <button class="btn">Add ${type}</button>
      </form>
      <ul class="stock-ref-list">${state[type+'s'].map(r=>`<li>${esc(r.label)}${r.retired?' (retired)':''}
        <button class="btn secondary" data-ref-type="${type}" data-rename-ref="${r.id}">Rename</button>
        <button class="btn secondary" data-ref-type="${type}" data-retire-ref="${r.id}">${r.retired?'Restore':'Retire'}</button></li>`).join('')}</ul>
    </details>`;
  }
  function bindReferences() {
    const root=$('stockContent');
    root.querySelectorAll('[data-ref-form]').forEach(f=>f.onsubmit=e=>{
      e.preventDefault();
      save(f.dataset.refForm,{id:uid(),label:new FormData(f).get('label')});
    });
    root.querySelectorAll('[data-rename-ref],[data-retire-ref]').forEach(b=>b.onclick=()=>{
      const type=b.dataset.refType, r=state[type+'s'].find(r=>r.id===(b.dataset.renameRef||b.dataset.retireRef));
      if(!r)return;
      if(b.dataset.renameRef){
        const label=window.prompt('New name or code',r.label)?.trim();
        if(label)save(type,{id:r.id,label,retired:r.retired});
      } else if(window.confirm(`${r.retired?'Restore':'Retire'} ${r.label}?`)){
        save(type,{id:r.id,label:r.label,retired:!r.retired});
      }
    });
  }
  function targetPicker(mapping) {
    return `<details class="stock-copy" data-copy-mode="${mapping?'mappings':'setup'}">
      <summary>${mapping?'Copy Pricelist Mappings':'Copy Setup / Apply Setup to Selected Models'}</summary>
      <p>${mapping?'Copy matching selections to the target model’s own Pricelist variant. Copy its dropdown setup first.':'Copy missing groups and options. Existing setup stays intact.'}</p>
      <div class="stock-tools"><label>Filter target models<input data-target-filter></label>
      <button class="btn secondary" data-pick="all">Select All</button>
      <button class="btn secondary" data-pick="none">Deselect All</button>
      <output aria-live="polite" data-target-count></output></div>
      <div class="stock-targets"></div>
      <div class="stock-actions">${mapping?'<button class="btn" data-copy="selected">Copy Selected Mappings</button><button class="btn secondary" data-copy="all">Copy All Mappings</button>':'<button class="btn" data-copy="setup">Apply Setup to Selected Models</button>'}</div>
    </details>`;
  }
  function bindCopy() {
    $('stockContent').querySelectorAll('[data-copy-mode]').forEach(panel=>{
      const mapping=panel.dataset.copyMode==='mappings', picked=new Set();
      const targets=items().filter(i=>i.key!==selected&&!i.unavailable&&
        (mapping ? !i.independent&&i.family===item().family : !family||i.family===family));
      const filter=panel.querySelector('[data-target-filter]');
      const list=panel.querySelector('.stock-targets');
      const count=()=>panel.querySelector('[data-target-count]').textContent=`${picked.size} selected`;
      const visible=()=>targets.filter(i=>[i.brand,i.family,i.model].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase()));
      function renderTargets(){
        list.innerHTML=visible().map(i=>`<label><input type="checkbox" data-target="${esc(i.key)}" ${picked.has(i.key)?'checked':''}>${esc(i.family+' · '+i.model)}</label>`).join('')||'<p>No matching targets.</p>';
        count();
      }
      filter.oninput=renderTargets;
      list.onchange=e=>{const key=e.target.dataset.target;if(!key)return;if(e.target.checked)picked.add(key);else picked.delete(key);count();};
      panel.querySelector('[data-pick=all]').onclick=()=>{visible().forEach(i=>picked.add(i.key));renderTargets();};
      panel.querySelector('[data-pick=none]').onclick=()=>{picked.clear();renderTargets();};
      panel.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{
        if(!picked.size)return message('Select at least one target model.',true);
        const p={item_key:selected,targets:[...picked]};
        if(b.dataset.copy==='selected'){
          p.mapping_ids=[...$('stockContent').querySelectorAll('[data-select-mapping]:checked')].map(n=>n.dataset.selectMapping);
          if(!p.mapping_ids.length)return message('Select at least one saved mapping.',true);
        }
        save(mapping?'copy_mappings':'copy',p);
      });
      renderTargets();
    });
  }

  const item=key=>items().find(x=>x.key===(key||selected));
  function items(){const all=new Map((state?.catalog||[]).map(x=>[x.key,x]));for(const x of state?.items||[])if(!all.has(x.key))all.set(x.key,{...x,choices:[],unavailable:!x.independent});return [...all.values()].map(x=>x.family==='ISO'?{...x,model:displayModel(x.family,x.model)}:x).sort(modelCompare);}
  const belongs=(g,key)=>g.item_key===key||!!g.series_key&&g.series_key===item(key)?.family;
  const groups=(kind)=>state.groups.filter(g=>belongs(g,selected)&&!g.retired&&(!kind||g.kind===kind)).sort(sort);
  const options=g=>state.options.filter(o=>o.group_id===g.id&&!o.retired).sort(sort);
  const choices=()=>orderConfigurations(item()?.choices||[],item()?.family);
  const choiceOptions=value=>'<option value="">Unmapped — select exact configuration</option>'+choices().map(v=>`<option value="${esc(v.code)}" ${v.code===value?'selected':''}>${esc(inventoryVariantLabel(item(),v.code)===v.code?v.label:inventoryVariantLabel(item(),v.code))}</option>`).join('');
  function message(text,error=false,tone=''){$('stockMessage').textContent=text;$('stockMessage').className='stock-message'+(error?' error':tone?' '+tone:'');}
  async function rpc(action,payload={}){
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client)throw Error('Sign in to connect KeyStock.');
    if(action==='void_movement'){
      const {data,error}=await client.rpc('keysuite_void_stock_movement_v50215',{
        p_event_id:payload.event_id,p_revision:payload.revision,p_request_id:payload.request_id
      });
      if(error)throw error;
      return data;
    }
    const p={...payload,config_client:'v104',stock_client:'v105',...(action==='state'?{ledger_client:'v102'}:{})};
    const {data,error}=await client.rpc('keysuite_stock_v100',{p_action:action,p_payload:p});
    if(error)throw error;
    return data;
  }
  async function load() {
    const token=++request;
    message('Loading catalogue and stock…');
    try {
      if(!canViewStock()&&canSummary()){
        state={catalog:[],items:[],permissions:{},ledger_permissions:{},config_version:'v105'};
        tab='summary';render();message('KeyStock · Stock Summary');
        return true;
      }
      const [data,,codes]=await Promise.all([rpc('state'),catalogueOrder?.refresh(),fetchStockCodes().catch(()=>null)]);
      if(token!==request)return false;
      if(!data?.permissions)throw Error('The KeyStock V1.01 database migration is required.');
      state=data;
      stockCodes=codes;
      if(restoredPreferenceKey!==statusPreferenceKey()){
        restoredPreferenceKey=statusPreferenceKey();
        timeFramePreference('stockMovementTime',movementFilter,true);
      }
      status=stockStatusPreference()||status;
      render();
      window.dispatchEvent(new Event('KEYSUITE_STOCK_REFRESHED'));
      const writable=data.can_manage||Object.values(data.permissions).some(Boolean);
      message(`KeyStock ${stockVersion()} · ${items().length.toLocaleString()} catalogue models · ${writable?'Editing available':'Read only'}`);
      return true;
    }catch(e){
      if(token!==request)return false;
      if(!state)clearStockView();
      message(isStockTimeout(e)?'KeyStock took too long to load. Use Refresh to try again.':'KeyStock is unavailable. Use Refresh to try again.',true);
      return false;
    }
  }
  async function save(action,payload,after) {
    if(busy)return;
    busy=true;
    const context=authContext;
    const buttons=[...$('stockContent').querySelectorAll('button:not(:disabled)')];
    buttons.forEach(b=>b.disabled=true);
    message('Saving…');
    try {
      const result=await rpc(action,payload);
      await window.KeySuiteStockCost?.refresh();
      if(context!==authContext)return;
      if(after)after(result);
      if(!await load())return;
      if(action==='copy'||action==='copy_mappings'){
        const unmapped=result.unmapped?` (${result.unmapped} Unmapped)`:'';
        message(`Copy completed. ${result.copied} copied, ${result.skipped} skipped, ${result.failed} failed${unmapped}.`);
      }else if(action==='void_movement'){
        message(result?.already_voided?'This movement is already voided.':'Movement voided and stock reconciled.');
      }else message('Saved successfully.');
    }catch(e){
      if(context===authContext)message(e.message,true);
    }finally{
      buttons.forEach(b=>b.disabled=false);
      busy=false;
    }
  }
  function filters(withModel=false){return `<div class="stock-tools"><label>Product Family<select id="stockFamily"><option value="">All families</option>${orderSeries([...new Set(items().map(i=>i.family))].sort(natural.compare)).map(f=>`<option ${family===f?'selected':''}>${esc(f)}</option>`).join('')}</select></label><label>Search model / brand<input id="stockQuery" value="${esc(query)}" placeholder="Search catalogue"></label>${withModel?`<label>Model / Item<select id="stockModel"><option value="">Select a model</option>${filtered().map(i=>`<option value="${esc(i.key)}" ${i.key===selected?'selected':''}>${esc(i.model)}</option>`).join('')}</select></label>`:''}</div>`;}
  const filtered=()=>items().filter(i=>(!family||i.family===family)&&(!query||[i.brand,i.family,i.model,stockCodes?.[i.key]].join(' ').toLowerCase().includes(query.toLowerCase())));
  async function fetchStockCodes(changes=null){
    const context=authContext,client=window.KeySuiteAuth?.getClient?.();
    if(!client||!canViewStock())return null;
    const {data,error}=await client.rpc('keysuite_stock_codes_v50212',{p_changes:changes});
    if(context!==authContext)return null;
    if(error)throw error;
    return data;
  }
  function approveLeavingCodes(){
    if(tab!=='codes')return true;
    if(busy)return false;
    if(codeDraft.size&&!window.confirm('Discard unsaved Stock Code changes?'))return false;
    codeDraft.clear();codeEditing=false;
    return true;
  }
  function codeCatalogue(){
    let catalogue=codeCatalogueCache.get(state);
    if(!catalogue){
      catalogue=new Map();
      for(const model of items()){
        if(!catalogue.has(model.family))catalogue.set(model.family,[]);
        catalogue.get(model.family).push(model);
      }
      codeCatalogueCache.set(state,catalogue);
    }
    return catalogue;
  }
  const codeRows=()=>codeCatalogue().get(codeSeries)||[];
  const codeValue=i=>codeDraft.get(i.key)??stockCodes?.[i.key]??'';
  function codeCounts(){
    const rows=codeRows(),assigned=rows.filter(i=>codeValue(i).trim()).length;
    return `Total Models ${rows.length} · Assigned ${assigned} · Unassigned ${rows.length-assigned}`;
  }
  function stockCodeTable(){
    const needle=codeQuery.trim().toLowerCase();
    const matches=codeRows().filter(i=>!needle||[i.model,codeValue(i)].some(v=>v.toLowerCase().includes(needle)));
    if(!matches.length){codePage=0;return '<p>No matching models.</p>';}
    const pages=Math.ceil(matches.length/codePageSize);
    codePage=Math.min(codePage,pages-1);
    const start=codePage*codePageSize;
    const models=matches.slice(start,start+codePageSize);
    return `<div class="stock-code-table-wrap">
      <table class="pricelist-table stock-code-table"><colgroup><col><col></colgroup>
      <thead><tr><th scope="col">Model</th><th scope="col">Stock Code</th></tr></thead><tbody>
      ${models.map(i=>`<tr><th scope="row">${esc(i.model)}</th><td>
        ${codeEditing?`<input aria-label="Stock Code for ${esc(i.model)}" maxlength="120" data-code-key="${esc(i.key)}" value="${esc(codeValue(i))}">`:`<span class="stock-code-value" title="${esc(codeValue(i))}">${esc(codeValue(i))}</span>`}
      </td></tr>`).join('')}</tbody></table>
      ${pages>1?`<div class="stock-code-pagination" role="group" aria-label="Stock Code pages">
        <button type="button" class="btn secondary" data-code-page="-1" ${codePage===0?'disabled':''}>Previous</button>
        <span role="status">${start+1}–${start+models.length} of ${matches.length}</span>
        <button type="button" class="btn secondary" data-code-page="1" ${codePage===pages-1?'disabled':''}>Next</button></div>`:''}</div>`;
  }
  function stockCodePage(){
    if(stockCodes===null)return '<h2>Stock Code</h2><p>Stock Code storage is unavailable. Refresh to retry or verify the V5.02.12 migration.</p>';
    const catalogue=codeCatalogue();
    const series=orderSeries([...catalogue.keys()]);
    if(!catalogue.has(codeSeries)){codeSeries=series[0]??null;codePage=0;}
    return `<h2>Stock Code</h2><div class="stock-tools">
      <label>Series<select id="stockCodeSeries">${series.map(s=>`<option value="${esc(s)}" ${codeSeries===s?'selected':''}>${esc(seriesLabel(s))}</option>`).join('')}</select></label>
      <label>Search by Model or Stock Code<input type="search" id="stockCodeQuery" value="${esc(codeQuery)}"></label>
      </div><p id="stockCodeCounts">${codeCounts()}</p>
      <div id="stockCodeTable">${stockCodeTable()}</div>`;
  }
  function renderCodeEditAction(){
    const host=$('stockCodeEditAction');
    host.querySelector('button')?.cancelStockHold?.();
    host.innerHTML=tab==='codes'&&stockCodes!==null&&codeSeries!==null&&canDropdowns()?
      (codeEditing?`<button type="button" class="btn secondary" id="stockCodeSave" ${codeDraft.size?'':'disabled'}>Save All</button>`:
       '<button type="button" class="btn secondary" id="stockCodeUnlock">Hold 3s to Edit</button>'):'';
  }
  function bindStockCodes(){
    const series=$('stockCodeSeries');
    if(!series)return;
    series.onchange=()=>{
      if(!approveLeavingCodes()){series.value=codeSeries;return;}
      codeSeries=series.value;codeQuery='';codePage=0;
      render();
    };
    const table=$('stockCodeTable');
    const updateTable=()=>{table.innerHTML=stockCodeTable();};
    $('stockCodeQuery').oninput=e=>{codeQuery=e.target.value;codePage=0;updateTable();};
    table.onclick=e=>{
      const page=e.target.closest('[data-code-page]');
      if(busy||!page)return;
      codePage+=Number(page.dataset.codePage);
      updateTable();
      (table.querySelector(`[data-code-page="${page.dataset.codePage}"]:not(:disabled)`)||
        table.querySelector('[data-code-page]:not(:disabled)'))?.focus({preventScroll:true});
      const heading=table.querySelector('thead');
      if(heading&&heading.getBoundingClientRect().top<0)heading.scrollIntoView({block:'start'});
    };
    const unlock=$('stockCodeUnlock');
    if(unlock)hold(unlock,3,()=>{if(tab==='codes'&&unlock.isConnected&&canDropdowns()){codeEditing=true;render();}});
    const button=$('stockCodeSave');
    if(!button)return;
    table.oninput=e=>{
      const key=e.target.dataset.codeKey;
      if(!key)return;
      const next=e.target.value.trim();
      if(next===(stockCodes[key]||''))codeDraft.delete(key);
      else codeDraft.set(key,next);
      $('stockCodeCounts').textContent=codeCounts();
      button.disabled=!codeDraft.size;
    };
    button.onclick=async()=>{
      if(busy||!canDropdowns()||!codeDraft.size)return;
      busy=true;
      const context=authContext;
      for(const control of $('stockContent').querySelectorAll('button,input,select'))control.disabled=true;
      button.disabled=true;
      $('stockRefresh').disabled=true;
      try {
        const saved=await fetchStockCodes(Object.fromEntries(codeDraft));
        if(context!==authContext||!saved)return;
        stockCodes=saved;codeDraft.clear();codeEditing=false;message('Stock Codes saved.');
      } catch(error) {
        if(context===authContext)message(error.message,true);
      } finally {
        busy=false;
        $('stockRefresh').disabled=false;
        if(context===authContext)render();
      }
    };
  }
  function bindFilters(){if($('stockFamily'))$('stockFamily').onchange=e=>{family=e.target.value;render();};if($('stockQuery'))$('stockQuery').onchange=e=>{query=e.target.value;render();};if($('stockModel'))$('stockModel').onchange=e=>{selected=e.target.value;correction=null;entryId=uid();render();};}
  const optionLabel=value=>(Array.isArray(value)?value:[value]).map(id=>state.options.find(o=>o.id===id)?.label||'').filter(Boolean).join(', ')||'—';
  function configurationPrefix(config){
    return Object.entries(config?.selections||{}).filter(([id])=>state.groups.some(g=>g.id===id&&g.kind==='normal'))
      .sort(([a],[b])=>a.localeCompare(b)).flatMap(([id,values])=>[values].flat().sort().map(v=>state.options.find(o=>o.id===v)?.prefix||'')).filter(Boolean).join(' / ');
  }
  function compactConfiguration(config){
    const variant=inventoryVariantLabel(/^(BFI|BSI|BHI):/.test(config?.item_key||'')?item(config.item_key):null,config?.variant)||'Unconfigured',prefix=configurationPrefix(config);
    return variant+(prefix?' — '+prefix:'');
  }
  function inventoryVariantLabel(model,variant){
    if(hasSkuPricelistLink(model?.family))return model.choices?.find(choice=>choice.code===variant)?.label?.replaceAll('Â·','·')||variant;
    const phase=model?.family==='BFI'&&String(variant||'').match(/^(BFIN?):([13])Ph$/i);
    if(!phase)return variant;
    const name=String(model.model).replace(/^BFIN?\b/i,phase[1].toUpperCase()).replace(/[TE]+$/i,'');
    return name+(phase[2]==='3'?'T':'')+' · '+phase[2]+'Ph';
  }
  function configLabel(config){const terms=[];for(const [gid,oid] of Object.entries(config.selections||{})){const g=state.groups.find(g=>g.id===gid);terms.push(`${g?.label||'Retired group'}: ${optionLabel(oid)}`);}if(config.variant)terms.unshift(config.variant);return terms.join(' · ')||'Unconfigured';}
  function stockSearch(term) {
    const match=window.KeyStockModelSearch.compile(term);
    const labels=new Map(state.options.map(option=>[option.id,option]));
    return (model,config,projection)=> {
      if(!model)return false;
      const base=[model.model,stockCodes?.[model.key],model.brand,model.family,projection?.model];
      if(!config)return match(base);
      const selected=Object.values(config.selections||{}).flat().flatMap(id=>{
        const option=labels.get(id);
        return option?[option.label,option.prefix]:[];
      });
      return match(base,[config.variant,inventoryVariantLabel(model,config.variant),...selected]);
    };
  }
  function stockRows() {
    const active=new Map(), missing=new Map(), configs=new Map();
    for(const b of currentBatches()){
      if(b.voided_at)continue;
      const list=active.get(b.configuration_id)||[];
      list.push(b);active.set(b.configuration_id,list);
    }
    for(const q of ledger()?[]:state.critical_quantities){
      const list=missing.get(q.opening_id)||[];
      list.push(q);missing.set(q.opening_id,list);
    }
    for(const config of state.configurations){
      const byLocation=new Map();
      for(const b of active.get(config.id)||[]){
        const location=b.location_id||'';
        const row=byLocation.get(location)||{config,location,quantity:0,complete:0,incomplete:0,reserved:0,missing:new Map()};
        row.quantity+=b.total??Number(b.quantity);
        row.complete+=Number(b.quantity);
        row.incomplete+=Number(b.incomplete||0);
        row.reserved+=Number(b.reserved||0);
        for(const q of missing.get(b.id)||[])row.missing.set(q.option_id,(row.missing.get(q.option_id)||0)+Number(q.missing_quantity));
        byLocation.set(location,row);
      }
      const list=configs.get(config.item_key)||[];
      list.push(...byLocation.values());configs.set(config.item_key,list);
    }
    return items().flatMap(item=>{
      const rows=configs.get(item.key)||[];
      return rows.length?rows.map(r=>({...r,item,assemblable:stockV105()?r.complete:Math.max(0,r.quantity-Math.max(0,...r.missing.values()))}))
        :[{item,config:null,location:'',quantity:0,assemblable:0}];
    });
  }
  const formatQty = n => n.toLocaleString(undefined,{maximumFractionDigits:12});
  const textMatch=(value,term)=>String(value??'').toLowerCase().includes(term.trim().toLowerCase());
  const configById=()=>new Map(state.configurations.map(c=>[c.id,c]));
  const malaysianDate=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'});
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const localDate=timestamp=>{
    if(/^\d{4}-\d{2}-\d{2}$/.test(String(timestamp)))return String(timestamp);
    if(timestamp==null||timestamp==='')return '';
    const d=new Date(timestamp);if(!Number.isFinite(d.getTime()))return '';
    const parts=Object.fromEntries(malaysianDate.formatToParts(d).map(p=>[p.type,p.value]));
    return parts.year+'-'+parts.month+'-'+parts.day;
  };
  const displayDate=value=>{const iso=localDate(value);if(!iso)return '';const [y,m,d]=iso.split('-');return d+' '+months[Number(m)-1]+' '+y;};
  const displayTimestamp=value=>{const date=displayDate(value);return date?date+' · '+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value))+' MYT':'';};
  // Native date controls vary by browser/locale. Keep the original named ISO
  // input for forms and filters; use a validated, English date editor and an
  // accessible calendar for the presentation layer only.
  function parseStockDate(text){
    const m=/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(text.trim());
    if(!m)return '';
    const month=months.findIndex(v=>v.toLowerCase()===m[2].toLowerCase())+1,day=Number(m[1]),year=Number(m[3]);
    if(!month||year<1000||year>9999||day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate())return '';
    return m[3]+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  }
  let closeStockCalendar=()=>{};
  function bindStockDates(root){
    root.querySelectorAll('input[type="date"]').forEach(iso=>{
      const label=iso.closest('label')?.textContent.trim()||'Date',required=iso.required;
      const wrapper=document.createElement('span');wrapper.className='stock-date-editor';
      const text=document.createElement('input');text.type='text';text.className='stock-date-text';text.autocomplete='off';text.placeholder='DD MMM YYYY';text.setAttribute('aria-label',label+' (DD MMM YYYY)');
      text.value=displayDate(iso.value);text.required=required;text.disabled=iso.disabled;text.readOnly=iso.readOnly;
      const calendar=document.createElement('button');calendar.type='button';calendar.className='stock-date-toggle';calendar.setAttribute('aria-label','Open '+label+' calendar');calendar.setAttribute('aria-expanded','false');calendar.disabled=iso.disabled||iso.readOnly;
      calendar.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M8 3v5M16 3v5" stroke="currentColor" stroke-width="2"/></svg>';
      const syncColor=()=>{if(iso.dataset.entryColor)text.dataset.entryColor=iso.dataset.entryColor;};
      iso.type='hidden';iso.required=false;iso.before(wrapper);wrapper.append(iso,text,calendar);syncColor();
      let committed=iso.value,editing=false;
      const validate=()=>{const next=parseStockDate(text.value),empty=!text.value.trim();text.setCustomValidity((empty&&!required)||next?'':'Enter a valid date as DD MMM YYYY (for example 05 Jan 2026).');return next;};
      const commit=()=>{
        const next=validate();if(text.validationMessage)return false;
        if(next)text.value=displayDate(next);
        if(committed!==next){
          committed=next;iso.value=next;
          editing=true;iso.dispatchEvent(new Event('input',{bubbles:true}));iso.dispatchEvent(new Event('change',{bubbles:true}));editing=false;syncColor();
        }
        return true;
      };
      text.addEventListener('input',()=>{const next=validate();iso.value=next;});
      text.addEventListener('change',commit);
      text.addEventListener('blur',()=>{if(text.value.trim()&&parseStockDate(text.value))commit();else if(!text.value.trim()&&!required)commit();});
      text.addEventListener('keydown',e=>{if(e.key==='Enter'){if(!commit()){e.preventDefault();text.reportValidity();}}if(e.key==='Escape')closeStockCalendar();});
      iso.addEventListener('input',()=>{if(!editing){committed=iso.value;text.value=displayDate(iso.value);validate();}});
      iso.addEventListener('change',()=>{if(!editing){committed=iso.value;text.value=displayDate(iso.value);validate();}syncColor();});
      const open=()=>{
        if(calendar.getAttribute('aria-expanded')==='true'){closeStockCalendar();return;}
        closeStockCalendar();
        const popup=document.createElement('div');popup.className='stock-calendar-popup';popup.setAttribute('role','dialog');popup.setAttribute('aria-label',label+' calendar');
        document.body.append(popup);calendar.setAttribute('aria-expanded','true');
        const start=(parseStockDate(text.value)||localDate(Date.now())).split('-');let y=Number(start[0]),m=Number(start[1])-1;
        const button=(value,aria,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=value;b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
        const setDate=next=>{text.value=displayDate(next);commit();closeStockCalendar();text.focus();};
        function draw(){
          const heading=document.createElement('div');heading.className='stock-calendar-head';
          const shift=delta=>{const date=new Date(Date.UTC(y,m+delta,1));y=date.getUTCFullYear();m=date.getUTCMonth();draw();};
          const title=document.createElement('b');title.textContent=months[m]+' '+y;
          heading.append(button('‹','Previous month',()=>shift(-1)),title,button('›','Next month',()=>shift(1)));
          const grid=document.createElement('div');grid.className='stock-calendar-grid';
          ['Mo','Tu','We','Th','Fr','Sa','Su'].forEach(d=>{const h=document.createElement('span');h.textContent=d;grid.append(h);});
          for(let i=0;i<(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7;i++)grid.append(document.createElement('span'));
          for(let d=1;d<=new Date(Date.UTC(y,m+1,0)).getUTCDate();d++){
            const value=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),day=button(String(d),displayDate(value),()=>setDate(value),value===iso.value?'stock-cal-selected':'');
            if(value===iso.value)day.setAttribute('aria-current','date');grid.append(day);
          }
          const footer=document.createElement('div');footer.className='stock-calendar-foot';footer.append(button('Today','Choose today',()=>setDate(localDate(Date.now()))));
          if(!required)footer.append(button('Clear','Clear date',()=>{text.value='';commit();closeStockCalendar();}));
          footer.append(button('Close','Close calendar',()=>{closeStockCalendar();calendar.focus();}));popup.replaceChildren(heading,grid,footer);
        }
        const place=()=>{const r=wrapper.getBoundingClientRect();popup.style.left=Math.max(8,Math.min(r.left,innerWidth-popup.offsetWidth-8))+'px';popup.style.top=Math.max(8,r.bottom+popup.offsetHeight+8>innerHeight?r.top-popup.offsetHeight-4:r.bottom+4)+'px';};
        const outside=e=>{if(!wrapper.contains(e.target)&&!popup.contains(e.target))closeStockCalendar();};
        const key=e=>{if(e.key==='Escape'){closeStockCalendar();calendar.focus();}};
        closeStockCalendar=()=>{popup.remove();calendar.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key);window.removeEventListener('resize',place);document.removeEventListener('scroll',place,true);closeStockCalendar=()=>{};};
        draw();place();document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key);window.addEventListener('resize',place);document.addEventListener('scroll',place,true);popup.querySelector('button')?.focus();
      };
      calendar.onclick=open;
    });
  }
  function currentBatches(){
    if(!ledger())return state.opening_balances;
    const lots=new Map(ledger().lots.map(l=>[l.id,l])),heldSerials=new Map();
    for(const unit of state.incomplete_units||[]){
      if(unit.closed_at||!unit.serial)continue;
      const serials=heldSerials.get(unit.position_id)||[];
      serials.push(unit.serial);heldSerials.set(unit.position_id,serials);
    }
    const openings=new Map(state.opening_balances.map(b=>[b.id,b]));
    return ledger().positions.map(p=>{
      const lot=lots.get(p.lot_id);
      const opening=openings.get(lot.opening_id);
      const incomplete=Number(p.incomplete||0);
      return {...p,incomplete,total:Number(p.quantity)+incomplete,available:Number(p.quantity)-Number(p.reserved||0),
        serials:[...(p.serials||[]),...(heldSerials.get(p.id)||[])],
        opening_id:lot.opening_id,supplier:lot.supplier,supplier_id:lot.supplier_id,created_at:lot.fifo_at,
        cost:lot.unit_cost_myr,received_on:lot.received_on,batch_no:lot.batch_no,remarks:lot.remarks??opening?.remarks,legacy:!!opening,snapshot:opening?.snapshot};
    });
  }
  const leftStockColumns=['Model','Configuration','Date','Location','From','To'];
  const stockTable=(headers,rows,empty,attributes='')=>`<div class="stock-scroll"><table class="stock-phase2-table"
    data-stock-left="${headers.flatMap((h,i)=>leftStockColumns.includes(h)?[i+1]:[]).join(' ')}" ${attributes}>
    <colgroup>${headers.map(h=>`<col class="${h==='Date'?'stock-col-date':h==='Model'?'stock-col-model':''} ${['Model','Configuration','Date','Location','From','To'].includes(h)?'stock-col-text':'stock-col-center'} ${['Cost (RM)','Total','Reserve','Not Complete','On Hand','Actions'].includes(h)?'stock-col-metric':''}">`).join('')}</colgroup>
    <thead><tr>${headers.map(h=>`<th scope="col" class="${h==='Date'?'stock-th-date':h==='Model'?'stock-th-model':''}">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length?rows.join(''):`<tr><td colspan="${headers.length}">${esc(empty)}</td></tr>`}</tbody></table></div>`;
  const textRow=values=>`<tr>${values.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`;
  function batchesForCheck(configs) {
    if(tab==='detail'&&trail.at(-1)?.tab==='location'){
      return currentBatches().filter(b=>!b.voided_at&&configs.has(b.configuration_id)&&(b.location_id||'')===location);
    }
    const prefix=stockFilter.location.trim().toLowerCase();
    const supplier=stockFilter.supplier;
    const supplierNames=new Map(state.suppliers.map(s=>[s.id,s.label]));
    const locations=new Map(state.locations.map(l=>[l.id,l.label.toLowerCase()]));
    return currentBatches().filter(b=>!b.voided_at&&configs.has(b.configuration_id)
      &&(!prefix||((b.total??Number(b.quantity))>0&&locations.get(b.location_id)?.startsWith(prefix)))
      &&(!supplier.trim()||textMatch(b.supplier,supplier)||textMatch(supplierNames.get(b.supplier_id),supplier))
      &&(!stockFilter.serial.trim()||b.serials?.some(serial=>textMatch(serial,stockFilter.serial))));
  }
  function stockCheckResults(){
    const catalogue=new Set(state.catalog.map(i=>i.key));
    const visibleItems=items().filter(i=>!family||i.family===family);
    const byKey=new Map(visibleItems.map(i=>[i.key,i]));
    const projections=new Map(visibleItems.map(i=>[i.key,
      isBfiStock(i)?bfiPhaseModels(i):needsCatalogue(i.family)&&!catalogue.has(i.key)?[]:[i]]));
    const metricKey=config=>{
      const rows=projections.get(config.item_key);
      if(!rows)return config.item_key;
      if(!rows.length)return config.item_key+':historical';
      if(!rows[0].stockPhase)return config.item_key;
      const phase=stockProjection(config.variant);
      return config.item_key+':'+(rows.some(row=>row.stockPhase===phase)?phase:'historical');
    };
    const search=stockSearch(query);
    const configs=new Map(state.configurations.filter(config=>{
      const phase=stockProjection(config.variant);
      const projection=projections.get(config.item_key)?.find(row=>row.stockPhase===phase);
      return search(byKey.get(config.item_key),config,projection);
    }).map(config=>[config.id,config]));
    const totals=new Map(), reserves=new Map(), incomplete=new Map(), configured=new Set([...configs.values()].map(metricKey));
    for(const b of batchesForCheck(configs)){
      const key=metricKey(configs.get(b.configuration_id));
      totals.set(key,(totals.get(key)||0)+(b.total??Number(b.quantity)));
      reserves.set(key,(reserves.get(key)||0)+Number(b.reserved||0));
      incomplete.set(key,(incomplete.get(key)||0)+Number(b.incomplete||0));
    }
    const requireBatch=Boolean(stockFilter.location.trim()||stockFilter.supplier.trim()||stockFilter.serial.trim());
    const matches=i=>{
      const key=i.stockPhase?i.key+':'+i.stockPhase:i.key;
      if(!configured.has(key)&&!search(byKey.get(i.key),null,i))return false;
      const total=totals.get(key)||0;
      return (!requireBatch||totals.has(key))&&(status!=='positive'||total>0)
        &&(status!=='zero'||total===0)&&(status!=='unconfigured'||!configured.has(key));
    };
    const models=visibleItems.flatMap(i=>projections.get(i.key)).sort(modelCompare).filter(matches);
    const historical=visibleItems.filter(i=>totals.has(i.key+':historical'))
      .map(i=>({...i,stockPhase:'historical'})).filter(matches);
    const renderRows=list=>list.map(i=>{
      const key=i.stockPhase?i.key+':'+i.stockPhase:i.key;
      const total=totals.get(key)||0, reserve=reserves.get(key)||0, missing=incomplete.get(key)||0;
      return `<tr><td><button class="stock-link" data-stock-detail="${esc(i.key)}" data-stock-phase="${esc(i.stockPhase)}">${esc(i.model)}</button>
        <small>${esc(i.brand)} · ${esc(i.family)}</small></td><td>${formatQty(total)}</td><td>${ledger()?formatQty(reserve):'—'}</td>
        <td>${stockV105()?formatQty(missing):'—'}</td><td>${formatQty(total-(stockV105()?reserve+missing:0))}</td></tr>`;
    });
    const headers=['Model','Total','Reserve','Not Complete','On Hand'];
    const rows=renderRows(models);
    return `<p class="stock-summary">${formatQty(models.length)} ${models.length===1?'model':'models'} shown</p>
      ${stockTable(headers,rows,'No stock matches these filters.','aria-label="Stock Check results"')}
      ${['phase','catalogue'].map(review=>{
        const records=historical.filter(i=>(i.family==='GWS'?'catalogue':'phase')===review);
        const title='Historical stock requiring '+review+' review';
        return records.length?`<details><summary>${title} (${records.length})</summary>
          ${stockTable(['Model','Total','Reserve','Not Complete','On Hand'],renderRows(records),'','aria-label="'+title+'"')}</details>`:'';
      }).join('')}`;
  }
  function customerPicker(id,name,value='',identity='',required=false){
    return `<div class="stock-picker" data-customer-picker><div class="stock-dispatch-input"><input id="${id}" name="${name}" value="${esc(value)}" autocomplete="off" placeholder="Search or enter customer" data-entry-color="shared" ${required?'required':''}><button type="button" aria-label="Clear customer">×</button></div><input type="hidden" name="customer_id" value="${esc(identity)}"><div class="stock-dispatch-results" hidden></div></div>`;
  }
  function invoicePicker(id,value=''){
    return `<div class="stock-dispatch-input"><input id="${id}" name="invoice_no" value="${esc(value)}" data-entry-color="shared" autocomplete="off"><button type="button" aria-label="Clear invoice number">×</button></div>`;
  }
  function bindCustomerPicker(root,onChange=()=>{}){
    const input=root.querySelector('input:not([type=hidden])'),identity=root.querySelector('[name=customer_id]'),results=root.querySelector('.stock-dispatch-results');
    let seq=0,timer;
    const hide=()=>{results.hidden=true;results.replaceChildren();};
    const save=(id,name)=>{identity.value=id;input.value=name;onChange(id,name);};
    const choose=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onmousedown=e=>e.preventDefault();b.onclick=fn;return b;};
    input.oninput=()=>{save('',input.value);const token=++seq;clearTimeout(timer);hide();const term=input.value.trim();if(!term)return;
      timer=setTimeout(async()=>{try{
        const {data,error}=await window.KeySuiteAuth.getClient().from('ks_customers').select('id,company_name,customer_entity_key,assigned_user_email,business_registration_no').eq('status','active').ilike('company_name','%'+term.replace(/[\\%_]/g,'\\$&')+'%').order('company_name').limit(100);
        if(error)throw error;if(token!==seq||!input.isConnected||document.activeElement!==input)return;
        const unique=[...new Map((data||[]).map(r=>[r.id,r])).values()];
        const groups=window.KeySuiteCustomerSelection?.groups(unique)||unique.map(r=>({label:r.company_name,name:r.company_name,rows:[r]}));
        results.replaceChildren(...groups.map(g=>choose(g.label,()=>{
          if(g.rows.length===1){save(g.rows[0].id,g.name);hide();input.focus();return;}
          results.replaceChildren(...g.rows.map(r=>choose((window.KeySuiteCustomerSelection?.owner(r)||'Account')+' · '+String(r.id).slice(-8),()=>{save(r.id,g.name);hide();input.focus();})));
        })));results.hidden=!results.children.length;
      }catch(error){if(token===seq&&input.isConnected)message(error.message,true);}},180);
    };
    input.onblur=()=>setTimeout(()=>{if(!results.contains(document.activeElement))hide();},120);
    input.onkeydown=e=>{if(e.key==='Escape'){seq++;hide();}if(e.key==='ArrowDown'&&!results.hidden){e.preventDefault();results.firstElementChild?.focus();}};
    root.querySelector('button').onclick=()=>{seq++;clearTimeout(timer);save('','');hide();input.focus();};
  }
  function bindInvoicePicker(input,onChange=()=>{}){input.oninput=()=>onChange(input.value);input.nextElementSibling.onclick=()=>{input.value='';onChange('');input.focus();};}
  // Search wraps the existing authoritative select, keeping its exact IDs and change logic.
  function placeReceiptPicker(root){
    const input=root.querySelector('.stock-dispatch-input input'),results=root.querySelector('.stock-dispatch-results');if(results.hidden)return;
    const r=input.getBoundingClientRect(),below=innerHeight-r.bottom-8,above=r.top-8,up=below<240&&above>below;
    Object.assign(results.style,{position:'fixed',left:r.left+'px',right:'auto',width:Math.min(Math.max(r.width,245),innerWidth-r.left-8)+'px',top:up?'auto':r.bottom+4+'px',bottom:up?innerHeight-r.top+4+'px':'auto',maxHeight:Math.max(60,Math.min(240,up?above:below))+'px',marginTop:'0',zIndex:'1000'});
  }
  document.addEventListener('scroll',e=>{if(e.target.closest?.('.stock-dispatch-results'))return;document.querySelectorAll('#stockReceiptRows .stock-model-picker, .stock-location-picker').forEach(placeReceiptPicker);},true);
  function bindModelPicker(control,choices,receipt=false){
    let root=control.closest('.stock-model-picker');
    if(!root){root=document.createElement('div');root.className='stock-picker stock-model-picker';control.before(root);
      if(!receipt){control.hidden=true;root.append(control);}
      root.insertAdjacentHTML('beforeend','<div class="stock-dispatch-input"><input type="text" autocomplete="off" placeholder="Search model" aria-label="Search model" data-entry-color="auto"><button type="button" aria-label="Clear model">×</button></div><div class="stock-dispatch-results" hidden></div>');
      if(receipt){const temp=root.querySelector('input');temp.replaceWith(control);control.removeAttribute('list');control.dataset.entryColor='auto';}
    }
    const input=root.querySelector('.stock-dispatch-input input'),results=root.querySelector('.stock-dispatch-results');
    const list=choices||[...control.options].filter(o=>o.value).map(o=>[o.value,o.textContent]);const match=()=>list.find(([id,label])=>label.toLowerCase()===input.value.trim().toLowerCase());
    if(!receipt){input.value=list.find(([id])=>id===control.value)?.[1]||'';input.required=control.required;}
    const hide=()=>{results.hidden=true;results.replaceChildren();};
    const set=(id,label)=>{input.value=label;control.value=receipt?label:id;input.setCustomValidity('');hide();control.dispatchEvent(new Event('change',{bubbles:true}));};
    const draw=()=>{const term=input.value.trim().toLowerCase();results.replaceChildren(...list.filter(([id,label])=>label.toLowerCase().includes(term)).map(([id,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onmousedown=e=>e.preventDefault();b.onclick=()=>set(id,label);return b;}));results.hidden=!results.children.length;
      if(receipt&&!results.hidden)placeReceiptPicker(root);
    };
    input.onfocus=draw;input.oninput=()=>{if(!receipt)control.value='';input.setCustomValidity(match()?'':'Select a valid catalogue model');draw();};
    input.onblur=()=>{setTimeout(()=>{if(!input.isConnected||results.contains(document.activeElement))return;const hit=match();if(hit&&!receipt&&control.value!==hit[0])set(...hit);else{hide();if(!hit&&!receipt&&control.value==='')control.dispatchEvent(new Event('change',{bubbles:true}));}},100);};
    input.onkeydown=e=>{if(e.key==='Escape')hide();if(e.key==='Enter'&&match()){e.preventDefault();set(...match());}if(e.key==='ArrowDown'&&!results.hidden){e.preventDefault();results.firstElementChild?.focus();}};
    root.querySelector('button').onclick=()=>set('','');
  }
  function bindLocationPickers(container){
    const selector='select[name="location"], select[name="location_id"], select[name="source_location"], select#stockLocation';
    for(const select of container.querySelectorAll(selector)){
      if(select.dataset.locationPicker)continue;
      select.dataset.locationPicker='true';
      const root=document.createElement('div');
      root.className='stock-picker stock-location-picker';
      select.before(root);
      root.append(select);
      select.hidden=true;
      root.insertAdjacentHTML('beforeend','<div class="stock-dispatch-input"><input type="text" autocomplete="off" aria-label="Search location"><button type="button" data-location-clear aria-label="Clear location">×</button></div><div class="stock-dispatch-results" hidden></div>');
      const input=root.querySelector('input'), results=root.querySelector('.stock-dispatch-results');
      input.required=select.required;
      select.required=false;
      if(select.dataset.entryColor) input.dataset.entryColor=select.dataset.entryColor;
      input.placeholder=select.querySelector('option[value=""]')?.textContent||'Search location';
      const options=()=>[...select.options].filter(o=>o.value&&!o.disabled).sort((a,b)=>
        window.KeySuitePumpCatalogue.compare(/^CHC/i.test(a.text)&&/^CHC/i.test(b.text)?'CHC':'',a.text,b.text));
      const normalize=value=>value.trim().toLowerCase();
      const match=()=>options().find(o=>normalize(o.text)===normalize(input.value));
      const hide=()=>{results.hidden=true;results.replaceChildren();};
      const sync=()=>{
        input.value=select.value ? select.selectedOptions[0]?.text||'' : '';
        input.setCustomValidity('');
        input.disabled=select.disabled;
        root.querySelector('[data-location-clear]').disabled=select.disabled;
      };
      select.addEventListener('change',sync);
      const commit=value=>{
        const changed=select.value!==value;
        select.value=value;
        sync();
        hide();
        if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));
      };
      const draw=term=>{
        results.replaceChildren(...options().filter(o=>normalize(o.text).includes(normalize(term))).map(o=>{
          const button=document.createElement('button');
          button.type='button';button.textContent=o.text;
          button.onmousedown=event=>event.preventDefault();
          button.onclick=()=>{commit(o.value);if(input.isConnected)input.focus();};
          return button;
        }));
        results.hidden=!results.children.length;
        if(!results.hidden)placeReceiptPicker(root);
      };
      input.oninput=event=>{
        event.stopPropagation();
        input.setCustomValidity(input.value.trim()&&!match()?'Select an existing registered location.':'');
        draw(input.value);
      };
      input.onchange=event=>{
        event.stopPropagation();
        const matched=match();
        if(matched||!input.value.trim())commit(matched?.value||'');
      };
      input.onkeydown=event=>{
        if(event.key==='Escape'){sync();hide();}
        if(event.key==='ArrowDown'){event.preventDefault();if(results.hidden)draw('');results.firstElementChild?.focus();}
        if(event.key==='Enter'&&(match()||!input.value.trim())){event.preventDefault();commit(match()?.value||'');}
      };
      root.addEventListener('focusout',()=>setTimeout(()=>{
        if(!root.isConnected||root.contains(document.activeElement))return;
        const matched=match();
        if(matched||!input.value.trim())commit(matched?.value||'');
        else hide();
      },0));
      input.onfocus=input.onclick=()=>{if(results.hidden)draw('');};
      root.querySelector('[data-location-clear]').onclick=()=>{commit('');if(input.isConnected)input.focus();};
      new MutationObserver(sync).observe(select,{childList:true,attributes:true,attributeFilter:['disabled']});
      sync();
    }
  }

  function stockCheck(){
    return `<div class="stock-dispatch-row">
      <div><label for="stockSharedCustomer">Customer</label>${customerPicker('stockSharedCustomer','customer_name',sharedDispatch.customerName,sharedDispatch.customerId)}</div>
      <div><label for="stockSharedInvoice">Invoice No.</label>${invoicePicker('stockSharedInvoice',sharedDispatch.invoice)}</div>
      </div><label>Search Model<input id="stockQuery" type="search" value="${esc(query)}" placeholder="Search model or brand"></label>
      <details id="stockCheckFilter" data-stock-panel ${panelOpen('stockCheckFilter')}><summary>Filter</summary>
        <div class="stock-panel-fields">
          <label>Location<input id="stockFilterLocation" type="search" value="${esc(stockFilter.location)}" placeholder="Location prefix"></label>
          <label>Supplier<input id="stockFilterSupplier" type="search" list="stockSupplierChoices" value="${esc(stockFilter.supplier)}">
            <datalist id="stockSupplierChoices">${state.suppliers.map(s=>`<option value="${esc(s.label)}"></option>`).join('')}</datalist>
          </label>
          <label>Serial Number<input id="stockFilterSerial" type="search" value="${esc(stockFilter.serial)}" ${ledger()?'':'disabled placeholder="Serial tracking unavailable"'}></label>
          <label>Product Family<select id="stockFamily"><option value="">All families</option>${orderSeries([...new Set(items().map(i=>i.family))].sort(natural.compare)).map(f=>`<option ${family===f?'selected':''}>${esc(f)}</option>`).join('')}</select></label>
          <label>Stock Status<select id="stockStatus">${[['','All statuses'],['unconfigured','Not Configured'],['zero','Zero Stock'],['positive','In Stock']].map(([value,label])=>`<option value="${value}" ${value===status?'selected':''}>${label}</option>`).join('')}</select></label>
        </div>
      </details>
      ${stockTool('location','Stock by Location')}
      <p class="stock-metrics-note">${stockV105()?'On Hand shows complete, unreserved pumps. Total includes reserved and incomplete pumps.':ledger()?'On Hand is physical stock, including reservations. Calculated Not Complete totals await component requirements.'
        :'On Hand is physical stock from active opening balances. Reserve and Not Complete totals are unavailable.'}</p>
      <div id="stockTable">${stockCheckResults()}</div>`;
  }
  function bindStockCheck(){
    bindCustomerPicker($('stockSharedCustomer').closest('[data-customer-picker]'),(id,name)=>{sharedDispatch.customerId=id;sharedDispatch.customerName=name;});
    bindInvoicePicker($('stockSharedInvoice'),value=>sharedDispatch.invoice=value);
    const update=()=>{$('stockTable').innerHTML=stockCheckResults();bindStockDetailLinks();};
    $('stockQuery').oninput=e=>{query=e.target.value;update();};
    $('stockFamily').onchange=e=>{family=e.target.value;update();};
    $('stockStatus').onchange=e=>{status=e.target.value;stockStatusPreference(status);update();};
    $('stockFilterLocation').oninput=e=>{stockFilter.location=e.target.value;update();};
    $('stockFilterSupplier').oninput=e=>{stockFilter.supplier=e.target.value;update();};
    $('stockFilterSerial').oninput=e=>{stockFilter.serial=e.target.value;update();};
    bindStockDetailLinks();
  }
  function bindStockDetailLinks(){
    $('stockTable').querySelectorAll('[data-stock-detail]').forEach(b=>b.onclick=()=>moveTo('detail',b.dataset.stockDetail,b.dataset.stockPhase));
  }
  function stockDetail(){
    const model=item();
    if(!model)return '<p>This model is unavailable.</p>';
    const phases=isBfiStock(model)?bfiPhaseModels(model).map(row=>row.stockPhase):[];
    const filterSearch=['check','location'].includes(trail.at(-1)?.tab)?stockSearch(query):()=>true;
    const configs=new Map(state.configurations.filter(c=>c.item_key===selected&&filterSearch(model,c)&&
      (!detailPhase||(detailPhase==='historical'?!phases.includes(stockProjection(c.variant)):stockProjection(c.variant)===detailPhase))).map(c=>[c.id,c]));
    const allBatches=batchesForCheck(configs).sort((a,b)=>(newestFirst?-1:1)*(
      (a.received_on||localDate(a.created_at)).localeCompare(b.received_on||localDate(b.created_at))
      ||a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id)));
    const summarize=rows=>rows.reduce((sum,b)=>{
      const reserved=Number(b.reserved||0), incomplete=Number(b.incomplete||0), complete=Number(b.quantity);
      return {total:sum.total+complete+incomplete,reserved:sum.reserved+reserved,incomplete:sum.incomplete+incomplete,
        available:sum.available+complete-(stockV105()?reserved:0)};
    },{total:0,reserved:0,incomplete:0,available:0});
    const modelStock=summarize(allBatches);
    const hasOption=(batch,option)=>Object.values(configs.get(batch.configuration_id).selections||{}).some(value=>[value].flat().includes(option));
    const batches=allBatches.filter(b=>Object.values(detailFilters).every(option=>!option||hasOption(b,option)));
    const groupFilter=kind=>{
      if(kind==='critical'&&stockV105())return '<details data-detail-section="critical" '+(detailSections.critical?'open':'')+'><summary>Critical Group</summary>'+componentAvailability(model,allBatches,configs)+'</details>';
      const button=(id,label)=>`<button type="button" class="btn secondary" data-detail-kind="${kind}" data-detail-option="${esc(id)}" aria-pressed="${detailFilters[kind]===id}">${label}</button>`;
      const openingIds=new Set(allBatches.map(batch=>batch.opening_id||batch.id));
      const shortages=kind==='critical'?state.critical_quantities.filter(entry=>openingIds.has(entry.opening_id)):[];
      const sections=groups(kind).flatMap(group=>options(group).map(option=>{
        let total=summarize(allBatches.filter(batch=>hasOption(batch,option.id))).total;
        if(kind==='normal'){
          const activeIds=new Set(allBatches.filter(batch=>hasOption(batch,option.id)).map(b=>b.id));
          for(const m of partRows()){
            const part=(state.parts||[]).find(p=>p.id===m.part_id&&p.normal_quantity_group===group.id);
            const unit=unitById(m.unit_id);
            if(part&&!m.restored_event&&!unit?.closed_at&&activeIds.has(unit?.position_id)&&[m.specifications?.[group.id]].flat().includes(option.id))
              total-=Number(m.quantity)/Number(part.units_per_pump||1);
          }
          total=Math.max(0,total);
        }
        const missing=shortages.filter(entry=>entry.option_id===option.id).reduce((sum,entry)=>sum+Number(entry.missing_quantity),0);
        return button(option.id,`${esc(option.label)} <strong>${formatQty(total)}</strong>`)+
          (missing>0?`<small>Recorded opening shortage: ${formatQty(missing)}</small>`:'');
      })).join('');
      return `<details data-detail-section="${kind}" ${detailSections[kind]?'open':''}><summary>${kind==='critical'?'Critical':'Normal'} Group</summary><div class="stock-normal-row">${button('','All')}${sections}</div></details>`;
    };
    const buckets=new Map();
    const price=n=>n==null?'—':Number(n).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
    const supportsCannibalise=stockV105()&&ledgerCap('move_stock')
      &&(state.parts||[]).some(p=>p.series_key===model.family&&!p.retired);
    const batchRows=new Map(batches.map(b=>{
      const config=configs.get(b.configuration_id);
      const group=config.variant&&!hasSkuPricelistLink(model.family)?'variant:'+config.variant:'configuration:'+config.id;
      if(!buckets.has(group))buckets.set(group,[]);
      buckets.get(group).push(b);
      const qty=summarize([b]);
      const values=[displayDate(b.received_on||b.created_at),configurationPrefix(config),locationLabel(b.location_id),price(b.cost),formatQty(qty.total),formatQty(qty.reserved),stockV105()?formatQty(qty.incomplete):'—',formatQty(qty.available)];
      const actions=ledger()?[
        ['receive','+','receive_stock','Stock In'],
        ['reserve','R','reserve_stock','Reserve stock'],
        ['issue','−','confirm_stock_out','Deduct stock']
      ].filter(([action, ,permission])=>ledgerCap(permission)&&(action==='receive'||qty.available>0)).map(([action,label,,title])=>
        `<button type="button" class="stock-row-action ${action}" data-row-action="${action}" data-position="${b.id}" aria-label="${title}">${label}</button>`).join('')+(supportsCannibalise&&(qty.available>=1||qty.incomplete>0)?`<button type="button" class="stock-row-action cannibalise" data-row-action="cannibalise" data-position="${b.id}" aria-label="Cannibalise Stock">C</button>`:'')+(editMode&&ledgerCap('edit_stock_batch')?`<button type="button" class="stock-row-action" data-edit-position="${b.id}" aria-label="Edit batch">✎</button>`:'')+(editMode&&ledgerCap('delete_stock_batch')?`<button type="button" class="stock-row-action delete-batch" data-cancel-position="${b.id}" aria-label="Delete batch">×</button>`:''):'';
      const [date,...details]=values;
      const dateCell=b.remarks?.trim()
        ? `<button type="button" class="stock-batch-remark-date" data-batch-remark="${esc(b.remarks)}" aria-haspopup="dialog" aria-label="${esc(date)} — view batch remark">${esc(date)}</button>`
        : esc(date);
      return [b.id,`<tr><td>${dateCell}</td>${details.map(v=>`<td>${esc(v)}</td>`).join('')}<td><div class="stock-row-actions">${actions||'—'}</div></td></tr>`];
    }));
    const metrics=['Cost (RM)','Total','Reserve','Not Complete','On Hand'];
    const headings=labels=>labels.map(label=>`<th scope="col">${esc(label)}</th>`).join('');
    const rows=orderConfigurations([...buckets.entries()],model.family,([,members])=>configs.get(members[0].configuration_id)?.variant).map(([group,members],index)=>{
      const config=configs.get(members[0].configuration_id),variant=inventoryVariantLabel(model,config.variant)||configLabel(config);
      const qty=summarize(members),key=JSON.stringify([selected,group]),open=expandedConfigurations.has(key);
      const costs=members.filter(b=>b.available>0&&b.cost!=null).map(b=>Number(b.cost));
      return `<tbody><tr class="stock-configuration-summary">
        <th scope="row"><button type="button" class="stock-link" aria-expanded="${open}" aria-controls="bucket-${index}" data-bucket="${esc(key)}">${open?'▾':'▸'} ${esc(variant)}</button></th>
        <td></td><td></td><td>${costs.length?price(Math.max(...costs)):'—'}</td><td>${formatQty(qty.total)}</td>
        <td>${formatQty(qty.reserved)}</td><td>${stockV105()?formatQty(qty.incomplete):'—'}</td><td>${formatQty(qty.available)}</td><td></td>
      </tr></tbody>
      <tbody class="stock-configuration-batches" ${open?'':'hidden'} id="bucket-${index}">
        <tr>${headings(['Date','Label','Location',...metrics,'Actions'])}</tr>${members.map(b=>batchRows.get(b.id)).join('')}
      </tbody>`;
    });
    const configurationTable=`<div class="stock-scroll"><table class="stock-phase2-table stock-configuration-table${supportsCannibalise?' has-cannibalise':''}" aria-label="Configuration stock">
      <colgroup><col><col><col><col><col><col><col><col><col></colgroup>
      <thead><tr>${headings(['Configuration','','',...metrics,''])}</tr></thead>
      ${rows.join('')||'<tbody><tr><td colspan="9">No stock matches these filters.</td></tr></tbody>'}
      </table></div>`;
    const code=stockCodes?.[model.key];
    const detailModel=detailPhase==='historical'?model.model+(model.family==='GWS'?' (historical catalogue review)':' (historical phase review)'):
      detailPhase?phaseModelName(model,detailPhase):model.model;
    return `<div class="stock-detail-head"><button class="btn secondary" id="stockDetailBack">Back</button><h2>${esc(detailModel)}${code?` (${esc(code)})`:''}</h2></div>
      <div class="stock-detail-metrics">${[['Total',formatQty(modelStock.total)],['Reserve',ledger()?formatQty(modelStock.reserved):'—'],['Not Complete',stockV105()?formatQty(modelStock.incomplete):'—'],['On Hand',formatQty(modelStock.available)]].map(([label,value],i)=>
        `<div><b>${label}</b>${i===1||i===2?`<button class="stock-link" data-stock-metric="${i}">${value}<span class="stock-sr"> View ${label} details</span></button>`:`<strong>${value}</strong>`}</div>`).join('')}</div>
      <p id="stockMetricStatus" class="stock-metrics-note" role="status" hidden></p>
      ${groupFilter('critical')}${groupFilter('normal')}<h3>Stock by configuration</h3>
      ${editMode&&ledgerCap('edit_stock_batch')&&batchEdit?stockBatchEditor(batchEdit):''}
      <label>Sort by date<select id="stockDateOrder"><option value="oldest">Oldest First</option><option value="newest" ${newestFirst?'selected':''}>Newest First</option></select></label>
      <p class="stock-metrics-note">Opening dates identify the historical count. Purchase batches show their receiving date.</p>
      ${configurationTable}
      <dialog id="stockBatchRemark" class="stock-normal-dialog" aria-labelledby="stockBatchRemarkTitle">
        <h3 id="stockBatchRemarkTitle">Batch remark</h3><p class="stock-batch-remark-text"></p>
        <form method="dialog"><button type="submit" class="btn secondary" autofocus>Close</button></form>
      </dialog>`;
  }
  function stockBatchEditor(batch){
    const config=state.configurations.find(c=>c.id===batch.configuration_id);
    if(!config)return '';
    const active=groups(),linked=active.some(g=>g.kind==='linked');
    const lot=ledger().lots.find(l=>l.id===batch.lot_id);
    const shared=ledger().positions.some(p=>p.lot_id===batch.lot_id&&p.id!==batch.id&&Number(p.quantity)>0);
    const selections=active.map(g=>{
      const prior=[config.selections[g.id]].flat().filter(Boolean),multiple=g.kind==='normal'&&g.series_key;
      const choices=state.options.filter(option=>option.group_id===g.id&&(!option.retired||prior.includes(option.id))).sort(sort);
      return `<label>${esc(g.label)}<select data-correction-group="${g.id}" ${multiple?'multiple':''}>${multiple?'':'<option value="">Select an option</option>'}
       ${choices.map(o=>`<option value="${o.id}" ${prior.includes(o.id)?'selected':''}>${esc(o.label)}${o.retired?' (archived)':''}</option>`).join('')}</select></label>`;
    }).join('');
    const quantityEditable=stockV105()&&(batch.original_quantity!=null||batch.opening_id)&&!batch.serialised&&!batch.incomplete;
    return `<form id="stockBatchCorrection" class="stock-inline-fields">
      <h3>Edit Stock Batch</h3>
      <details><summary>Goods Details</summary><div class="stock-inline-fields">
      ${linked?'':`<label>Pricelist configuration<select name="variant">${choiceOptions(config.variant)}</select></label>`}
      ${selections}
      </div></details>
      <details open><summary>Goods Cost, Location &amp; Quantity</summary><div class="stock-inline-fields">
      <label>Supplier<select name="supplier_id" ${batch.opening_id||shared?'disabled':''}><option value="">Not assigned</option>${refOptions('supplier',batch.supplier_id)}</select></label>
      <label>Received date<input name="received_on" type="date" value="${esc(batch.received_on||'')}" ${batch.opening_id||shared?'disabled':''}></label>
      <label>Location<select name="location"><option value="">Not Assigned</option>${refOptions('location',batch.location_id)}</select></label>
      <label>Original Quantity<input readonly value="${esc(batch.original_quantity??(stockV105()?'—':batch.quantity))}"></label>
      ${quantityEditable?`<label>Corrected Quantity<input name="corrected" type="number" min="0" step="any" required value="${esc(batch.effective_quantity??batch.quantity)}"></label>
      <label>Quantity Adjustment<input name="adjustment" readonly value="0"></label>`:'<p>Receiving quantity is read-only for this batch.</p>'}
      ${state.can_cost?`<label>Landed unit cost (RM)<input name="cost" type="number" min="0" step="any" value="${batch.cost??''}" ${shared?'disabled':''}></label>`:''}
      ${state.can_cost?'<label>Total Stock Value (RM)<input name="stock_value" readonly></label>':''}
      <label>Remark<input name="remark" value="${esc(lot.remarks)}" ${shared?'disabled':''}></label>
      ${shared?'<p>Cost and remark are shared by the active positions in this receiving lot.</p>':''}
      <label>Correction reason<input name="reason" required></label>
      </div></details>
      <div class="stock-inline-footer"><button class="btn">Save Correction</button><button type="button" class="btn secondary" id="stockBatchCancel">Cancel</button></div>
    </form>`;
  }
  function bindStockBatchEditor(){
    const form=$('stockBatchCorrection');
    if(!form)return;
    const batch=batchEdit;
    $('stockBatchCancel').onclick=()=>{batchEdit=null;render();};
    const controls=[...form.querySelectorAll('[data-correction-group]')];
    const readSelections=()=>Object.fromEntries(controls.flatMap(control=>{
      const value=control.multiple?[...control.selectedOptions].map(o=>o.value).sort():control.value;
      return value.length?[[control.dataset.correctionGroup,value]]:[];
    }));
    const initialSelections=JSON.stringify(readSelections());
    const initialVariant=form.elements.variant?.value;
    const initialCost=form.elements.cost?.value,initialRemark=form.elements.remark.value;
    const updateValue=()=>{
      const previous=Number(batch.effective_quantity??batch.quantity);
      const delta=form.elements.corrected?.value!==undefined?Number(form.elements.corrected.value)-previous:0;
      if(form.elements.adjustment)form.elements.adjustment.value=Number(delta.toFixed(12));
      if(form.elements.stock_value)form.elements.stock_value.value=form.elements.cost.value===''?'—':
        ((Number(batch.quantity)+Number(batch.incomplete||0)+delta)*Number(form.elements.cost.value)).toFixed(2);
    };
    form.oninput=updateValue;updateValue();
    form.onsubmit=e=>{
      e.preventDefault();
      if(!editMode||!ledgerCap('edit_stock_batch'))return;
      const fields=new FormData(form);
      const draft=readSelections();
      const payload={position:batch.id,revision:batch.edit_revision??0,expected_quantity:batch.quantity,location_id:fields.get('location'),reason:fields.get('reason')};
      if(JSON.stringify(draft)!==initialSelections||fields.has('variant')&&fields.get('variant')!==initialVariant){
        payload.selections=draft;
        if(fields.has('variant'))payload.variant=fields.get('variant');
      }
      if(fields.has('remark')&&fields.get('remark')!==initialRemark)payload.remark=fields.get('remark');
      if(fields.has('cost')&&fields.get('cost')!==initialCost)payload.unit_cost_myr=fields.get('cost')===''?null:Number(fields.get('cost'));
      if(fields.has('supplier_id')&&fields.get('supplier_id')!==batch.supplier_id)payload.supplier_id=fields.get('supplier_id');
      if(fields.has('received_on')&&fields.get('received_on')!==batch.received_on)payload.received_on=fields.get('received_on');
      if(fields.has('corrected')&&Number(fields.get('corrected'))!==Number(batch.effective_quantity??batch.quantity))payload[batch.opening_id?'opening_corrected':'corrected_quantity']=fields.get('corrected');
      submitRequest(form,'edit_batch',payload,()=>{batchEdit=null;});
    };
  }
  function bindStockDetail(){
    const root=$('stockContent');
    bindSpareControls(root);
    root.querySelectorAll('[data-detail-section]').forEach(node=>node.ontoggle=()=>{if(node.isConnected)detailSections[node.dataset.detailSection]=node.open;});
    root.querySelectorAll('[data-detail-option]').forEach(button=>button.onclick=()=>{
      detailSections[button.dataset.detailKind]=true;
      detailFilters[button.dataset.detailKind]=button.dataset.detailOption;render();
    });
    root.querySelectorAll('[data-edit-position]').forEach(button=>button.onclick=()=>{
      if(!editMode||!ledgerCap('edit_stock_batch'))return;
      const batch=currentBatches().find(b=>b.id===button.dataset.editPosition);
      if(!batch)return;
      if(Number(batch.reserved)>0)return message('Release active reservations before correcting this batch.',true);
      batchEdit=batch;render();$('stockBatchCorrection')?.scrollIntoView({block:'nearest'});
    });
    bindStockBatchEditor();
    root.querySelectorAll('[data-bucket]').forEach(b=>b.onclick=()=>{
      const row=$(b.getAttribute('aria-controls')),key=b.dataset.bucket;
      row.hidden=!row.hidden;
      if(row.hidden)expandedConfigurations.delete(key);else expandedConfigurations.add(key);
      b.setAttribute('aria-expanded',String(!row.hidden));
      b.textContent=(row.hidden?'▸':'▾')+b.textContent.slice(1);
    });
    $('stockContent').querySelectorAll('[data-cancel-position]').forEach(b=>b.onclick=async()=>{
      if(busy||!editMode||!ledgerCap('delete_stock_batch'))return;
      const configs=configById(),batch=currentBatches().find(x=>x.id===b.dataset.cancelPosition);
      if(!batch)return;
      const config=configs.get(batch.configuration_id),quantity=Number(batch.quantity||0);
      if(!config||quantity<=0){message('This batch has no remaining complete stock.',true);return}
      const allocations=(ledger()?.allocations||[]).filter(a=>a.position_id===batch.id&&Number(a.remaining)>0);
      if(Number(batch.reserved)>0){
        const details=allocations.map(a=>`${a.reservation_id} (quantity ${a.remaining})`).join(', ');
        message(`Active reservations: ${details||formatQty(Number(batch.reserved))+' units'}. Release or fulfil the reservation before cancellation.`,true);return;
      }
      if(Number(batch.incomplete)>0){
        const ids=(state.incomplete_units||[]).filter(u=>u.position_id===batch.id&&!u.closed_at).map(u=>u.id).join(', ');
        message(`Incomplete units: ${ids||'selected position'} (quantity ${batch.incomplete}). Restore or reconcile missing parts first.`,true);return;
      }
      const balances=currentBatches().filter(x=>configs.get(x.configuration_id)?.item_key===config.item_key).reduce((s,x)=>{
        const complete=Number(x.quantity||0),reserved=Number(x.reserved||0),incomplete=Number(x.incomplete||0);
        return {total:s.total+complete+incomplete,reserve:s.reserve+reserved,incomplete:s.incomplete+incomplete,onHand:s.onHand+complete-reserved};
      },{total:0,reserve:0,incomplete:0,onHand:0});
      const context=authContext,payload={position:batch.id,revision:Number(batch.edit_revision),expected_quantity:quantity,
        expected_model_total:balances.total,expected_model_reserved:balances.reserve,expected_model_incomplete:balances.incomplete,request_id:uid()};
      // The server reuses the cancellation validation without recording any
      // movement or request. Recheck the same snapshot again at commit.
      busy=true;b.disabled=true;message('Checking selected stock position…');
      try{
        const preview=await rpc('cancel_batch_preview',payload);
        if(preview?.eligible!==true)throw new Error('Cancellation eligibility could not be verified. Refresh KeyStock and retry.');
      }catch(error){if(context===authContext)message(error.message||String(error),true);return}
      finally{busy=false;b.disabled=false}
      if(context!==authContext||!editMode||!ledgerCap('delete_stock_batch')||tab!=='detail'||selected!==config.item_key)return;
      const reason=prompt('Reason for cancelling this stock batch')?.trim();
      if(!reason){message('Cancellation not submitted.');return}
      const lines=[
        'Controlled batch cancellation',item()?.model||config.item_key,compactConfiguration(config),
        'Label: '+(configurationPrefix(config)||'—'),'Date: '+displayDate(batch.received_on||batch.created_at),
        'Location: '+locationLabel(batch.location_id),'Unit cost: '+(state.can_cost?(batch.cost==null?'—':'RM '+Number(batch.cost).toFixed(2)):'Restricted'),
        'Quantity removed: '+formatQty(quantity),'',
        'Total: '+balances.total+' → '+(balances.total-quantity),'Reserve: '+balances.reserve+' → '+balances.reserve,
        'Not Complete: '+balances.incomplete+' → '+balances.incomplete,'On Hand: '+balances.onHand+' → '+(balances.onHand-quantity),
        'Reason: '+reason,'','Cancel only this position’s remaining stock? All receipt, subdivision and movement history will be preserved.'
      ];
      if(confirm(lines.join('\n')))save('cancel_batch',{...payload,reason});
      else message('Cancellation not submitted.');
    });
    $('stockDetailBack').onclick=back;
    $('stockDateOrder').onchange=e=>{newestFirst=e.target.value==='newest';render();};
    const remarkDialog=$('stockBatchRemark');
    $('stockContent').querySelectorAll('[data-batch-remark]').forEach(button=>button.onclick=()=>{
      remarkDialog.querySelector('.stock-batch-remark-text').textContent=button.dataset.batchRemark;
      remarkDialog.showModal();
    });
    $('stockContent').querySelectorAll('[data-row-action]').forEach(button=>button.onclick=()=>{
      actionContext={action:button.dataset.rowAction,position:button.dataset.position,model:selected,fromCheck:checkWorkflow};
      moveTo(button.dataset.rowAction==='reserve'?'reservations':'movement');
    });
    $('stockContent').querySelectorAll('[data-stock-metric]').forEach(b=>b.onclick=()=>{
      if(b.dataset.stockMetric==='2'){
        missingFilter={model:item().model,series:item().family,component:''};
        moveTo('missing');
      }else if(ledger()){
        actionContext={model:selected,fromCheck:checkWorkflow};
        moveTo('reservations');
      }else{
        const notice=$('stockMetricStatus');
        notice.textContent='Reservation details require the reservation ledger.';
        notice.hidden=false;
      }
    });
  }
  function missingRows(){
    const configs=configById(), models=new Map(items().map(i=>[i.key,i]));
    const balances=new Map(state.opening_balances.filter(b=>!b.voided_at).map(b=>[b.id,b]));
    const options=new Map(state.options.map(o=>[o.id,o.label]));
    const shortages=new Map();
    for(const q of state.critical_quantities){
      const config=configs.get(balances.get(q.opening_id)?.configuration_id);
      const model=models.get(config?.item_key);
      const component=options.get(q.option_id)||'Historical component';
      if(!model||Number(q.missing_quantity)<=0||!textMatch(model.model,missingFilter.model)
        ||!textMatch(model.family,missingFilter.series)||!textMatch(component,missingFilter.component))continue;
      const key=config.id+':'+q.option_id;
      const row=shortages.get(key)||{model,config,component,quantity:0};
      row.quantity+=Number(q.missing_quantity);
      shortages.set(key,row);
    }
    return [...shortages.values()].sort((a,b)=>modelCompare(a.model,b.model)).map(row=>
      textRow([row.model.model,compactConfiguration(row.config),row.component,'Unknown','Unknown','Unknown',formatQty(row.quantity)]));
  }
  const partPurpose={customer:'Customer spare part',repair:'Repair another pump',spare:'Keep as spare stock'};
  const partSpecs=(part,config)=>Object.fromEntries((part.group_ids||[]).map(id=>[id,config?.selections?.[id]??null]));
  const specNames=specs=>Object.entries(specs||{}).map(([id,value])=>{
    const group=state.groups.find(g=>g.id===id);
    const labels=[value].flat().filter(Boolean).map(v=>state.options.find(o=>o.id===v)?.label||v);
    return `${group?.label||'Recorded specification'}: ${labels.join(', ')||'Unspecified'}`;
  }).join(' · ');
  const savedSpecNames=part=>Object.values(part.specification_labels||{}).map(x=>`${x.group}: ${x.options.join(', ')||'Unspecified'}`).join(' · ');
  const partRows=()=>state.missing_components||[];
  const effectiveSpecs=m=>m.effective_specifications||m.specifications||{};
  const outstanding=m=>m.restored_event?0:Number(m.outstanding_quantity??m.quantity);
  const stockV50118=()=>state?.stock_workflows_version==='v50118';
  function partSpecDisplay(part,specs){const linked=(part?.suboptions||[]).filter(sub=>[specs?.[sub.group_id]].flat().includes(sub.option_id));const remaining=Object.fromEntries(Object.entries(specs||{}).filter(([id,value])=>!linked.some(s=>s.group_id===id)&&(!linked.length||value!==null)));return [...linked.map(s=>s.label),specNames(remaining)].filter(Boolean).join(' · ')||'All applicable pumps';}
  const unitById=id=>(state.incomplete_units||[]).find(u=>u.id===id);
  const unitLabel=u=>u?.serial||batchNo(u?.lot_id)||'—';
  const sameSpecs=(a,b)=>JSON.stringify(Object.entries(a||{}).sort())===JSON.stringify(Object.entries(b||{}).sort());
  const spareV50117=()=>state?.spare_stock_version==='v50117';
  const spareBatches=()=>state.spare_batches||[];
  const batchNo=lotId=>ledger()?.lots.find(l=>l.id===lotId)?.batch_no||'—';
  const spareScope=b=>{
    if(tab==='detail'&&trail.at(-1)?.tab==='location')return (b.location_id||'')===location;
    return (!stockFilter.location.trim()||locationLabel(b.location_id).toLowerCase().startsWith(stockFilter.location.trim().toLowerCase()))
      &&(!stockFilter.supplier.trim()||textMatch(b.supplier,stockFilter.supplier))&&!stockFilter.serial.trim();
  };
  function spareSources(modelKey,partId,specs,scoped=false){
    const purchased=spareBatches().filter(b=>b.item_key===modelKey&&b.part_id===partId&&b.quantity>0
      &&(!specs||sameSpecs(b.specifications,specs))).map(b=>({...b,sourceType:'purchased',sourceKey:'batch:'+b.id}));
    const cfgs=configById();
    const retained=partRows().filter(m=>m.part_id===partId&&m.spare_available>0&&(!specs||sameSpecs(effectiveSpecs(m),specs)))
      .flatMap(m=>{
        const u=unitById(m.unit_id),lot=ledger()?.lots.find(l=>l.id===u?.lot_id),event=ledger()?.events.find(e=>e.id===m.removed_event);
        if(!u||cfgs.get(u.configuration_id)?.item_key!==modelKey)return [];
        return [{id:m.id,sourceType:'retained',sourceKey:'retained:'+m.id,batch_no:batchNo(u.lot_id),quantity:m.spare_available,
          specifications:effectiveSpecs(m),location_id:u.location_id,supplier:lot?.supplier,received_on:event?.effective_on||lot?.received_on,
          created_at:event?.recorded_at||lot?.fifo_at,unit:unitLabel(u)}];
      });
    return [...purchased,...retained].filter(b=>!scoped||spareScope(b)).sort((a,b)=>String(a.received_on).localeCompare(String(b.received_on))
      ||String(a.created_at).localeCompare(String(b.created_at))||a.id.localeCompare(b.id));
  }
  const spareSourcePayload=source=>source.sourceType==='retained'?{retained_id:source.id}:{batch_id:source.id};
  function compatibleShortages(key,partId,specs,quantity){
    const cfgs=configById();
    return partRows().filter(m=>outstanding(m)>0&&m.part_id===partId&&sameSpecs(effectiveSpecs(m),specs)&&outstanding(m)<=quantity
      &&!unitById(m.unit_id)?.closed_at&&cfgs.get(unitById(m.unit_id)?.configuration_id)?.item_key===key);
  }
  const expandedSpareParts=new Set();
  function spareActions(part,specs,spare,addOnly=false){
    if(!spareV50117())return '';
    const attrs=`data-part="${esc(part.id)}" data-specs="${esc(JSON.stringify(specs||{}))}"`;
    return `<span class="stock-spare-controls">
      ${ledgerCap('receive_stock')?`<button type="button" class="stock-spare-plus" title="Add spare stock" aria-label="Add spare stock" data-stock-spare="receive" ${attrs}>+</button>`:''}
      ${!addOnly&&(ledgerCap('confirm_stock_out')||ledgerCap('adjust_stock'))?`<button type="button" class="stock-spare-minus" title="Remove spare stock" aria-label="Remove spare stock" data-stock-spare="remove" ${attrs} ${spare>0?'':'disabled'}>−</button>`:''}
      ${!addOnly&&ledgerCap('move_stock')?`<button type="button" class="btn secondary stock-spare-repair" data-stock-spare="repair" ${attrs} ${spare>0?'':'disabled'}>Repair</button>`:''}</span>`;
  }
  function bindSpareControls(root){
    if(!spareV50117())return;
    root.querySelectorAll('[data-component-availability]').forEach(details=>details.ontoggle=()=>{
      if(!details.isConnected)return;
      if(details.open)expandedSpareParts.add(details.dataset.componentAvailability);else expandedSpareParts.delete(details.dataset.componentAvailability);
    });
    root.querySelectorAll('[data-stock-cannibalise]').forEach(button=>button.onclick=()=>{
      actionContext={action:'cannibalise',position:button.dataset.stockCannibalise,model:selected,fromCheck:checkWorkflow,
        preset:{unit_id:button.dataset.unit,part_ids:[button.dataset.part]}};
      moveTo('movement');
    });
    root.querySelectorAll('[data-stock-spare]').forEach(button=>button.onclick=()=>{
      const model=item(),part=(state.parts||[]).find(p=>p.id===button.dataset.part),action=button.dataset.stockSpare;
      if(!model||!part)return;
      const preset=JSON.parse(button.dataset.specs||'{}'),panel=button.closest('[data-component-availability]').querySelector('[data-spare-panel]');
      const sources=spareSources(model.key,part.id,preset,true);
      const contextConfigs=configById(),contextBatches=batchesForCheck(contextConfigs).filter(b=>contextConfigs.get(b.configuration_id)?.item_key===model.key&&Number(b.total??b.quantity)>0&&(!Object.keys(preset).length||sameSpecs(partSpecs(part,contextConfigs.get(b.configuration_id)),preset)));
      const uniqueActive=(field,records)=>{const ids=[...new Set(contextBatches.map(b=>b[field]))];return ids.length===1&&records.some(r=>r.id===ids[0]&&!r.retired)?ids[0]:'';};
      const supplierPreset=uniqueActive('supplier_id',state.suppliers),locationPreset=uniqueActive('location_id',state.locations);
      const opts=(choices,selected='')=>choices.map(o=>`<option value="${esc(o.id)}" ${o.id===selected?'selected':''}>${esc(o.label)}</option>`).join('');
      const groupsForPart=(part.group_ids||[]).map(id=>state.groups.find(g=>g.id===id)).filter(Boolean);
      const specFields=groupsForPart.filter(g=>!(g.kind==='critical'&&preset[g.id]==null&&options(g).some(o=>o.id===part.legacy_critical_option||o.label===part.label)&&groupsForPart.some(x=>x.kind!=='critical'&&preset[x.id]!=null))).map(g=>{
        const multi=g.series_key&&g.kind==='normal',values=[preset[g.id]].flat().filter(Boolean);
        return `<label>${esc(g.label)}<select data-spare-spec="${g.id}" data-entry-color="${values.length?'auto':'required'}" ${multi?'multiple size="3"':''}>
          ${multi?'':`<option value="" ${values.length?'':'selected'}>Unspecified</option>`}
          ${options(g).filter(o=>!o.retired).map(o=>`<option value="${o.id}" ${values.includes(o.id)?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
      }).join('');
      const titles={receive:'Add Spare Stock',remove:'Remove Spare Stock',repair:'Repair Incomplete Pump'};
      panel.innerHTML=`<form class="stock-inline-fields stock-spare-form"><h3>${titles[action]} · ${esc(model.model)} · ${esc(part.label)}</h3>
        ${action==='receive'?`<label>Series<input readonly data-entry-color="auto" value="${esc(seriesLabel(model.family))}"></label><label>Model<input readonly data-entry-color="auto" value="${esc(model.model)}"></label><label>Critical Group<input readonly data-entry-color="auto" value="${esc(part.label)}"></label>${specFields||'<p>Specification: all applicable pumps</p>'}
          <label>Supplier<select name="supplier_id" required data-entry-color="${supplierPreset?'auto':'required'}"><option value="">Choose supplier</option>${opts(state.suppliers.filter(s=>!s.retired),supplierPreset)}</select></label>
          <label>Location<select name="location_id" required data-entry-color="${locationPreset?'auto':'required'}"><option value="">Choose location</option>${opts(state.locations.filter(l=>!l.retired),locationPreset)}</select></label>
          ${dateField().replace('name="date"','name="date" data-entry-color="auto"')}
          <label>Reason<input name="reason" required data-entry-color="auto" value="Spare Stock Purchase"></label>
          <label>Quantity<input name="quantity" type="number" min="1" step="1" required data-entry-color="required"></label>
          ${state.can_cost?`<label>Unit Cost (RM)<input name="unit_cost_myr" type="number" min="0" step="any" required data-entry-color="required"></label>`:''}`:
        `<label>Batch Selection Method<select name="batch_method"><option value="fifo">FIFO (oldest in location)</option><option value="manual">Selected Batch</option></select></label>
          <label>Selected Batch<select name="spare_batch" required><option value="">Choose batch</option>
          ${sources.map(s=>`<option value="${esc(s.sourceKey)}">${esc(s.batch_no)}${s.sourceType==='retained'?' · retained · '+esc(s.unit):''}</option>`).join('')}</select></label>
          <label>Batch Date<input name="spare_date" readonly></label><label>Location<input name="spare_location" readonly></label>
          <label>Available Quantity<input name="spare_available" readonly></label><label>Specification / Material<textarea name="spare_specs" readonly rows="2"></textarea></label>
          ${state.can_cost?'<label>Unit Cost (RM)<input name="spare_cost" readonly></label>':''}
          ${action==='remove'?`<label>Movement Type<select name="movement_type">${ledgerCap('confirm_stock_out')?'<option value="sale">Spare part sale</option>':''}${ledgerCap('adjust_stock')?'<option value="adjust">Stock adjustment</option>':''}</select></label>`:
          '<label>Incomplete Pump / Missing Component<select name="missing_id" required></select></label>'}
          <label>Quantity<input name="quantity" type="number" min="1" step="1" required ${action==='repair'?'readonly':''}></label>`}
        ${action==='receive'?'':`${dateField()}<label>Reason<input name="reason" required></label>`}
        <label>Remark<input name="remark" data-entry-color="optional"></label>
        <div class="stock-inline-footer"><button class="btn">${titles[action]}</button><button type="button" class="btn secondary" data-spare-close>Cancel</button></div></form>`;
      const form=panel.querySelector('form'),fields=form.elements;
      const source=()=>sources.find(s=>s.sourceKey===fields.spare_batch?.value);
      const update=()=>{
        const s=source();if(!s)return;
        fields.spare_date.value=displayDate(s.received_on);fields.spare_location.value=locationLabel(s.location_id);fields.spare_available.value=s.quantity;
        fields.spare_specs.value=specNames(s.specifications)||'All applicable pumps';if(fields.spare_cost)fields.spare_cost.value=s.unit_cost_myr??'—';
        fields.quantity.max=s.quantity;
        if(fields.missing_id){
          fields.missing_id.innerHTML='<option value="">Select incomplete pump</option>'+compatibleShortages(model.key,part.id,s.specifications,s.quantity).map(m=>{
            const u=unitById(m.unit_id);return `<option value="${m.id}">${esc(batchNo(u.lot_id))} · ${esc(unitLabel(u))} · ${esc(locationLabel(u.location_id))} · ${esc(m.part_label)} (${m.quantity})</option>`;
          }).join('');
          fields.quantity.value='';
        }
      };
      const updateBatchChoices=()=>{
        const previous=fields.spare_batch.value,seen=new Set();
        const eligible=sources.filter(s=>{if(fields.batch_method.value==='manual')return true;const key=s.location_id||'';if(seen.has(key))return false;seen.add(key);return true});
        fields.spare_batch.innerHTML='<option value="">Choose batch</option>'+eligible.map(s=>`<option value="${esc(s.sourceKey)}">${esc(s.batch_no)}${s.sourceType==='retained'?' · retained · '+esc(s.unit):''}</option>`).join('');
        fields.spare_batch.value=eligible.some(s=>s.sourceKey===previous)?previous:eligible.length===1?eligible[0].sourceKey:'';
        if(!fields.spare_batch.value){
          for(const name of ['spare_date','spare_location','spare_available','spare_specs','spare_cost','quantity'])if(fields[name])fields[name].value='';
          if(fields.missing_id)fields.missing_id.innerHTML='<option value="">Select incomplete pump</option>';
        }else update();
      };
      if(fields.spare_batch){fields.spare_batch.onchange=update;fields.batch_method.onchange=updateBatchChoices;updateBatchChoices()}
      if(fields.missing_id)fields.missing_id.onchange=()=>{fields.quantity.value=outstanding(partRows().find(m=>m.id===fields.missing_id.value)||{})||''};
      panel.querySelector('[data-spare-close]').onclick=()=>panel.replaceChildren();
      form.onsubmit=e=>{
        e.preventDefault();const f=formData(form),payload={quantity:f.quantity,date:f.date,reason:f.reason,remark:f.remark||''};
        if(action==='receive'){
          const specs={...Object.fromEntries(groupsForPart.map(g=>[g.id,preset[g.id]??null])),...Object.fromEntries([...form.querySelectorAll('[data-spare-spec]')].map(s=>[s.dataset.spareSpec,
            s.multiple?([...s.selectedOptions].length?[...s.selectedOptions].map(o=>o.value).sort():Array.isArray(preset[s.dataset.spareSpec])?[]:null):s.value||null]))};
          if(state.can_cost&&(f.unit_cost_myr===undefined||!Number.isFinite(Number(f.unit_cost_myr))||Number(f.unit_cost_myr)<0||Number(f.unit_cost_myr)>=1e12))return message('Enter a valid spare unit cost.',true);
          Object.assign(payload,{item_key:model.key,part_id:part.id,specifications:specs,supplier_id:f.supplier_id,location_id:f.location_id});
          if(f.unit_cost_myr!==undefined)payload.unit_cost_myr=f.unit_cost_myr;
        }else{
          const s=source();if(!s)return;
          Object.assign(payload,spareSourcePayload(s),{batch_method:f.batch_method});
          if(action==='remove')payload.movement_type=f.movement_type;else payload.missing_id=f.missing_id;
        }
        detailSections.critical=true;expandedSpareParts.add(part.id);
        if(action==='repair'&&stockV50118())return submitRequest(form,'restore_group',{...payload,missing_ids:[payload.missing_id]});
        submitRequest(form,'spare_'+action,payload);
      };
      panel.scrollIntoView?.({block:'nearest'});
    });
  }
  function componentAvailability(model,batches,configs){
    const parts=(state.parts||[]).filter(p=>p.series_key===model.family&&!p.retired);
    const legacy=groups('critical').flatMap(group=>options(group).filter(option=>!parts.some(p=>p.legacy_critical_option===option.id||String(p.label).toLowerCase()===String(option.label).toLowerCase())).map(option=>{
      const applicable=batches.filter(b=>{const assigned=configs.get(b.configuration_id)?.selections?.[group.id];return !assigned||[assigned].flat().includes(option.id)});
      const total=applicable.reduce((n,b)=>n+(b.total??Number(b.quantity)),0);
      const shortages=applicable.reduce((n,b)=>n+state.critical_quantities.filter(q=>q.opening_id===b.opening_id&&q.option_id===option.id).reduce((a,q)=>a+Number(q.missing_quantity),0),0);
      return `<details><summary>${esc(option.label)}: ${formatQty(Math.max(0,total-shortages))}</summary><p>Legacy critical definition · opening shortage ${formatQty(shortages)}. Configure a physical component and Quantity Link to record additional removals.</p></details>`;
    })).join('');
    const summaries=new Map(),batchIds=new Set(batches.map(b=>b.id));
    const openUnits=new Map((state.incomplete_units||[]).filter(u=>batchIds.has(u.position_id)&&!u.closed_at).map(u=>[u.id,u]));
    const add=(part,specs,present,spare)=>{
      const key=part.id+':'+JSON.stringify(Object.entries(specs).sort());
      const row=summaries.get(key)||{part,specs,present:0,spare:0};
      row.present+=present;row.spare+=spare;summaries.set(key,row);
    };
    for(const part of parts)for(const batch of batches){
      const legacyShortage=part.legacy_critical_option?state.critical_quantities.filter(q=>q.opening_id===batch.opening_id&&q.option_id===part.legacy_critical_option).reduce((sum,q)=>sum+Number(q.missing_quantity),0):0;
      add(part,partSpecs(part,configs.get(batch.configuration_id)),Math.max(0,(batch.total??Number(batch.quantity))*part.units_per_pump-legacyShortage),0);
    }
    const allConfigs=configById();
    for(const missing of partRows()){
      const part=parts.find(p=>p.id===missing.part_id);
      if(!part)continue;
      const unit=unitById(missing.unit_id);
      if(outstanding(missing)>0&&openUnits.has(missing.unit_id))add(part,effectiveSpecs(missing),-outstanding(missing),0);
      if(missing.spare_available>0&&allConfigs.get(unit?.configuration_id)?.item_key===model.key&&(!spareV50117()||spareScope({...unit,supplier:ledger()?.lots.find(l=>l.id===unit?.lot_id)?.supplier})))
        add(part,effectiveSpecs(missing),0,Number(missing.spare_available));
    }
    for(const b of spareBatches()){
      const part=parts.find(p=>p.id===b.part_id);
      if(part&&b.item_key===model.key&&b.quantity>0&&spareScope(b))add(part,b.specifications,0,Number(b.quantity));
    }
    return `<div class="stock-component-availability">${parts.map(part=>{
      const rows=[...summaries.values()].filter(row=>row.part.id===part.id);
      const present=rows.reduce((n,row)=>n+row.present,0),spare=rows.reduce((n,row)=>n+row.spare,0);
      if(spareV50117()){
        const exact=rows.map(row=>{
          const sublabels=(part.suboptions||[]).filter(sub=>[row.specs[sub.group_id]].flat().includes(sub.option_id)).map(sub=>sub.label);
          const specification=specNames(sublabels.length?Object.fromEntries(Object.entries(row.specs).filter(([,v])=>v!==null)):row.specs)||'All applicable pumps';
          const candidates=batches.filter(batch=>sameSpecs(partSpecs(part,configs.get(batch.configuration_id)),row.specs));
          const donor=[...openUnits.values()].find(unit=>candidates.some(batch=>batch.id===unit.position_id)&&!partRows().some(m=>m.unit_id===unit.id&&m.part_id===part.id&&outstanding(m)>0));
          const position=donor?.position_id||candidates.find(batch=>batch.available>=1)?.id;
          const removeFromPump=position&&row.present>0&&ledgerCap('move_stock')?`<button type="button" class="btn secondary" data-stock-cannibalise="${esc(position)}" data-unit="${esc(donor?.id||'new')}" data-part="${esc(part.id)}">Cannibalise</button>`:'';
          return `<tr><td>${esc(part.label)}</td><td>${sublabels.length?`<strong>${esc(sublabels.join(' · '))}</strong><br>`:''}${esc(specification)}</td>
          <td>${formatQty(Math.max(0,row.present))}</td><td>${formatQty(row.spare)}</td><td>${formatQty(Math.max(0,row.present)+row.spare)}</td>
          <td>${spareActions(part,row.specs,row.spare)}${removeFromPump}</td></tr>`;
        });
        const empty=(part.suboptions||[]).filter(sub=>!rows.some(r=>[r.specs[sub.group_id]].flat().includes(sub.option_id))).map(sub=>{
          const group=state.groups.find(g=>g.id===sub.group_id),value=group?.series_key&&group.kind==='normal'?[sub.option_id]:sub.option_id;
          return `<tr><td>${esc(part.label)}</td><td>${esc(sub.label)}</td><td>0</td><td>0</td><td>0</td><td>${spareActions(part,{[sub.group_id]:value},0,true)}</td></tr>`;
        });
        return `<details data-component-availability="${esc(part.id)}" ${expandedSpareParts.has(part.id)?'open':''}><summary>${esc(part.label)}: ${formatQty(Math.max(0,present))}
          <small>· Separate spares: ${formatQty(spare)} · Total physical: ${formatQty(Math.max(0,present)+spare)}</small></summary>
          ${stockTable(['Component','Specifications','Present in pumps','Separate spare stock','Total physical','Actions'],[...exact,...empty],'No components recorded.')}
          <div class="stock-spare-custom">${ledgerCap('receive_stock')?`<button class="btn secondary" type="button" data-stock-spare="receive" data-part="${part.id}" data-specs="{}">+ Add another specification</button>`:''}</div>
          <div data-spare-panel></div></details>`;
      }
      const suboptions=part.suboptions||[];let breakdown=rows.map(row=>
        textRow([row.part.label,specNames(row.specs)||'All applicable pumps',formatQty(Math.max(0,row.present)),formatQty(row.spare)]));
      if(suboptions.length){
        const buckets=suboptions.map(sub=>({sub,present:0,spare:0})),unknown={present:0,spare:0};
        for(const row of rows){
          const matched=buckets.filter(b=>[row.specs[b.sub.group_id]].flat().includes(b.sub.option_id));
          const target=matched.length===1?matched[0]:unknown;
          target.present+=row.present;target.spare+=row.spare;
        }
        breakdown=buckets.map(b=>textRow([part.label,b.sub.label,formatQty(Math.max(0,b.present)),formatQty(Math.max(0,b.spare))]));
        if(unknown.present||unknown.spare)breakdown.push(textRow([part.label,'Unassigned / ambiguous quantity link',formatQty(Math.max(0,unknown.present)),formatQty(Math.max(0,unknown.spare))]));
      }
      return `<details data-component-availability="${esc(part.id)}"><summary>${esc(part.label)}: ${formatQty(Math.max(0,present))} <small>· Separate spares: ${formatQty(spare)}</small></summary>
      ${stockTable(['Component','Specifications','Present in pumps','Separate spare stock'],breakdown,'No components recorded.')}</details>`;
    }).join('')}${legacy}</div>`;
  }
  function groupedMissing(){
    const groups=new Map(),configs=configById(),models=new Map(items().map(i=>[i.key,i])),events=new Map(ledger().events.map(e=>[e.id,e]));
    for(const part of partRows()){
      const unit=unitById(part.unit_id),cfg=configs.get(unit?.configuration_id),model=models.get(cfg?.item_key),event=events.get(part.removed_event);
      if(!model||!event||!textMatch(model.model,missingFilter.model)||!textMatch(model.family,missingFilter.series)||!textMatch(part.part_label,missingFilter.component))continue;
      const specs=effectiveSpecs(part),key=JSON.stringify([cfg.id,part.part_id,Object.entries(specs).sort(),!!part.restored_event]);
      const group=groups.get(key)||{id:part.id,model,cfg,specs,part,records:[],qty:0};
      group.records.push({part,unit,event,restoration:events.get(part.restored_event)});group.qty+=part.restored_event?Number(part.quantity):outstanding(part);groups.set(key,group);
    }
    return [...groups.values()].sort((a,b)=>modelCompare(a.model,b.model)||natural.compare(compactConfiguration(a.cfg),compactConfiguration(b.cfg))||natural.compare(a.part.part_label,b.part.part_label));
  }
  function cannibalisationRecords(){
    if(!stockV105())return '';
    const openRows=[],historyRows=[];for(const g of groupedMissing()){
      const definition=state.parts.find(p=>p.id===g.part.part_id),dates=[...new Set(g.records.map(r=>r.event.effective_on))].sort();
      const html=`<tr>${[g.model.model,compactConfiguration(g.cfg),g.part.part_label,partSpecDisplay(definition,g.specs),g.qty,dates.length===1?displayDate(dates[0]):displayDate(dates[0])+' – '+displayDate(dates.at(-1))].map(x=>`<td>${esc(x)}</td>`).join('')}
        <td class="stock-missing-actions"><details class="stock-movement-detail"><summary>Details (${g.records.length})</summary><div class="stock-missing-detail">${g.records.map(({part,unit,event,restoration})=>`<section><strong>Batch ${esc(batchNo(unit.lot_id))}${unit.serial?' · SN '+esc(unit.serial):''}</strong><p>${esc(locationLabel(unit.location_id))} · ${esc(partPurpose[part.purpose])} · ${esc(displayDate(event.effective_on))} · ${esc(part.quantity)} component(s)</p><p>${esc(restoration?'Restored':'Outstanding: '+outstanding(part))} · Spare stock: ${esc(part.spare_available)} · ${esc(event.reference)} · ${esc(event.reason)} · ${esc(event.remark)} · ${esc(operatorName(event))}</p><p>Original specs: ${esc(savedSpecNames(part)||specNames(part.specifications)||'Not recorded')}</p>${restoration?`<p>Restored ${esc(displayDate(restoration.effective_on))} · ${esc(restoration.reference)} · ${esc(restoration.reason)}</p>`:''}${(part.restoration_allocations||[]).map(a=>`<p>Restored ${esc(a.quantity)} · ${esc(displayDate(a.effective_on))} · ${esc(a.reference)} · ${esc(a.reason)} · ${esc(a.remark)}</p>`).join('')}</section>`).join('')}</div></details>
        ${!g.part.restored_event&&ledgerCap('move_stock')?`<button type="button" class="btn secondary" data-restore-part="${g.id}">Restore Parts</button>`:''}</td></tr>`;
      (g.part.restored_event?historyRows:openRows).push(html);
    }
    return `<h3>Cannibalisation &amp; Restoration</h3><div id="stockRestorePanel"></div>
      ${stockTable(['Model','Configuration','Component','Specifications','Qty','Date','Actions'],openRows,'No outstanding cannibalisation records match these filters.','id="stockMissingComponents"')}${historyRows.length?`<details class="stock-restored-history"><summary>Restored history (${historyRows.length} grouped records)</summary>${stockTable(['Model','Configuration','Component','Specifications','Qty','Date','Details'],historyRows,'','id="stockRestoredComponents"')}</details>`:''}`;
  }
  function bindRestoreParts(){
    $('stockMissingResults').querySelectorAll('[data-restore-part]').forEach(button=>button.onclick=()=>{
      const g=groupedMissing().find(x=>x.id===button.dataset.restorePart),part=g.part,key=g.model.key;
      const sources=spareSources(key,part.part_id,g.specs).filter(s=>s.quantity>0),definition=state.parts.find(p=>p.id===part.part_id);
      const root=$('stockRestorePanel');
      root.innerHTML=`<form class="stock-inline-fields"><h3>Restore ${esc(part.part_label)}</h3>
        <label>Model<input readonly value="${esc(g.model.model)}"></label><label>Configuration<input readonly value="${esc(compactConfiguration(g.cfg))}"></label>
        <label>Required component<input readonly value="${esc(part.part_label)}"></label>
        <label>Required specification<input readonly value="${esc(partSpecDisplay(definition,g.specs))}"></label>
        <label>Outstanding quantity<input readonly value="${g.qty}"></label>
        <label>Quantity to restore<input name="quantity" type="number" min="1" step="1" max="${g.qty}" value="${g.qty}" required></label>
        <label>Replacement source<select name="spare_source"><option value="">External replacement</option>
          ${sources.map(s=>`<option value="${esc(s.sourceKey)}">${s.sourceType==='retained'?'Retained':'Loose'} spare · ${esc(s.batch_no)} · ${esc(locationLabel(s.location_id))} · ${s.quantity} available</option>`).join('')}</select></label>
        <label data-external>Replacement reference<input name="replacement_reference" required></label>
        ${dateField()}<label>Reason<input name="reason" required></label><label>Remark<input name="remark"></label>
        <div class="stock-inline-footer"><button class="btn">Restore Parts</button><button type="button" class="btn secondary" data-restore-cancel>Cancel</button></div></form>`;
      const form=root.querySelector('form'),reference=form.elements.replacement_reference;
      form.elements.spare_source.onchange=e=>{const source=sources.find(s=>s.sourceKey===e.target.value);reference.required=!source;reference.readOnly=!!source;reference.value=source?.batch_no||'';form.elements.quantity.max=Math.min(g.qty,source?.quantity??g.qty);};
      root.querySelector('[data-restore-cancel]').onclick=()=>root.replaceChildren();
      form.onsubmit=e=>{
        e.preventDefault();
        const fields=formData(form),source=sources.find(s=>s.sourceKey===fields.spare_source);
        if(!stockV50118())return message('Apply the V5.01.18 database migration before restoring grouped parts.',true);
        delete fields.spare_source;
        submitRequest(form,'restore_group',{...fields,...(source?spareSourcePayload(source):{}),missing_ids:g.records.map(r=>r.part.id),batch_method:'manual'});
      };
      root.scrollIntoView?.({block:'nearest'});
    });
  }
  function missingResults(){
    return stockTable(['Model','Configuration','Missing Component','Qty Affected','Required','Available','Shortage'],missingRows(),'No recorded opening shortages match these filters.')+cannibalisationRecords();
  }
  function missingParts(){
    return `<h2>Missing Parts</h2><p class="stock-metrics-note">Historical opening shortages and tracked component removals are displayed in separate tables.</p>
      <details id="stockMissingFilter" data-stock-panel ${panelOpen('stockMissingFilter')}><summary>Filter</summary>
        <div class="stock-panel-fields">${Object.entries(missingFilter).map(([key,value])=>
          `<label>${{model:'Model',series:'Series',component:'Component'}[key]}<input type="search" data-missing-filter="${key}" value="${esc(value)}"></label>`).join('')}</div>
      </details>
      <div id="stockMissingResults">${missingResults()}</div>`;
  }
  function timeFrame(id,filter,days){
    const choices=[...days.map(n=>[String(n),n===1?'Today':'Last '+n+' Days']),['all','All Time'],['custom','Custom Date Range']];
    const label=choices.find(([value])=>value===filter.period)[1];
    return `<details id="${id}" ${filter.open?'open':''}><summary>Time Frame · ${label}</summary>
      <div class="stock-inline-fields"><label>Period<select data-period>${choices.map(([value,label])=>
        `<option value="${value}" ${value===filter.period?'selected':''}>${label}</option>`).join('')}</select></label>
        ${filter.period==='custom'?`<label>From<input type="date" data-date="from" value="${esc(filter.from)}"></label>
          <label>To<input type="date" data-date="to" value="${esc(filter.to)}"></label>`:''}</div></details>`;
  }
  function bindTimeFrame(id,filter,refresh){
    const element=$(id);
    element.ontoggle=()=>{if(element.isConnected)filter.open=element.open;};
    element.querySelector('[data-period]').onchange=e=>{
      filter.period=e.target.value;
      filter.open=element.open;
      if(id!=='stockHistoryTime')timeFramePreference(id,filter);
      element.outerHTML=timeFrame(id,filter,timeFrameDays[id]);
      bindTimeFrame(id,filter,refresh);
      $(id).querySelector('[data-period]').focus();
      refresh?.();
    };
    element.querySelectorAll('[data-date]').forEach(input=>input.onchange=()=>{
      filter[input.dataset.date]=input.value;
      if(id!=='stockHistoryTime')timeFramePreference(id,filter);
      refresh?.();
    });
  }
  function matchesPeriod(timestamp,filter){
    if(filter.period==='all')return true;
    const date=localDate(timestamp);
    if(filter.period==='custom')return (!filter.from||date>=filter.from)&&(!filter.to||date<=filter.to);
    const today=localDate(Date.now());
    const start=new Date(today+'T00:00:00Z');
    start.setUTCDate(start.getUTCDate()-Number(filter.period)+1);
    return date>=start.toISOString().slice(0,10)&&date<=today;
  }
  const stockAssignedName = row => window.KeySuiteCustomerStore?.assignedSaveName?.(row.customer_id) || '';
  const stockCustomerName = row => stockAssignedName(row) || row.customer || '';
  function historyRow({date,model,customer='',movement,kind='',quantity=0,status,remark,action=''}) {
    const incoming=['receive','return','spare_receive','opening'].includes(kind)||(['adjust','correction','spare_adjust'].includes(kind)&&quantity>0);
    const outgoing=['issue','write_off','supplier_return','spare_sale','opening_correction'].includes(kind)||(['adjust','correction','spare_adjust'].includes(kind)&&quantity<0);
    const color=incoming?'in':outgoing?'out':['reserve','release','release_reservation','fulfill'].includes(kind)?'reservation':'movement';
    const label=displayDate(date);
    return `<tr data-history-kind="${color}"><td>${String(remark||'').trim()
      ? `<button type="button" class="stock-batch-remark-date" data-history-remark="${esc(remark)}" aria-haspopup="dialog" aria-label="${esc(label)} — view transaction remark">${esc(label)}</button>`
      : esc(label)}</td><td>${esc(customer)}</td><td>${action}</td><td>${esc(model)}</td>
      <td class="stock-history-in">${incoming&&quantity?formatQty(Math.abs(quantity)):''}</td>
      <td class="stock-history-out">${outgoing&&quantity?formatQty(Math.abs(quantity)):''}</td>
      <td>${esc(movement)}</td><td>${status}</td></tr>`;
  }
  function stockHistoryResults(){
    const configs=configById(), models=new Map(items().map(i=>[i.key,i]));
    const entries=[];
    for(const b of historyFilter.serial.trim()?[]:state.opening_balances){
      const model=models.get(configs.get(b.configuration_id)?.item_key);
      if(!model||!textMatch(model.model,historyFilter.model))continue;
      entries.push({b,model,timestamp:b.created_at,type:'Opening balance',status:b.voided_at?'Corrected':'Active'});
      if(b.voided_at)entries.push({b,model,timestamp:b.voided_at,type:'Opening balance correction',status:'Recorded'});
    }
    const events=ledger()?.events||[];
    const rows=entries.map(({b,model,timestamp,type,status})=>({date:localDate(timestamp),at:timestamp,
      html:historyRow({date:timestamp,model:displayModel(model.family,b.snapshot?.model)||model.model,movement:type,
        kind:type==='Opening balance'?'opening':'opening_correction',quantity:Number(b.quantity),status:esc(status),remark:b.remarks})}));
    for(const e of events){
      const modelName=displayModel(models.get(e.item_key)?.family,e.model);
      if(!textMatch(modelName,historyFilter.model)
        ||(historyFilter.serial.trim()&&!e.serials.some(s=>textMatch(s,historyFilter.serial))))continue;
      const components=partRows().filter(m=>m.removed_event===e.id||m.restored_event===e.id);
      const note=e.voided_at?`Voided · Original quantity ${formatQty(Number(e.quantity))} · ${displayTimestamp(e.voided_at)} · Reversal ${e.void_reversal_id}`:
        e.reverses_void_id?'Void reversal':components.length?[...new Set(components.map(x=>x.part_label+' · '+partPurpose[x.purpose]))].join(', '):'Recorded';
      rows.push({date:e.effective_on,at:e.recorded_at,html:historyRow({date:e.effective_on,model:modelName,customer:stockCustomerName(e),
        movement:actionLabels[e.kind]||e.kind,kind:e.kind,quantity:e.voided_at||e.reverses_void_id?0:Number(e.quantity),status:esc(note),remark:e.remark,
        action:!e.voided_at&&!e.reverses_void_id&&ledgerCap(editPermission(e))?`<button type="button" class="btn secondary" data-edit-movement="${esc(e.id)}">Edit</button>`:''})});
    }
    if(!historyFilter.serial.trim())for(const e of state.spare_movements||[]){
      const model=models.get(e.item_key);if(!model||!textMatch(model.model,historyFilter.model))continue;
      const quantity=e.movement_type==='adjust'?Number(e.quantity_after)-Number(e.quantity_before):Number(e.quantity);
      rows.push({date:e.effective_on,at:e.recorded_at,html:historyRow({date:e.effective_on,model:model.model,customer:stockCustomerName(e),
        movement:spareMovementLabel(e),kind:'spare_'+e.movement_type,quantity,status:spareMovementDetail(e),remark:e.remark,
        action:ledgerCap(spareEditPermission[e.movement_type])?`<button type="button" class="btn secondary" data-edit-spare="${esc(e.id)}">Edit</button>`:''})});
    }
    if(!historyFilter.serial.trim())for(const correction of state.quantity_corrections||[]){
      const detail=correction.detail, model=models.get(configs.get(detail.configuration)?.item_key);
      if(!model||!textMatch(model.model,historyFilter.model))continue;
      const date=localDate(correction.at);
      const audit=`<details class="stock-movement-detail"><summary>${esc(detail.previous_quantity)} → ${esc(detail.corrected_quantity)}</summary>
        <p>Original quantity ${esc(detail.original_quantity)} · On Hand ${esc(detail.previous_on_hand)} → ${esc(detail.corrected_on_hand)}</p>
        ${Object.hasOwn(correction,'previous_stock_value')?`<p>Stock value (RM) ${esc(correction.previous_stock_value??'—')} → ${esc(correction.corrected_stock_value??'—')}</p>`:''}
        <p>Batch ${esc(detail.lot)} · Position ${esc(detail.position)}</p>
        <p>${esc(correction.actor)} · ${esc(displayTimestamp(correction.at))} · ${esc(detail.reason)}</p></details>`;
      rows.push({date,at:correction.at,html:historyRow({date,model:model.model,movement:'Receiving Quantity Correction',
        kind:'correction',quantity:Number(detail.adjustment),status:audit,remark:detail.remark})});
    }
    const visible=rows.filter(e=>matchesPeriod(e.date,historyFilter))
      .sort((a,b)=>b.date.localeCompare(a.date)||b.at.localeCompare(a.at)).map(e=>e.html);
    const current=currentBatches().reduce((sum,b)=>sum+(!b.voided_at
      &&configs.get(b.configuration_id)?.item_key===historyFilter.selected?(b.total??Number(b.quantity)):0),0);
    const lifetime=kind=>formatQty(events.reduce((n,e)=>n+(!e.voided_at&&!e.reverses_void_id
      &&e.kind===kind&&e.item_key===historyFilter.selected?Number(e.quantity):0),0));
    return `${historyFilter.selected?`<div class="stock-detail-metrics stock-history-metrics">
      <div><b>Total Purchased</b><strong>${ledger()?lifetime('receive'):'—'}</strong></div>
      <div><b>Total Delivered</b><strong>${ledger()?lifetime('issue'):'—'}</strong></div>
      <div><b>Current Stock</b><strong>${formatQty(current)}</strong></div></div>`:''}
      <div class="stock-history-scroll" tabindex="0" aria-label="Scroll Stock History horizontally"><div></div></div>
      ${stockTable(['Date','Customer Name','Action','Model','In','Out','Movement Type','Status'],visible,
        ledger()?'No stock events match these filters.':'No opening-balance events match these filters.','id="stockHistoryTable"')}`;
  }
  function stockHistory(){
    return `<h2>Stock History</h2>${state.can_manage||ledger()?stockTool('input','Opening Balance Records'):''}<p class="stock-metrics-note">${ledger()?'Lifetime purchases and deliveries count recorded receipts and issues. Opening balances and returns are listed separately.'
      :'Opening balances and corrections are available. Purchases, deliveries and serial history require the transaction ledger.'}</p>
      <details id="stockHistoryFilter" data-stock-panel ${panelOpen('stockHistoryFilter')}><summary>Filter</summary>
        <div class="stock-panel-fields">
          <label>Search Model<input id="stockHistoryModel" type="search" value="${esc(historyFilter.model)}"></label>
          <label>Search Serial Number<input id="stockHistorySerial" type="search" value="${esc(historyFilter.serial)}" ${ledger()?'':'disabled placeholder="Serial tracking unavailable"'}></label>
          <label>Lifetime summary model<select id="stockHistorySelection"><option value="">Select a model</option>
            ${items().map(i=>`<option value="${esc(i.key)}" ${i.key===historyFilter.selected?'selected':''}>${esc(i.model)} · ${esc(i.family)}</option>`).join('')}</select></label>
        </div>
      </details>
      ${timeFrame('stockHistoryTime',historyFilter,timeFrameDays.stockHistoryTime)}
      <section id="stockMovementEditPanel" class="card" hidden></section>
      <dialog id="stockHistoryRemark" class="stock-normal-dialog" aria-labelledby="stockHistoryRemarkTitle">
        <h3 id="stockHistoryRemarkTitle">Transaction remark</h3><p class="stock-batch-remark-text"></p>
        <form method="dialog"><button class="btn secondary">Close</button></form></dialog>
      <div id="stockHistoryResults">${stockHistoryResults()}</div>`;
  }
  function bindStockHistory(){
    const results=$('stockHistoryResults');
    let observer;
    const sync=()=>{
      observer?.disconnect();
      const top=results.querySelector('.stock-history-scroll'),bottom=results.querySelector('.stock-scroll'),table=$('stockHistoryTable');
      const measure=()=>{
        if(!results.isConnected){observer?.disconnect();return;}
        top.hidden=bottom.scrollWidth<=bottom.clientWidth;
        top.firstElementChild.style.width=bottom.scrollWidth+'px';
        top.scrollLeft=bottom.scrollLeft;
      };
      top.onscroll=()=>{if(bottom.scrollLeft!==top.scrollLeft)bottom.scrollLeft=top.scrollLeft;};
      bottom.onscroll=()=>{if(top.scrollLeft!==bottom.scrollLeft)top.scrollLeft=bottom.scrollLeft;};
      observer=new ResizeObserver(measure);
      observer.observe(bottom);observer.observe(table);measure();
    };
    const refresh=()=>{results.innerHTML=stockHistoryResults();sync();};
    sync();
    $('stockHistoryResults').onclick=event=>{
      const id=event.target.closest('[data-edit-movement]')?.dataset.editMovement;
      if(id)openMovementEdit(ledger()?.events.find(e=>e.id===id));
      const spare=event.target.closest('[data-edit-spare]')?.dataset.editSpare;
      if(spare)openSpareEdit(state.spare_movements.find(e=>e.id===spare));
      const remark=event.target.closest('[data-history-remark]');
      if(remark){
        const dialog=$('stockHistoryRemark');
        dialog.querySelector('.stock-batch-remark-text').textContent=remark.dataset.historyRemark;
        dialog.showModal();
      }
    };
    $('stockHistoryModel').oninput=e=>{historyFilter.model=e.target.value;refresh();};
    $('stockHistorySerial').oninput=e=>{historyFilter.serial=e.target.value;refresh();};
    $('stockHistorySelection').onchange=e=>{historyFilter.selected=e.target.value;refresh();};
    bindTimeFrame('stockHistoryTime',historyFilter,refresh);
  }
  let stockSummaryMode='Series';
  function openValuationExport(host,data){
    const dialog=document.createElement('dialog');
    dialog.className='stock-valuation-dialog';
    const sets={Series:new Set(),Supplier:new Set()};
    const options={
      Series:orderSeries(data.series,row=>row.family).map(row=>({id:row.family,label:seriesLabel(row.family)})),
      Supplier:summarySuppliers(data.suppliers)
    };
    const radio=(mode)=>`<label><input type="radio" name="valuationMode" value="${mode}" ${mode==='All'?'checked':''}> ${mode}</label>`;
    dialog.innerHTML=`<h3 id="valuationExportTitle">Export Stock Valuation</h3>
      <fieldset class="stock-valuation-modes"><legend>Group the report by</legend>
        ${['Series','Supplier','All'].map(radio).join('')}
      </fieldset>
      <div data-valuation-selection hidden>
        <label>Search <input type="search" data-valuation-search></label>
        <label><input type="checkbox" data-valuation-all> Select All matching results</label>
        <div class="stock-targets" data-valuation-options></div>
      </div>
      <p role="status" data-valuation-message></p>
      <div class="stock-actions"><button type="button" class="btn secondary" data-valuation-close>Close</button>
      <button type="button" class="btn stock-valuation-export" data-valuation-download>Download Excel</button></div>`;
    dialog.setAttribute('aria-labelledby','valuationExportTitle');
    host.append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const search=find('[data-valuation-search]'), all=find('[data-valuation-all]');
    const list=find('[data-valuation-options]'), download=find('[data-valuation-download]');
    const message=find('[data-valuation-message]');
    const mode=()=>find('input[name="valuationMode"]:checked').value;
    const visible=()=>options[mode()]?.filter(row=>textMatch(row.label,search.value))||[];
    let busy=false;
    function updateSelection(){
      const selected=sets[mode()], rows=visible();
      find('[data-valuation-selection]').hidden=!selected;
      list.innerHTML=rows.map((row,i)=>`<label><input type="checkbox" data-valuation-option="${i}" ${selected.has(row.id)?'checked':''}> ${esc(row.label)}</label>`).join('')||
        '<p>No matching groups.</p>';
      syncSelection(rows);
    }
    function syncSelection(rows){
      const selected=sets[mode()];
      const checked=selected?rows.filter(row=>selected.has(row.id)).length:0;
      all.disabled=!rows.length;
      all.checked=rows.length>0&&checked===rows.length;
      all.indeterminate=checked>0&&checked<rows.length;
      download.disabled=busy||!data.details.length||(selected&&!selected.size);
    }
    search.oninput=updateSelection;
    all.onchange=()=>{
      for(const row of visible())all.checked?sets[mode()].add(row.id):sets[mode()].delete(row.id);
      updateSelection();
    };
    dialog.onchange=event=>{
      const input=event.target;
      if(input.name==='valuationMode'){
        search.value='';
        updateSelection();
      }else if(input.dataset.valuationOption!==undefined){
        const rows=visible(), id=rows[Number(input.dataset.valuationOption)].id;
        if(input.checked)sets[mode()].add(id);
        else sets[mode()].delete(id);
        syncSelection(rows);
      }
    };
    find('[data-valuation-close]').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    download.onclick=()=>{
      if(busy||!canSummary()||!stockSummaryCanCost())return;
      busy=true;
      syncSelection(visible());
      message.textContent='Generating Excel report…';
      try{
        const valuation=window.KeyStockValuation;
        const {filename,blob}=valuation.workbook(valuation.report({...data,suppliers:options.Supplier},mode(),sets[mode()],seriesLabel));
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download=filename;
        dialog.append(link);
        link.click();
        link.remove();
        const url=link.href;
        setTimeout(()=>URL.revokeObjectURL(url),60000);
        message.textContent='Download started.';
      }catch(error){message.textContent=error.message;}
      finally{
        // Keep the button guarded until this user gesture has finished.
        setTimeout(()=>{busy=false;syncSelection(visible());},400);
      }
    };
    updateSelection();
    dialog.showModal();
  }
  function summarySuppliers(suppliers){
    const counts=new Map();
    for(const row of suppliers)counts.set(row.label,(counts.get(row.label)||0)+1);
    return suppliers.map(row=>counts.get(row.label)>1&&row.id!=='unassigned'?
      {...row,label:row.label+' · '+(row.id.startsWith('id:')?row.id.slice(-8):'Historical name')}:row);
  }
  const stockSummaryCanCost=()=>window.KeySuitePermissions?.level('view_stock_cost')==='full';
  async function bindStockSummary(){
    const host=$('stockSummaryResults');
    try{
      const {data,error}=await window.KeySuiteAuth.getClient().rpc('keysuite_stock_reporting_v50205',{p_report:'valuation'});
      if(error)throw error;
      if(!host.isConnected||!canSummary())return;
      const money=value=>window.KeyStockValuation.moneyFormat.format(value);
      const sum=(rows,field)=>rows.reduce((n,row)=>n+Number(row[field]),0);
      const allowed=data.can_cost&&stockSummaryCanCost();
      const series=orderSeries(data.series,row=>row.family);
      const grand=sum(series,'value');
      const total=(label,qty,value)=>`<strong>${esc(label)}</strong><span>Total Qty: ${formatQty(qty)}</span>
        ${allowed?`<span class="stock-summary-value">Total Value: ${money(value)}</span>`:''}`;
      function display(){
        const bySeries=stockSummaryMode==='Series', cards=bySeries?series:summarySuppliers(data.suppliers);
        const rounding=Math.round((grand-sum(cards,'value'))*100)/100;
        host.innerHTML=`<div class="stock-actions">
          ${['Supplier','Series'].map(mode=>`<button type="button" class="btn secondary" data-summary-mode="${mode}"
            aria-pressed="${mode===stockSummaryMode}">${mode}</button>`).join('')}
          ${allowed?`<button type="button" class="btn stock-valuation-export" data-summary-export ${data.detail_limit||!data.details.length?'disabled':''}>
            ${navIcon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4')} Export</button>`:''}
          </div>
          ${allowed&&data.detail_limit?'<p>The inventory exceeds the Excel export limit.</p>':''}
          <div class="stock-summary-totals">${total('Grand total',sum(series,'quantity'),grand)}</div>
          <div class="stock-summary-cards">${cards.map(row=>bySeries&&canViewStock()?
            `<button type="button" class="btn secondary" data-summary-series="${esc(row.family)}">${total(seriesLabel(row.family),row.quantity,row.value)}</button>`:
            `<div class="stock-summary-totals">${total(bySeries?seriesLabel(row.family):row.label,row.quantity,row.value)}</div>`).join('')}</div>
          ${allowed&&rounding?`<p>Series valuation rounding adjustment: ${money(rounding)}</p>`:''}
          ${allowed&&data.unvalued.length?`<details><summary>${formatQty(sum(series,'unvalued_quantity'))} units without a reliable landed value</summary>
            <p>Units with an unknown acquisition cost are counted in quantity. Their values are excluded from the MYR totals.</p>
            ${stockTable(['Model','Inventory Type','Quantity','Record'],data.unvalued.map(row=>textRow([row.model,row.kind,formatQty(row.quantity),row.record_id])),'')}</details>`:''}`;
        host.querySelectorAll('[data-summary-mode]').forEach(button=>button.onclick=()=>{
          stockSummaryMode=button.dataset.summaryMode;
          display();
          host.querySelector('[data-summary-mode="'+stockSummaryMode+'"]').focus();
        });
        const exportButton=host.querySelector('[data-summary-export]');
        if(exportButton)exportButton.onclick=()=>openValuationExport(host,data);
        host.querySelectorAll('[data-summary-series]').forEach(button=>button.onclick=()=>{
          moveTo('check');
          family=button.dataset.summarySeries;query='';selected='';status='';stockFilter=emptyStockFilter();
          render();
        });
      }
      display();
    }catch(error){
      if(host.isConnected)host.textContent='Stock Summary is unavailable. '+(error.message||'Try Refresh again.');
    }
  }
  function dropdownOverviewRows(){
    const models=new Map(items().map(i=>[i.key,i]));
    const kindLabels={linked:'Pricelist Link',critical:'Critical Group',normal:'Normal Group'};
    const rows=[];
    for(const g of state.groups){
      const model=models.get(g.item_key);
      if(g.retired||!model)continue;
      const labels=options(g).map(o=>o.label);
      if(g.kind==='linked'){
        for(const m of state.mappings){
          if(!m.retired&&m.item_key===g.item_key&&Object.hasOwn(m.selections,g.id))labels.push(configLabel(m));
        }
      }
      const values=[model.family,kindLabels[g.kind],g.label,labels.join(' · ')];
      if(!values.every((v,i)=>textMatch(v,dropdownFilter[i])))continue;
      rows.push({model,g,values});
    }
    rows.sort((a,b)=>modelCompare(a.model,b.model)||sort(a.g,b.g));
    return rows.length?rows.map(({model,values})=>`<tr><td>${esc(values[0])}<small>
      <button class="stock-link" data-dropdown-model="${esc(model.key)}">${esc(model.model)}</button></small>
      </td>${values.slice(1).map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')
      :'<tr><td colspan="4">No groups match these filters.</td></tr>';
  }
  function dropdownOverview(){
    return `<details open><summary>Configured groups</summary><div class="stock-scroll">
      <table class="stock-phase2-table"><thead><tr>${['Series','Grouping Type','Group','Options / Mapping'].map((title,i)=>
        `<th scope="col">${title}<input type="search" data-dropdown-filter="${i}" aria-label="Filter ${title}" value="${esc(dropdownFilter[i])}"></th>`).join('')}</tr></thead>
      <tbody id="stockDropdownOverview">${dropdownOverviewRows()}</tbody></table></div></details>`;
  }
  function bindDropdownOverview(){
    const rows=$('stockDropdownOverview');
    rows.onclick=e=>{
      const button=e.target.closest('[data-dropdown-model]');
      if(!button)return;
      selected=button.dataset.dropdownModel;
      family=item().family;
      query='';
      render();
      $('stockModel')?.focus();
    };
    $('stockContent').querySelectorAll('[data-dropdown-filter]').forEach(input=>input.oninput=()=>{
      dropdownFilter[Number(input.dataset.dropdownFilter)]=input.value;
      rows.innerHTML=dropdownOverviewRows();
    });
  }

  const groupingLabels={linked:'Pricelist Link',critical:'Critical Group',normal:'Normal Group',parts:'Critical Components / Quantity Link'};
  const needsCatalogue=family=>family==='GWS'||window.KeySuiteDP?.isFamily(family)||window.KeyStockPhaseDisplay.isPhaseFamily(family);
  const isBfiStock=model=>['BFI','BFIN','BDX'].includes(model.family)||window.KeySuitePumpCatalogue.isFamily(model.family);
  const bfiPhase=code=>window.KeyStockPhaseDisplay.configuration(code)?.phase||'';
  const stockProjection=code=>window.KeySuitePumpCatalogue.configuration(code)?code:bfiPhase(code);
  function phaseModelName(model,choice){
    const config=window.KeySuitePumpCatalogue.configuration(choice);
    return window.KeyStockPhaseDisplay.bfiName(model.model,config?.phase||choice,model.family,config?.slot);
  }
  function bfiPhaseModels(model){
    if(window.KeySuitePumpCatalogue.isFamily(model.family))return (model.choices||[]).map(choice=>({
      ...model,choices:[choice],stockPhase:choice.code,model:phaseModelName(model,choice.code)
    }));
    return ['1Ph','3Ph'].flatMap(phase=>{
      const choices=(model.choices||[]).filter(choice=>bfiPhase(choice.code)===phase);
      return choices.length?[{...model,choices,stockPhase:phase,model:window.KeyStockPhaseDisplay.bfiName(model.model,phase,model.family)}]:[];
    });
  }
  const hasSkuPricelistLink=family=>['BHI','BSI','BRH','BFI-A','GWS','BDX'].includes(family)||
    window.KeySuitePumpCatalogue.isFamily(family)||window.KeySuiteDP?.isFamily(family);
  function skuPricelistConfigurations(family,members){
    if(window.KeySuiteDP?.isFamily(family)){
      const options=new Map();
      for(const model of members)for(const choice of model.choices||[]){
        if(!options.has(choice.code))options.set(choice.code,{id:choice.code,label:choice.label,exactDp:true,models:[]});
        options.get(choice.code).models.push(model);
      }
      return options;
    }
    const spec=window.KeySuitePumpCatalogue.families[family];
    if(family==='BDX'||spec)return new Map((spec?.slots||[1,3]).map(slot=>{
      const id=spec?window.KeySuitePumpCatalogue.slotCode(family,slot):family+':'+slot+'Ph';
      const phase=window.KeySuitePumpCatalogue.phase(slot);
      const material=spec?.vertical?window.KeySuitePumpCatalogue.material(family,null,slot):spec?.material;
      return [id,{id,label:spec?.vertical?id.split(':')[1]:id,...(spec?.tank?{tank:true}:{material:material||(family==='PM'?'Model-specific construction':'Stainless Steel 304'),phase:phase+' Phase'}),
        models:members.filter(model=>model.choices?.some(choice=>choice.code===id))}];
    }));
    if(family==='GWS'){
      const models=members.filter(model=>model.choices?.some(choice=>choice.code==='SKU'));
      return new Map([['SKU',{id:'SKU',label:'Exact GWS SKU',models}]]);
    }
    if(family==='BRH'||family==='BFI-A'){
      const id=family+':1Ph';
      return new Map([[id,{id,label:id,material:family==='BRH'?'Technopolymer':'Stainless Steel 304',phase:'1 Phase',
        models:members.filter(model=>model.choices?.some(choice=>choice.code===id))}]]);
    }
    const prefixes=family==='BHI'?['BHI']:['BSI','BSIN'];
    const configs=new Map(prefixes.flatMap(prefix=>[1,3].map(phase=>{
      const id=prefix+':'+phase+'Ph';
      const material=prefix==='BHI'?'SS304 (Cast Iron Connection)':prefix==='BSIN'?'SS316':'SS304';
      return [id,{id,label:id,material,phase:phase+' Phase',models:[]}];
    })));
    for(const model of members){
      const sku=String(model.key).match(/^(BHI|BSI):(bhi|bsin?)-[0-9][a-z0-9-]*$/i);
      if(!sku||sku[1].toUpperCase()!==family)continue;
      const prefix=sku[2].toUpperCase();
      configs.get(prefix+':'+(/t$/i.test(model.key)?'3Ph':'1Ph'))?.models.push(model);
    }
    return configs;
  }
  function skuPricelistDetails(option,members){
    if(!option)return '<p>No Pricelist configurations for this series.</p>';
    const tank=option.tank||option.id==='SKU';
    const specification=option.exactDp?'The model has a predefined material and electrical configuration.':tank?'The catalogue SKU determines the tank series, pressure rating and Pricelist Link.':
      `Material: ${esc(option.material)}<br>Phase: ${esc(option.phase)}`;
    return `<h3>${esc(option.label)}</h3><p><strong>Mapped</strong> · Valid for ${option.models.length} of ${members.length} catalogue SKUs.</p>
      <details><summary>Applicable models</summary><ul>${option.models.map(m=>`<li>${esc(m.model)}</li>`).join('')}</ul></details>
      <h4>Automatic mapping</h4><div class="stock-link-record"><strong>Mapped</strong>
      <p>${specification}</p></div>
      ${option.exactDp||tank||option.id==='BFI-A:1Ph'?'':'<p class="stock-browser-note">The selected SKU sets material and phase. Seal and elastomer are commercial options in Product.</p>'}`;
  }
  let linkDraft=null;
  const arrangements=()=>state.groups.filter(g=>g.series_key===dropdownSeries&&g.kind==='linked'&&!g.retired).sort(sort);
  const seriesMappings=()=> (state.series_mappings||[]).filter(m=>m.series_key===dropdownSeries&&!m.retired);
  function mappingStatus(m,configurations){
    const gs=arrangements();
    if(!configurations.has(m.variant))return 'Unavailable Pricelist configuration';
    if(!gs.length||Object.keys(m.selections).length!==gs.length||gs.some(g=>!options(g).some(o=>o.id===m.selections[g.id])))return 'Incomplete — update combination';
    if(seriesMappings().some(x=>x.id!==m.id&&JSON.stringify(Object.entries(x.selections).sort())===JSON.stringify(Object.entries(m.selections).sort())))return 'Ambiguous — review mappings';
    return 'Mapped';
  }
  function pricelistDetails(option,members,configurations,editable){
    if(!['v104','v105'].includes(state.config_version))return '<p>The KeyStock V1.04 migration is required for Pricelist Link editing.</p>';
    const gs=arrangements(),maps=seriesMappings(),disabled=editable?'':'disabled';
    const button=(action,id,label)=>`<button type="button" class="btn secondary" data-link-action="${action}" data-id="${esc(id||'')}" ${disabled}>${label}</button>`;
    let form='';
    if(linkDraft&&editable){
      const d=linkDraft;
      form=`<form id="stockLinkForm"><h3>${d.id?'Edit':'Add'} ${d.type==='arrangement'?'dropdown arrangement':d.type==='option'?'selection option':'exact mapping'}</h3>`;
      if(d.type==='mapping')form+=`<label>Exact Pricelist configuration<select name="variant" required>${[...configurations.values()].map(v=>`<option value="${esc(v.id)}" ${d.variant===v.id?'selected':''}>${esc(v.label)}</option>`).join('')}</select></label>`+
        gs.map(g=>`<label>${esc(g.label)}<select data-map-group="${g.id}" required><option value="">Select</option>${options(g).map(o=>`<option value="${o.id}" ${d.selections?.[g.id]===o.id?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`).join('');
      else form+=`<label>Name<input name="label" maxlength="120" required value="${esc(d.label||'')}"></label>${d.type==='arrangement'?`<label>Display order<input name="sort_order" type="number" step="1" min="0" max="9999" value="${d.sort_order||0}"></label>`:''}`;
      form+='<div class="stock-actions"><button class="btn">Save</button><button type="button" class="btn secondary" id="stockLinkCancel">Cancel</button></div></form><hr>';
    }
    return form+(option?`<h3>${esc(option.label)}</h3>${dropdownSeries==='KV'&&window.KeySuiteKVV50026?.materials?.[option.id]?`<p>${esc(window.KeySuiteKVV50026.materials[option.id])}</p>`:''}<p><strong>${maps.some(m=>m.variant===option.id&&mappingStatus(m,configurations)==='Mapped')?'Mapped':'Unmapped'}</strong> · Valid for ${option.models.length} of ${members.length} models.</p>
      <details><summary>Applicable models</summary><ul>${option.models.map(m=>`<li>${esc(m.model)}</li>`).join('')}</ul></details>
      <h4>Saved mappings</h4>${maps.filter(m=>m.variant===option.id).map(m=>`<div class="stock-link-record"><strong>${esc(mappingStatus(m,configurations))}</strong><p>${Object.entries(m.selections).sort(([a],[b])=>(gs.findIndex(g=>g.id===a)<0?gs.length:gs.findIndex(g=>g.id===a))-(gs.findIndex(g=>g.id===b)<0?gs.length:gs.findIndex(g=>g.id===b))).map(([id,value])=>`${esc(state.groups.find(g=>g.id===id)?.label||'Removed arrangement')}: ${esc(state.options.find(o=>o.id===value)?.label||'Removed option')}`).join('<br>')}</p><div class="stock-actions">${button('edit-mapping',m.id,'Edit')}${button('delete-mapping',m.id,'Delete')}</div></div>`).join('')||'<p>No saved mapping for this configuration.</p>'}
      ${gs.length?button('add-mapping','','＋ Add Mapping'):'<p>Create a dropdown arrangement below to define a combination.</p>'}`:'<p>No Pricelist configurations for this series.</p>')+
      `<hr><h3>Dropdown arrangements</h3><p class="stock-browser-note">Shared across this series. Each combination must select one option from every arrangement. Model availability is checked when stock is received.</p>
      ${gs.map(g=>`<details class="stock-link-record"><summary>${esc(g.label)}</summary><div class="stock-actions">${button('edit-arrangement',g.id,'Edit arrangement')}${button('delete-arrangement',g.id,'Delete arrangement')}</div>
      ${options(g).map(o=>`<div class="stock-link-option"><span>${esc(o.label)}</span>${button('edit-option',o.id,'Edit')}${button('delete-option',o.id,'Delete')}</div>`).join('')||'<p>No selection options yet.</p>'}${button('add-option',g.id,'＋ Add Selection Option')}</details>`).join('')}
      ${button('add-arrangement','','＋ Add Dropdown Arrangement')}${maps.filter(m=>!configurations.has(m.variant)).map(m=>`<div class="stock-link-record">Unavailable: ${esc(m.variant)} ${button('edit-mapping',m.id,'Repair')}${button('delete-mapping',m.id,'Delete')}</div>`).join('')}
      ${editable?'':'<p class="stock-browser-note">Hold “Hold 3s to Edit” to make changes.</p>'}`;
  }
  function bindPricelist(){
    const editable=()=>!busy&&editMode&&canDropdowns();
    $('stockContent').querySelectorAll('[data-link-action]').forEach(b=>b.onclick=()=>{
      if(!editable())return;
      const [action,type]=b.dataset.linkAction.split('-'),id=b.dataset.id;
      const source=type==='arrangement'?state.groups:type==='option'?state.options:seriesMappings();
      const old=source.find(x=>x.id===id);
      if(action==='delete'){
        if(!old||!(type==='option'?confirmOptionRemoval(old):window.confirm(`Delete this ${type}? Existing stock history is retained.`)))return;
        save(type==='arrangement'?'arrangement_delete':type==='option'?'link_option_delete':'series_mapping_delete',
          {series_key:dropdownSeries,id,revision:old.revision,group_id:old.group_id},()=>{linkDraft=null;});return;
      }
      linkDraft={type,...(action==='edit'?structuredClone(old):type==='mapping'?{variant:dropdownOption,selections:{}}:type==='option'?{group_id:id}:{})};
      render();$('stockLinkForm')?.scrollIntoView({block:'nearest'});
    });
    if($('stockLinkCancel'))$('stockLinkCancel').onclick=()=>{linkDraft=null;render();};
    if($('stockLinkForm'))$('stockLinkForm').onsubmit=e=>{
      e.preventDefault();if(!editable()||!linkDraft)return;
      const f=e.target,d=linkDraft;
      if(d.type==='mapping'){
        d.variant=f.elements.variant.value;
        d.selections=Object.fromEntries([...f.querySelectorAll('[data-map-group]')].map(s=>[s.dataset.mapGroup,s.value]));
      }else{d.label=f.elements.label.value;if(d.type==='arrangement')d.sort_order=Number(f.elements.sort_order.value);}
      save(d.type==='arrangement'?'arrangement_save':d.type==='option'?'link_option_save':'series_mapping_save',
        {...d,series_key:dropdownSeries},()=>{if(d.type==='mapping')dropdownOption=d.variant;linkDraft=null;});
    };
  }
  function confirmOptionRemoval(option){
    const referenced=state.configurations.some(c=>[c.selections?.[option.group_id]].flat().includes(option.id))
      ||state.critical_quantities.some(q=>q.option_id===option.id)
      ||[...state.mappings,...(state.series_mappings||[])].some(m=>m.selections?.[option.group_id]===option.id);
    const warning=referenced?' Existing stock and historical labels are retained. Pricelist combinations using this option will be removed from future receiving.':'';
    return window.confirm(`Remove “${option.label}” from future stock selections?${warning}`);
  }
  const linkedCriticalPart=option=>(state.parts||[]).find(p=>!p.retired&&p.legacy_critical_option===option?.id);
  function criticalLinks(part){
    return state.groups.filter(g=>g.series_key===part.series_key&&!g.retired&&['linked','normal'].includes(g.kind)).sort(sort);
  }
  function criticalSuboptionDetails(option,editable){
    const part=linkedCriticalPart(option);
    if(!part||!Array.isArray(part.suboptions))return '<p>Linked critical component data is not available. Refresh with the V5.01.15 database schema.</p>';
    const active=criticalLinks(part), suboptions=part.suboptions, disabled=editable?'':'disabled';
    const links=suboptions.map((sub,i)=>{
      const group=state.groups.find(g=>g.id===sub.group_id), linked=state.options.find(o=>o.id===sub.option_id);
      const archived=group?.retired||linked?.retired;
      return `<div class="stock-link-record"><strong>${esc(sub.label)}</strong><p>Quantity Link: ${esc(group?.label||'Unavailable attribute')} · ${esc(linked?.label||'Unavailable option')}${archived?' (archived)':''}</p><div class="stock-actions"><button class="btn secondary" type="button" data-critical-edit="${i}" ${disabled}>Edit suboption</button><button class="btn stock-danger" type="button" data-critical-delete="${i}" ${disabled}>Delete suboption</button></div></div>`;
    }).join('');
    let form='';
    if(criticalDraft&&editable){
      const d=criticalDraft, g=active.find(g=>g.id===d.group_id);
      const available=active.filter(x=>!suboptions.length||suboptions.every((other,i)=>i===d.index||other.group_id===x.id));
      form=`<form id="stockCriticalSuboptionForm"><h4>${d.index===null?'Add':'Edit'} suboption</h4>
        <label>Suboption name<input name="label" required maxlength="120" value="${esc(d.label)}" placeholder="Example: BZ"></label>
        <label>Quantity Link attribute<select name="group_id" required><option value="">Select actual attribute</option>${available.map(g=>`<option value="${g.id}" ${g.id===d.group_id?'selected':''}>${esc(groupingLabels[g.kind])} · ${esc(g.label)}</option>`).join('')}</select></label>
        <label>Linked option<select name="option_id" required><option value="">Select actual option</option>${(g?options(g):[]).map(o=>`<option value="${o.id}" ${o.id===d.option_id?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>
        <div class="stock-actions"><button class="btn">Save suboption</button><button type="button" class="btn secondary" id="stockCriticalCancel">Cancel</button></div></form>`;
    }
    return `<hr><h3>Suboptions &amp; Quantity Link</h3><p>Units per pump: ${part.units_per_pump}. Each suboption classifies the same physical component using one actual Pricelist Link attribute or Normal Group. Do not duplicate inventory.</p>${links||'<p>No suboptions — quantity follows total applicable pump stock.</p>'}${form||`<button type="button" class="btn secondary" id="stockCriticalAdd" ${!editable||!active.length?'disabled':''}>＋ Add Suboption</button>`}${active.length?'':'<p>First configure an applicable Pricelist Link attribute or Normal Group option for this series.</p>'}`;
  }
  function bindCriticalSuboptions(editable){
    if(dropdownKind!=='critical')return;
    const part=linkedCriticalPart(state.options.find(o=>o.id===dropdownOption));
    if(!part||!Array.isArray(part.suboptions))return;
    const root=$('stockContent');
    const persist=rows=>save('critical_suboptions_save',{part_id:part.id,revision:part.revision,suboptions:rows},()=>{criticalDraft=null;});
    if($('stockCriticalAdd'))$('stockCriticalAdd').onclick=()=>{if(!editable())return;criticalDraft={index:null,label:'',group_id:part.suboptions[0]?.group_id||'',option_id:''};render();$('stockCriticalSuboptionForm')?.elements.label.focus();};
    root.querySelectorAll('[data-critical-edit]').forEach(b=>b.onclick=()=>{if(!editable())return;const index=Number(b.dataset.criticalEdit);criticalDraft={index,...part.suboptions[index]};render();$('stockCriticalSuboptionForm')?.elements.label.focus();});
    root.querySelectorAll('[data-critical-delete]').forEach(b=>b.onclick=()=>{if(!editable()||!confirm('Remove this suboption classification? Existing physical stock and history remain unchanged.'))return;persist(part.suboptions.filter((_,i)=>i!==Number(b.dataset.criticalDelete)));});
    if($('stockCriticalCancel'))$('stockCriticalCancel').onclick=()=>{criticalDraft=null;render();};
    const f=$('stockCriticalSuboptionForm');
    if(f){
      f.elements.group_id.onchange=()=>{criticalDraft={...criticalDraft,label:f.elements.label.value,group_id:f.elements.group_id.value,option_id:''};render();};
      f.onsubmit=e=>{e.preventDefault();if(!editable()||!criticalDraft)return;const item={label:f.elements.label.value.trim(),group_id:f.elements.group_id.value,option_id:f.elements.option_id.value};
        if(!item.label||!item.group_id||!item.option_id)return message('Provide a suboption name and actual quantity link.',true);
        const rows=part.suboptions.map(r=>({...r}));if(criticalDraft.index===null)rows.push(item);else rows[criticalDraft.index]=item;
        criticalDraft={index:criticalDraft.index,...item};persist(rows);
      };
    }
  }
  let catalogueSortingOpen=false;
  function catalogueSorting(configurations, editable){
    if(!catalogueOrder) return '';
    const enabled=editable&&catalogueOrder.ready();
    const panel=(heading,scope,entries)=>`<form data-catalogue-scope="${esc(scope)}" data-order-revision="${catalogueOrder.revision(scope)}">
      <h3>${esc(heading)}</h3>
      <ol>${entries.map(({id,label},i)=>`<li data-code="${esc(id)}"><span>${esc(label)}</span>
        <button type="button" class="btn secondary" data-order-step="-1" aria-label="Move ${esc(label)} up" ${!enabled||i===0?'disabled':''}>↑</button>
        <button type="button" class="btn secondary" data-order-step="1" aria-label="Move ${esc(label)} down" ${!enabled||i===entries.length-1?'disabled':''}>↓</button></li>`).join('')}</ol>
      ${entries.length===0?'<p>No catalogue configurations for this series.</p>':''}
      <button class="btn secondary" type="submit" disabled>Save order</button> <output role="status"></output>
    </form>`;
    return `<details id="stockCatalogueSorting" class="stock-catalogue-sorting" ${catalogueSortingOpen?'open':''}>
      <summary>Configuration Sorting</summary>
      ${!catalogueOrder.ready()?'<p>Shared sorting is unavailable. Refresh to try again.</p>':''}
      ${!editable?'<p>Use Hold 3s to Edit to change the shared order.</p>':''}
      <div class="stock-catalogue-sort-panels">
        ${panel('Configurations · '+seriesLabel(dropdownSeries),dropdownSeries,configurations)}
      </div>
    </details>`;
  }
  function bindCatalogueSorting(){
    const details=$('stockCatalogueSorting');
    if(!details) return;
    details.ontoggle=()=>{if(details.isConnected) catalogueSortingOpen=details.open;};
    for(const form of details.querySelectorAll('form')){
      const list=form.querySelector('ol'), submit=form.querySelector('[type=submit]');
      const status=form.querySelector('output');
      const orderedCodes=()=>[...list.children].map(row=>row.dataset.code);
      const original=JSON.stringify(orderedCodes());
      let saving=false, dragged=null;
      const canEdit=()=>editMode&&canDropdowns()&&catalogueOrder.ready();
      const update=()=>{
        const enabled=canEdit()&&!saving;
        for(const row of list.children){
          row.draggable=enabled;
          row.firstElementChild.nextElementSibling.disabled=!enabled||!row.previousElementSibling;
          row.lastElementChild.disabled=!enabled||!row.nextElementSibling;
        }
        submit.disabled=!enabled||original===JSON.stringify(orderedCodes());
      };
      list.onclick=event=>{
        const button=event.target.closest('[data-order-step]');
        if(!button||button.disabled||!canEdit()) return;
        const row=button.closest('li');
        if(button.dataset.orderStep==='-1'&&row.previousElementSibling) row.previousElementSibling.before(row);
        if(button.dataset.orderStep==='1'&&row.nextElementSibling) row.nextElementSibling.after(row);
        status.textContent='';
        update();
        (button.disabled?row.querySelector('button:not(:disabled)'):button)?.focus({preventScroll:true});
      };
      list.ondragstart=event=>{
        dragged=event.target.closest('li[data-code]');
        if(!dragged||!canEdit()||saving){event.preventDefault();dragged=null;return;}
        event.dataTransfer.effectAllowed='move';
        event.dataTransfer.setData('text/plain',dragged.dataset.code);
      };
      list.ondragover=event=>{
        if(!dragged||!canEdit()||saving)return;
        const target=event.target.closest('li[data-code]');
        if(target&&target!==dragged){event.preventDefault();event.dataTransfer.dropEffect='move';}
      };
      list.ondrop=event=>{
        const target=event.target.closest('li[data-code]');
        if(!dragged||!target||target===dragged||!canEdit()||saving)return;
        event.preventDefault();
        const bounds=target.getBoundingClientRect();
        if(event.clientY<bounds.top+bounds.height/2)target.before(dragged);
        else target.after(dragged);
        dragged=null;
        status.textContent='';
        update();
      };
      list.ondragend=()=>{dragged=null;};
      update();
      form.onsubmit=async event=>{
        event.preventDefault();
        if(submit.disabled||!canEdit()) return;
        saving=true;
        update();
        try {
          await catalogueOrder.save(form.dataset.catalogueScope,orderedCodes(),Number(form.dataset.orderRevision));
          catalogueSortingOpen=true;
          render();
          message('Shared order saved.');
        } catch(error) {
          status.textContent=error.message||'Unable to save the shared order.';
          saving=false;
          update();
        }
      };
    }
  }
  function emptyStockFilter(){return {location:'',supplier:'',serial:''};}
  function panelPreferenceKey(id, account=statusPreferenceKey()){
    return account ? account.replace(':stock-status:', ':stock-panel:')+':'+id : '';
  }
  function panelOpen(id){
    try{return localStorage.getItem(panelPreferenceKey(id))==='open'?'open':'';}catch(_){return '';}
  }
  function bindPanelPreferences(){
    const account=statusPreferenceKey();
    $('stockContent').querySelectorAll('[data-stock-panel]').forEach(panel=>{
      const key=panelPreferenceKey(panel.id,account);
      // Ignore the initial toggle queued by parsing an open <details>.
      let open=panel.open;
      panel.ontoggle=()=>{
        if(panel.open===open)return;
        open=panel.open;
        if(!key||!panel.isConnected||account!==statusPreferenceKey())return;
        try{localStorage.setItem(key,open?'open':'closed');}catch(_){}
      };
    });
  }
  function stockTool(key,label){
    return `<div class="stock-actions"><button type="button" class="btn secondary" data-stock-tool="${key}">${label}</button></div>`;
  }
  function emptyHistoryFilter(){return {model:'',serial:'',period:'1',from:'',to:'',open:false};}
  function seriesDropdowns(){
    if(!['v103','v104','v105'].includes(state.config_version))return '<h2>Dropdown Management</h2><p>The V1.04 database update is required for this interface.</p>';
    const catalog=items().filter(i=>!i.unavailable&&!i.independent), series=eligibleSeries();
    if(!series.includes(dropdownSeries)){dropdownSeries=series[0]||'';dropdownOption='';optionDraft=null;}
    const members=catalog.filter(i=>i.family===dropdownSeries), label=seriesLabel(dropdownSeries);
    const group=state.groups.find(g=>g.series_key===dropdownSeries&&g.kind===dropdownKind&&!g.retired);
    const skuLinked=hasSkuPricelistLink(dropdownSeries);
    const physicalConfigurations=new Map();
    for(const model of members)for(const choice of model.choices||[]){
      if(!physicalConfigurations.has(choice.code))physicalConfigurations.set(choice.code,{id:choice.code,label:skuLinked?choice.label.replaceAll('Â·','·'):choice.label,models:[]});
      physicalConfigurations.get(choice.code).models.push(model);
    }
    const configurations=skuLinked?skuPricelistConfigurations(dropdownSeries,members):physicalConfigurations;
    const seriesParts=()=> (state.parts||[]).filter(p=>p.series_key===dropdownSeries&&!p.retired);
    const configurationOrder=skuLinked?[...configurations.values()]:orderConfigurations([...configurations.values()],dropdownSeries,x=>x.id);
    const list=dropdownKind==='linked'?configurationOrder:dropdownKind==='parts'?seriesParts():group?options(group):[];
    if(!list.some(o=>o.id===dropdownOption))dropdownOption=list[0]?.id||'';
    const option=list.find(o=>o.id===dropdownOption), editable=editMode&&canDropdowns();
    const row=(attribute,id,text,active,sub='')=>`<button type="button" class="stock-browser-row" ${attribute}="${esc(id)}" aria-pressed="${active}"><span>${esc(text)}${sub?`<small>${esc(sub)}</small>`:''}</span><span aria-hidden="true">›</span></button>`;
    let details='';
    if(dropdownKind==='linked'){
      details=skuLinked?skuPricelistDetails(option,members):pricelistDetails(option,members,configurations,editable);
    }else if(dropdownKind==='parts'){
      const active=state.groups.filter(g=>g.series_key===dropdownSeries&&!g.retired&&['linked','critical','normal'].includes(g.kind)).sort(sort);
      details=optionDraft&&editable?`<form id="stockSeriesOptionForm"><h3>${optionDraft.id?'Edit Part':'Add Part'}</h3>
        <label>Part name<input name="label" required maxlength="120" value="${esc(optionDraft.label)}"></label>
        <label>Units per pump<input name="units_per_pump" type="number" required min="1" max="10000" value="${optionDraft.units_per_pump??1}"></label>
        <label>Quantity Link (optional)<select name="group_ids" multiple size="6">
          ${active.map(g=>`<option value="${g.id}" ${optionDraft.group_ids?.includes(g.id)?'selected':''}>${esc(groupingLabels[g.kind])} · ${esc(g.label)}</option>`).join('')}</select></label>
        <label>Physical Normal Group (optional)<select name="normal_quantity_group"><option value="">No Normal quantity deduction</option>${active.filter(g=>g.kind==='normal').map(g=>`<option value="${g.id}" ${optionDraft.normal_quantity_group===g.id?'selected':''}>${esc(g.label)}</option>`).join('')}</select></label><p>No quantity link uses total applicable pump stock. Select a physical Normal Group only when this part is that physical component.</p>
        <div class="stock-actions"><button class="btn">Save Part</button><button type="button" class="btn secondary" id="stockOptionCancel">Cancel</button></div></form>`:
        `<p class="stock-browser-applies">Available to all ${members.length} ${esc(label)} models</p>
        ${option?`<h3>${esc(option.label)}</h3><p>Units per pump: ${option.units_per_pump}</p>
          <ul>${option.group_ids.map(id=>{const g=state.groups.find(g=>g.id===id);return `<li>${esc(groupingLabels[g?.kind]||'Stock group')} · ${esc(g?.label||id)}${g?.retired?' (archived)':''}</li>`;}).join('')}</ul>
          <div class="stock-actions"><button class="btn secondary" id="stockOptionEdit" ${editable?'':'disabled'}>Edit</button>
          <button class="btn stock-danger" id="stockOptionDelete" ${editable?'':'disabled'}>Deactivate</button></div>`:'<p>No parts configured for this series.</p>'}`;
    }else if(optionDraft&&editable){
      details=`<form id="stockSeriesOptionForm"><h3>${optionDraft.id?'Edit option':'Add option'}</h3>
        <label>Option name<input name="label" maxlength="120" required value="${esc(optionDraft.label)}" autocomplete="off"></label>${dropdownKind==='normal'?`<label>Prefix (optional)<input name="prefix" maxlength="16" value="${esc(optionDraft.prefix||'')}"></label>`:''}
        <p>Applies to all ${members.length} ${esc(label)} models.</p><div class="stock-actions"><button class="btn">Save option</button><button type="button" class="btn secondary" id="stockOptionCancel">Cancel</button></div></form>`;
    }else{
      details=`<p class="stock-browser-applies">✓ Available to all ${members.length} ${esc(label)} models</p>
        ${option?`<hr><small>Selected option</small><h3>${esc(option.label)}</h3>${dropdownKind==='normal'?`<p>Prefix: ${esc(option.prefix||'—')}</p>`:''}<div class="stock-actions">
        <button type="button" class="btn secondary" id="stockOptionEdit" ${editable?'':'disabled'}>Edit</button>
        <button type="button" class="btn stock-danger" id="stockOptionDelete" ${editable?'':'disabled'}>Delete</button></div>`:'<p>No options yet. Add an option to configure this series.</p>'}
        <hr><p class="stock-browser-note">${dropdownKind==='critical'?'Shared component definitions.':'Independent options; select all applicable options when receiving stock.'} No additional group creation is required.</p>
        ${dropdownKind==='critical'&&option?criticalSuboptionDetails(option,editable):''}
        ${editable?'':'<p class="stock-browser-note">Hold the “Hold 3s to Edit” button to make changes.</p>'}`;
    }
    return `<div class="stock-browser-heading"><div><h2>Dropdown Management</h2><p>Configure once for every model in a series</p></div><span>${editable?'Editing enabled':'View mode'}</span></div>
      ${catalogueSorting(skuLinked?orderConfigurations([...physicalConfigurations.values()],dropdownSeries,x=>x.id):configurationOrder,editable)}
      <div class="stock-browser-scroll" tabindex="0" aria-label="Four-column dropdown configuration"><div class="stock-browser">
        <section aria-labelledby="stockSeriesTitle"><h3 id="stockSeriesTitle">1. Series</h3>${series.map(s=>row('data-series',s,seriesLabel(s),s===dropdownSeries)).join('')}</section>
        <section aria-labelledby="stockGroupingTitle"><h3 id="stockGroupingTitle">2. Grouping</h3>${Object.entries(groupingLabels).filter(([k])=>k!=='parts'||stockV105()).map(([k,v])=>row('data-grouping',k,v,k===dropdownKind)).join('')}</section>
        <section aria-labelledby="stockOptionsTitle"><h3 id="stockOptionsTitle">3. ${dropdownKind==='linked'?'Configurations':dropdownKind==='parts'?'Parts':dropdownKind==='critical'?'Critical Options':'Normal Options'}</h3>
        ${list.map(o=>row('data-series-option',o.id,o.label,o.id===dropdownOption,dropdownKind==='linked'?((skuLinked||seriesMappings().some(m=>m.variant===o.id&&mappingStatus(m,configurations)==='Mapped'))?'Mapped':'Unmapped'):'')).join('')||'<p class="stock-browser-note">No options configured.</p>'}
        ${dropdownKind==='linked'?'':`<button type="button" class="btn secondary stock-option-add" id="stockOptionAdd" ${editable?'':'disabled'}>＋ Add Option</button>`}</section>
        <section aria-labelledby="stockDetailsTitle"><h3 id="stockDetailsTitle">4. Option Details</h3><p>${esc(label)} — ${groupingLabels[dropdownKind]}</p>${details}</section>
      </div></div><p class="stock-browser-note">Series settings are shared automatically. Scroll horizontally on narrower screens.</p>`;
  }
  function bindSeriesDropdowns(){
    bindCatalogueSorting();
    const root=$('stockContent');
    root.querySelectorAll('[data-series],[data-grouping],[data-series-option]').forEach(b=>b.onclick=()=>{
      if(b.dataset.series){dropdownSeries=b.dataset.series;dropdownOption='';}
      if(b.dataset.grouping){dropdownKind=b.dataset.grouping;dropdownOption='';}
      if(b.dataset.seriesOption)dropdownOption=b.dataset.seriesOption;
      optionDraft=null;linkDraft=null;criticalDraft=null;render();
    });
    const editable=()=>!busy&&editMode&&canDropdowns();
    bindPricelist();
    bindCriticalSuboptions(editable);
    if($('stockOptionAdd'))$('stockOptionAdd').onclick=()=>{if(!editable())return;optionDraft={label:''};render();$('stockSeriesOptionForm').elements.label.focus();};
    const records=dropdownKind==='parts'?state.parts:state.options;
    if($('stockOptionEdit'))$('stockOptionEdit').onclick=()=>{if(!editable())return;optionDraft={...records.find(o=>o.id===dropdownOption)};render();$('stockSeriesOptionForm').elements.label.focus();};
    if($('stockOptionCancel'))$('stockOptionCancel').onclick=()=>{optionDraft=null;render();};
    if($('stockSeriesOptionForm'))$('stockSeriesOptionForm').onsubmit=e=>{
      e.preventDefault();if(!editable())return;
      const label=e.target.elements.label.value.trim();
      if(!label)return message('Enter an option name.',true);
      // Keep a failed draft available for correction or a refresh after a conflict.
      optionDraft.label=label;
      const data={series_key:dropdownSeries,kind:dropdownKind,id:optionDraft.id,revision:optionDraft.revision,label};
      if(dropdownKind==='normal')data.prefix=e.target.elements.prefix.value.trim();
      if(dropdownKind==='parts'){
        data.units_per_pump=e.target.elements.units_per_pump.value;
        data.group_ids=[...e.target.elements.group_ids.selectedOptions].map(o=>o.value);
        data.normal_quantity_group=e.target.elements.normal_quantity_group.value||null;
        Object.assign(optionDraft,data);
      }
      save(dropdownKind==='parts'?'part_save':'series_option_save',data,result=>{
        dropdownOption=result.id;optionDraft=null;
      });
    };
    if($('stockOptionDelete'))$('stockOptionDelete').onclick=()=>{
      if(!editable())return;
      const option=records.find(o=>o.id===dropdownOption),part=dropdownKind==='parts';
      if(!option||!(part?confirm('Deactivate this part for new removals?'):confirmOptionRemoval(option)))return;
      save(part?'part_retire':'series_option_delete',{series_key:dropdownSeries,kind:dropdownKind,id:option.id,revision:option.revision},()=>{dropdownOption='';});
    };
  }
  const today=()=>localDate(Date.now());
  const actionLabels={issue:'Stock Out',return:'Customer Return',write_off:'Write Off',transfer:'Transfer Location',
    reconfigure:'Cannibalise Stock (configuration change)',adjust:'Stock In Adjustment',reserve:'Reserve',release:'Release Reservation',receive:'Stock In',
    cannibalise:'Cannibalise Stock',restore_parts:'Restore Parts'};
  const dateField=()=>`<label>Date<input type="date" name="date" value="${today()}" required></label>`;
  const qtyField=(max='')=>`<label>Quantity<input type="number" name="quantity" min="0" step="any" max="${max}" required></label>`;
  const serialField=(help='One serial per line or comma-separated')=>
    `<label>Serial numbers<textarea name="serials" placeholder="${esc(help)}"></textarea></label>`;
  const serialValues=value=>String(value||'').split(/[\n,]+/).map(s=>s.trim()).filter(Boolean);
  const requestDrafts=new WeakMap();
  let uncertainReceiptForm=null,activeReceiptForm=null;
  const busyReceiptForm=()=>uncertainReceiptForm?.isConnected&&requestDrafts.get(uncertainReceiptForm)?.uncertain;
  const isStockTimeout=error=>String(error?.code)==='57014'||/timeout|timed out/i.test(String(error?.message||''));
  const isUncertainReceipt=error=>isStockTimeout(error)||['502','503','504','PGRST000','PGRST001','PGRST002','PGRST003']
    .includes(String(error?.code))||!error?.code&&/failed to fetch|network|abort|connection|load failed/i.test(String(error?.message||''));
  async function submitReceipt(form,draft,after,verify=false){
    if(busy)return;
    const context=authContext;
    const controls=[...form.querySelectorAll('input,button,select,textarea')].filter(control=>!control.disabled);
    const refresh=$('stockRefresh');
    const previousRefresh=refresh?.disabled;
    busy=true;
    activeReceiptForm=form;
    controls.forEach(control=>control.disabled=true);
    if(refresh)refresh.disabled=true;
    form.querySelector('[data-receipt-status]')?.remove();
    message(verify?'Checking the stock transaction status…':'Saving stock records. Please wait...',false,'saving');
    let confirmed=false;
    try{
      if(verify){
        const {data,error}=await window.KeySuiteAuth.getClient().rpc('keysuite_receipt_status_v50226',{p_request_id:draft.id});
        if(error)throw error;
        if(data==='committed')confirmed=true;
        else if(data!=='absent'){
          if(context===authContext&&form.isConnected)renderReceiptStatus(form,draft,after);
          return;
        }
      }
      if(!confirmed){
        const result=await rpc('ledger_receive',{...draft.payload,request_id:draft.id});
        if(result?.saved!==true||String(result.request_id)!==draft.id){
          if(context===authContext&&form.isConnected)renderReceiptStatus(form,draft,after);
          return;
        }
        confirmed=true;
      }
      if(context!==authContext)return;
      requestDrafts.delete(form);
      uncertainReceiptForm=null;
      after?.();
      await Promise.allSettled([load(),window.KeySuiteStockCost?.refresh()]);
      if(context!==authContext)return;
      if(form.isConnected){
        // A confirmed receipt must not leave a resubmittable form after a failed refresh.
        render();
      }
      message('Stock records saved successfully.',false,'success');
    }catch(error){
      if(context!==authContext||!form.isConnected)return;
      console.warn('KeyStock receipt request failed.',String(error?.code||'transport'));
      if(verify||isUncertainReceipt(error))renderReceiptStatus(form,draft,after);
      else {
        const detail=error?.code==='42501'?'Check your KeyStock permissions.':
          error?.code==='23505'?'Review the entries for an existing stock or serial record.':
          'Check the selected models, configurations, supplier, and locations before retrying.';
        message('Stock records could not be saved. Your entries have been retained. '+detail,true);
      }
    }finally{
      if(!draft.uncertain){
        for(const control of controls)control.disabled=false;
        if(refresh)refresh.disabled=previousRefresh;
      }else if(confirmed&&refresh)refresh.disabled=false;
      if(activeReceiptForm===form)activeReceiptForm=null;
      busy=false;
    }
  }
  function renderReceiptStatus(form,draft,after){
    draft.uncertain=true;
    uncertainReceiptForm=form;
    const button=document.createElement('button');
    button.type='button';
    button.className='btn secondary';
    button.dataset.receiptStatus='';
    button.textContent='Verify and recover this submission';
    form.append(button);
    button.onclick=()=>submitReceipt(form,draft,after,true);
    message('Stock saving timed out. Your entries have been retained. Please verify the transaction status before retrying.',true);
  }
  function submitRequest(form,action,p,after){
    if(busy)return;
    const signature=JSON.stringify([action,p]);
    const previous=requestDrafts.get(form);
    if(action==='ledger_receive'){
      if(previous?.uncertain)return;
      const draft={signature,id:previous?.signature===signature?previous.id:uid(),payload:p,uncertain:false};
      requestDrafts.set(form,draft);
      void submitReceipt(form,draft,after);
      return;
    }
    const requestId=previous?.signature===signature?previous.id:uid();
    requestDrafts.set(form,{signature,id:requestId});
    save(action,{...p,request_id:requestId},after);
  }
  const submitLedger=(form,action,p,after)=>submitRequest(form,'ledger_'+action,p,after);
  function formData(form){
    const values=Object.fromEntries(new FormData(form));
    return Object.fromEntries(Object.entries(values).filter(([,value])=>value!==''));
  }
  function configuredModels(modelKey=''){
    const positions=ledger().positions, configs=configById(), models=new Map(items().map(i=>[i.key,i]));
    const available=new Map();
    for(const p of positions){
      const amount=Math.max(0,Number(p.quantity)-Number(p.reserved));
      available.set(p.configuration_id,(available.get(p.configuration_id)||0)+amount);
    }
    return [...available].flatMap(([id,quantity])=>{
      const config=configs.get(id), model=models.get(config?.item_key);
      return model&&quantity>0&&(!modelKey||model.key===modelKey)?[{id,config,model,quantity}]:[];
    }).sort((a,b)=>modelCompare(a.model,b.model)||natural.compare(configLabel(a.config),configLabel(b.config)));
  }
  function configOptions(){
    const position=ledger().positions.find(p=>p.id===actionContext?.position);
    const configured=configuredModels(position?actionContext.model:'');
    return configured.map(({id,config,model,quantity})=>`<option value="${id}" ${position?.configuration_id===id?'selected':''}>
      ${esc(model.model)} · ${esc(configLabel(config))} · ${formatQty(quantity)} available</option>`).join('');
  }
  function reservationFields(edit){
    const reservation=edit&&ledger().reservations.find(row=>row.id===edit.reservation_id);
    const config=edit&&eventConfiguration(edit);
    const model=edit&&items().find(row=>row.key===edit.item_key);
    const identity=(name,label,value)=>edit?`<label>${label}<input readonly value="${esc(value)}" data-entry-color="auto"></label>`:
      `<label>${label}<select name="${name}" required></select></label>`;
    return `${edit?identity('date','Date',displayDate(edit.effective_on)):dateField()}
      ${identity('series','Series',seriesLabel(model?.family))}
      ${identity('model','Model',edit?.model)}
      ${identity('configuration_id','Configuration',config&&[config.variant,config.label].filter(Boolean).join(' — '))}
      <label>Available Quantity<input name="available" readonly value="${esc(edit?'—':'')}"></label>
      ${edit?`<label>Quantity<input name="quantity" readonly value="${esc(edit.quantity)}" data-entry-color="auto"></label>`:qtyField()}
      <label>Customer${customerPicker(edit?'stockEditCustomer':'stockReservationCustomer','customer_name',
        edit?edit.customer:sharedDispatch.customerName,edit?edit.customer_id:sharedDispatch.customerId,true)}</label>
      <label>PO No.<input name="po_no" value="${esc(reservation?.po_no)}"></label>
      <label>Serial No.<input name="serials" placeholder="Separate serials with commas" value="${esc(edit?.serials?.join(', '))}"></label>
      <label>Reason<input name="reason" value="${esc(edit?.reason)}"></label>
      <label>Reference / Quotation Number<input name="reference" value="${esc(edit?.reference)}"></label>
      <label>Remark<input name="remark" value="${esc(edit?.remark)}"></label>
      <div class="stock-wide"><button class="btn">${edit?'Save Changes':'Reserve Stock'}</button>
      ${edit?'<button type="button" class="btn secondary" data-cancel>Cancel</button>':''}</div>`;
  }
  function reservationsView(){
    const configs=configById(), models=new Map(items().map(i=>[i.key,i]));
    const reservations=ledger().reservations.filter(r=>!actionContext?.model||configs.get(r.configuration_id)?.item_key===actionContext.model);
    const position=ledger().positions.find(p=>p.id===actionContext?.position);
    const form=ledgerCap('reserve_stock')?`<details id="stockReservationFormPanel" data-stock-panel ${position?'open':panelOpen('stockReservationFormPanel')}><summary>Create reservation</summary>
      <form class="stock-inline-fields stock-reservation-form" id="stockReservationForm">
        ${reservationFields()}
      </form></details>`:'';
    const reservationSearch = '<input type="search" aria-label="Search Customer Name or Model" placeholder="Search Customer Name or Model">';
    const active = [], history = [];
    for (const r of reservations) {
        const model=models.get(configs.get(r.configuration_id)?.item_key);
        const remaining=r.released_at?0:Number(r.quantity)-Number(r.fulfilled);
        const status=r.released_at?'Cancelled':remaining<=0?'Fulfilled':r.fulfilled>0?'Partially fulfilled':'Open';
        const target=remaining>0?active:history;
        target.push(`<details class="stock-reservation" data-reservation="${r.id}" data-status="${status}"
          data-search="${esc([r.customer,stockAssignedName(r),model?.model].filter(Boolean).join(' '))}"><summary>${esc(model?.model||'Historical model')} ·
          ${esc(r.customer)} · ${formatQty(remaining)} open · ${status}</summary>
          <p>${esc(displayDate(r.reserved_on))} · ${formatQty(Number(r.quantity))} reserved · ${formatQty(Number(r.fulfilled))} delivered</p>
          <p>${r.po_no?'PO No.: '+esc(r.po_no)+' · ':''}${r.invoice_no?'Historical Invoice No.: '+esc(r.invoice_no)+' · ':''}${esc(r.reason)} · ${esc(r.reference)} · ${esc(r.remark)}</p>
          ${remaining>0&&ledgerCap('confirm_stock_out')?`<form class="stock-inline-fields stock-reservation-form" data-fulfill="${r.id}">
            ${qtyField(remaining).replace('name="quantity"','name="quantity" data-entry-color="required"')}
            ${dateField().replace('name="date"','name="date" data-entry-color="auto"')}
            <label>Invoice No.<input name="invoice_no" data-entry-color="shared"></label>
            <label>Delivery Reference<input name="reference" data-entry-color="optional"></label>
            <label>Serial No.<input name="serials" data-entry-color="optional" placeholder="Separate each serial number with a comma (,)"></label>
            <div class="stock-inline-footer"><button class="btn stock-reservation-confirm">Confirm Stock Out</button>
            ${ledgerCap('reserve_stock')?`<button class="btn stock-danger" form="release-${r.id}">Return to Available</button>`:''}</div></form>`:''}
          ${remaining>0&&ledgerCap('reserve_stock')?`<form id="release-${r.id}" data-release="${r.id}">${ledgerCap('confirm_stock_out')?'':'<button class="btn stock-danger">Return to Available</button>'}</form>`:''}
        </details>`);
    }
    return `<h2>Reservations</h2>
      ${actionContext?.model?'<button class="btn secondary" id="stockAllReservations">Show all reservations</button>':''}
      ${form}
      <section class="stock-reservations-group"><h3>Active Reservations</h3>${reservationSearch}
        ${active.join('')}<p data-reservations-empty hidden>No active reservations match.</p></section>
      <details class="stock-reservations-group"><summary>Reservation History</summary>
        ${reservationSearch}<select aria-label="Reservation status"><option>All</option><option>Fulfilled</option><option>Cancelled</option></select>
        ${history.join('')}<p data-reservations-empty hidden>No historical reservations match.</p></details>`;
  }
  function bindReservations(){
    for(const group of $('stockContent').querySelectorAll('.stock-reservations-group')){
      const input=group.querySelector('input[type=search]');
      const status=group.querySelector('select[aria-label="Reservation status"]');
      const filter=()=>{
        let count=0;
        for(const row of group.querySelectorAll('[data-reservation]')){
          row.hidden=!(textMatch(row.dataset.search,input.value)&&
            (!status||status.value==='All'||status.value===row.dataset.status));
          if(!row.hidden)count++;
        }
        group.querySelector('[data-reservations-empty]').hidden=count>0;
      };
      input.oninput=filter;
      if(status)status.onchange=filter;
      filter();
    }
    const clear=$('stockAllReservations');
    if(clear)clear.onclick=()=>{actionContext=null;render();};
    const form=$('stockReservationForm');
    if(form){
      const fields=form.elements, configured=configuredModels(),position=ledger().positions.find(p=>p.id===actionContext?.position),initial=configured.find(x=>x.id===position?.configuration_id)||configured.find(x=>x.model.key===actionContext?.model);
      const fill=(el,choices,placeholder,value)=>{el.replaceChildren(new Option(placeholder,''),...choices.map(([id,label])=>new Option(label,id)));if(choices.some(([id])=>id===value))el.value=value;else if(choices.length===1)el.value=choices[0][0];};
      const unique=(rows,fn,label)=>[...new Map(rows.map(x=>[fn(x),label(x)])).entries()];
      const updateAvailable=()=>{const x=configured.find(x=>x.id===fields.configuration_id.value);const scoped=position&&x?.id===position.configuration_id;const q=scoped?(currentBatches().find(p=>p.id===position.id)?.available||0):x?.quantity||0;fields.available.value=q;fields.quantity.max=q;};
      const updateConfigurations=value=>{fill(fields.configuration_id,orderConfigurations(configured.filter(x=>x.model.key===fields.model.value),fields.series.value,x=>x.config.variant).map(x=>[x.id,compactConfiguration(x.config)]),'Select configuration',value);updateAvailable();};
      const updateModels=(model,cfg)=>{fill(fields.model,unique(configured.filter(x=>x.model.family===fields.series.value),x=>x.model.key,x=>x.model.model),'Select model',model);updateConfigurations(cfg);bindModelPicker(fields.model);};
      fill(fields.series,orderSeries(unique(configured,x=>x.model.family,x=>seriesLabel(x.model.family)),x=>x[0]),'Select series',initial?.model.family);updateModels(initial?.model.key,initial?.id);
      fields.series.onchange=()=>updateModels();fields.model.onchange=()=>updateConfigurations();fields.configuration_id.onchange=updateAvailable;
      for(const n of ['date','series','model','configuration_id','available'])fields[n].dataset.entryColor='auto';
      fields.quantity.dataset.entryColor='required';
      for(const n of ['po_no','serials','reason','reference','remark'])fields[n].dataset.entryColor='optional';
      bindCustomerPicker(form.querySelector('[data-customer-picker]'));
      form.onsubmit=e=>{
        e.preventDefault();
        const p=formData(form);
        if(!stockV50118())return message('Apply the V5.01.18 database migration before saving this reservation.',true);
        if(!p.customer_id&&!p.customer_name?.trim())return message('Customer is required.',true);
        if(!(Number(p.quantity)>0)||Number(p.quantity)>Number(fields.available.value))return message('Quantity exceeds available reservable stock.',true);
        p.serials=serialValues(p.serials);
        if(p.serials.length&&p.serials.length!==Number(p.quantity))return message('Serial count must match quantity.',true);
        if(position?.configuration_id===p.configuration_id)p.position_id=position.id;
        delete p.series;delete p.model;delete p.available;
        submitLedger(form,'reserve',p,finishCheckAction);
      };
    }
    $('stockContent').querySelectorAll('[data-fulfill]').forEach(f=>f.onsubmit=e=>{
      e.preventDefault();
      const p=formData(f);
      submitLedger(f,'fulfill',{...p,reservation_id:f.dataset.fulfill,serials:serialValues(p.serials)});
    });
    $('stockContent').querySelectorAll('[data-release]').forEach(f=>f.onsubmit=e=>{
      e.preventDefault();
      if(window.confirm('Release the remaining reserved stock?'))submitLedger(f,'release',{reservation_id:f.dataset.release});
    });
  }

  const movementTypes={
    issue:'confirm_stock_out',receive:'receive_stock',reserve:'reserve_stock',return:'adjust_stock',write_off:'adjust_stock',
    transfer:'move_stock',adjust:'adjust_stock',cannibalise:'move_stock'
  };
  const movementSelect=(name,label,choices,value,placeholder='Select '+label.toLowerCase())=>
    `<label>${label}<select name="${name}" required><option value="">${placeholder}</option>${choices.map(([id,text])=>
      `<option value="${esc(id)}" ${value===id?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
  function movementInputs(form,action,initialPosition,prior,editing=null){
    const configs=configById(),models=new Map(items().map(i=>[i.key,i]));
    const locations=new Map(state.locations.map(x=>[x.id,x]));
    const batches=currentBatches().filter(b=>!b.location_id||!locations.get(b.location_id)?.retired).sort((a,b)=>
      (a.received_on||localDate(a.created_at)).localeCompare(b.received_on||localDate(b.created_at))||
      Number(!a.opening_id)-Number(!b.opening_id)||Date.parse(a.created_at)-Date.parse(b.created_at)||a.lot_id.localeCompare(b.lot_id)||a.id.localeCompare(b.id));
    const partMode=action==='cannibalise',forcedBatch=partMode||action==='adjust'||action==='receive';
    const sources=batches.filter(b=>b.id===initialPosition&&editing?true:action==='receive'?true:action==='adjust'?b.quantity>0:partMode?b.available>=1||b.incomplete>0:b.available>0);
    const initial=sources.find(b=>b.id===initialPosition);
    const initialModel=models.get(configs.get(initial?.configuration_id)?.item_key);
    const draft={automaticFields:initial?['series','model','configuration','source_location','position_id','batch_method','date']:['batch_method','date'],series:initialModel?.family||'',model:initialModel?.key||'',configuration:initial?.configuration_id||'',
      source_location:initial?(initial.location_id||'unassigned'):'',batch_method:forcedBatch?'manual':'fifo',
      position_id:initial?.id||'',date:today(),...sharedCustomerDraft(),invoice_no:sharedDispatch.invoice,...prior};
    if(forcedBatch)draft.batch_method='manual';
    if(draft.position_id&&!sources.some(b=>b.id===draft.position_id))draft.position_id='';
    if(draft.configuration&&!sources.some(b=>b.configuration_id===draft.configuration)){draft.configuration='';draft.source_location='';draft.position_id='';}
    if(!editing)movementDraft=draft;
    const modelKey=b=>configs.get(b.configuration_id)?.item_key;
    const sourceLoc=b=>b.location_id||'unassigned';
    const unique=(rows,key,label)=>[...new Map(rows.map(r=>[key(r),label(r)])).entries()];
    const returns=ledger().events.filter(e=>e.kind==='issue'&&!e.voided_at&&(e.quantity>e.returned||e.id===editing?.return_of));
    const candidates=()=>sources.filter(b=>b.configuration_id===draft.configuration&&sourceLoc(b)===draft.source_location);
    const chosen=()=>draft.batch_method==='manual'?candidates().filter(b=>b.id===draft.position_id):candidates();
    const replacementUnits=()=> (state.incomplete_units||[]).filter(u=>u.position_id===draft.position_id&&!u.closed_at);
    const activePart=()=> (state.parts||[]).find(p=>p.id===draft.part_id&&!p.retired);
    const selectedParts=()=> (state.parts||[]).filter(p=>(draft.part_ids||[]).includes(p.id));
    const update=()=>{
      const selected=chosen(), source=selected[0], part=activePart();
      const delivery=returns.find(e=>e.id===draft.movement_id);
      const existing=partMode&&draft.unit_id&&draft.unit_id!=='new';
      const replacement=partMode&&draft.cannibalise_mode==='replace';
      const qty=existing||replacement?1:Number(draft.quantity||0);
      const originalComplete=editing&&partMode&&prior.unit_id==='new'&&source?.id===initialPosition;
      const available=delivery?Number(delivery.quantity)-Number(delivery.returned):
        selected.reduce((n,b)=>n+Math.max(0,b.available),0)+(originalComplete?Number(editing.quantity):0);
      let remaining=qty;
      let tracked=!!delivery?.serials.length;
      for(const batch of selected){
        if((batch.serialised||(!stockV105()&&batch.serials?.length))&&(forcedBatch||remaining>0||!qty))tracked=true;
        remaining=Math.max(0,remaining-batch.available);
        if(qty&&!remaining&&!forcedBatch)break;
      }
      if(form.elements.available)form.elements.available.value=existing?'1 incomplete pump':formatQty(available);
      if(form.elements.quantity){
        form.elements.quantity.readOnly=!!existing||replacement;
        if(existing||replacement)form.elements.quantity.value='1';
        form.elements.quantity.max=['adjust','receive'].includes(action)?'':String(existing||replacement?1:partMode?Math.min(10000,Math.floor(available)):available);
      }
      form.elements.serials.closest('label').hidden=(!tracked&&!['receive','reserve','issue'].includes(action))||!!existing;
      form.elements.serials.disabled=form.elements.serials.closest('label').hidden;
      form.elements.serials.required=tracked&&!existing&&!['receive','reserve'].includes(action);
      form.elements.serials.dataset.entryColor=form.elements.serials.required?'required':'optional';
      const serialCount=serialValues(draft.serials).length;
      if(form.querySelector('[data-serial-count]'))form.querySelector('[data-serial-count]').textContent=serialCount+' of '+(qty||0)+' serial numbers entered';
      if(form.elements.part_quantity)form.elements.part_quantity.value=replacement?(part&&qty?qty*part.units_per_pump:''):selectedParts().map(p=>p.label+' × '+formatQty(qty*p.units_per_pump)).join(', ');
      let preview='';
      if(action==='transfer'&&source&&draft.location_id&&qty>0&&qty<=available){
        const physical=id=>batches.filter(b=>b.configuration_id===source.configuration_id&&b.location_id===id)
          .reduce((n,b)=>n+(b.total??Number(b.quantity)),0);
        const from=physical(source.location_id),to=physical(draft.location_id);
        const total=batches.filter(b=>b.configuration_id===source.configuration_id).reduce((n,b)=>n+(b.total??Number(b.quantity)),0);
        preview=`${locationLabel(source.location_id)} ${formatQty(from)} → ${formatQty(from-qty)}. ${locationLabel(draft.location_id)} ${formatQty(to)} → ${formatQty(to+qty)}. Total for this configuration stays ${formatQty(total)}.`;
      }else if(replacement&&source&&part&&qty>0&&qty<=available){
        preview='Replace a verified compatible spare on one complete pump. Total, Not Complete and On Hand remain unchanged; the original lot is subdivided by configuration.';
      }else if(partMode&&source&&selectedParts().length&&qty>0&&(existing||qty<=available)){
        const modelBatches=batches.filter(b=>modelKey(b)===draft.model);
        const total=modelBatches.reduce((n,b)=>n+(b.total??Number(b.quantity)),0), incomplete=modelBatches.reduce((n,b)=>n+b.incomplete,0);
        const ready=modelBatches.reduce((n,b)=>n+b.available,0), delta=existing?0:qty;
        preview=`Total ${formatQty(total)} · Not Complete ${formatQty(incomplete)} → ${formatQty(incomplete+delta)} · On Hand ${formatQty(ready)} → ${formatQty(ready-delta)}.`;
      }else if(source&&qty>0&&action==='receive'){
        preview=`Receive ${formatQty(qty)} into a new batch. Reference batch ${source.batch_no||'—'} remains unchanged.`;
      }else if(source&&qty>0&&(action==='adjust'||qty<=available)){
        const delta=['adjust','receive'].includes(action)?qty:-qty;
        preview=`Available in selected source ${formatQty(available)} → ${formatQty(available+delta)}.`;
      }else if(delivery&&qty>0&&qty<=available)preview=`Unreturned delivery ${formatQty(available)} → ${formatQty(available-qty)}. Destination receives ${formatQty(qty)}.`;
      form.querySelector('output').textContent=preview;
    };
    const draw=()=>{
      const bySeries=sources.filter(b=>models.get(modelKey(b))?.family===draft.series);
      const byModel=bySeries.filter(b=>modelKey(b)===draft.model);
      const byConfig=byModel.filter(b=>b.configuration_id===draft.configuration);
      const selected=chosen(), source=selected[0], part=activePart(), existing=draft.unit_id&&draft.unit_id!=='new';
      const cfg=configs.get(draft.configuration);
      const replacement=partMode&&draft.cannibalise_mode==='replace';
      const related=state.groups.filter(g=>cfg&&belongs(g,cfg.item_key)&&g.kind==='normal'&&!g.retired);
      const eligibleParts=(state.parts||[]).filter(p=>!p.retired&&p.series_key===draft.series
        &&!partRows().some(m=>m.unit_id===draft.unit_id&&m.part_id===p.id&&!m.restored_event&&(!editing||m.removed_event!==editing.id)));
      const choices=related.flatMap(g=>options(g).filter(o=>o.id!==cfg.selections[g.id]).map(o=>
        [g.id+':'+o.id,(g.series_key?(cfg.selections[g.id]?.includes(o.id)?'Remove · ':'Add · '):g.label+' · ')+o.label]));
      const linkedNormal=related.filter(g=>part?.group_ids?.includes(g.id));
      const fromChoices=linkedNormal.flatMap(g=>options(g).filter(o=>[cfg?.selections?.[g.id]].flat().includes(o.id)).map(o=>[o.id,o.label]));
      const fromGroup=linkedNormal.find(g=>options(g).some(o=>o.id===draft.old_option));
      const toChoices=fromGroup?options(fromGroup).filter(o=>![cfg?.selections?.[fromGroup.id]].flat().includes(o.id)).map(o=>[o.id,o.label]):[];
      const newSpecs=fromGroup&&draft.new_option?{...partSpecs(part,cfg),[fromGroup.id]:[...(cfg.selections[fromGroup.id]||[]).filter(v=>v!==draft.old_option),draft.new_option].sort()}:null;
      const spareAvailable=m=>Number(m.spare_available||0)+(editing&&m.id===prior?.spare_source?Number(part?.units_per_pump||0):0);
      const spares=newSpecs?partRows().filter(m=>m.part_id===part.id&&spareAvailable(m)>=part.units_per_pump&&sameSpecs(m.specifications,newSpecs)&&configs.get(unitById(m.unit_id)?.configuration_id)?.item_key===draft.model):[];
      const batchChoices=candidates().map(b=>[b.id,b.batch_no||'Batch number migration required']);
      form.innerHTML=`${action==='return'?movementSelect('movement_id','Original delivery',returns.map(e=>[e.id,`${e.reference} · ${displayModel(models.get(e.item_key)?.family,e.model)} · ${e.quantity-e.returned} unreturned`]),draft.movement_id):
        movementSelect('series','Series',orderSeries(unique(sources,b=>models.get(modelKey(b))?.family,b=>seriesLabel(models.get(modelKey(b))?.family)).filter(([id])=>id),x=>x[0]),draft.series)
        +movementSelect('model','Model',unique(bySeries,modelKey,b=>models.get(modelKey(b)).model),draft.model)
        +movementSelect('configuration','Configuration',orderConfigurations(unique(byModel,b=>b.configuration_id,b=>compactConfiguration(configs.get(b.configuration_id))),draft.series,x=>configs.get(x[0])?.variant),draft.configuration)
        +movementSelect('source_location',action==='receive'?'Reference Batch Location':'Source Location',unique(byConfig,sourceLoc,b=>locationLabel(b.location_id)),draft.source_location)
        +(action==='receive'?movementSelect('batch_method','Batch Selection Method',[['manual','Selected Batch']],draft.batch_method):!forcedBatch&&stockV105()&&action!=='return'?movementSelect('batch_method','Batch Selection Method',[['fifo','FIFO'],['manual','Selected Batch']],draft.batch_method):'')
        +(draft.batch_method==='manual'?movementSelect('position_id','Selected Batch',batchChoices,draft.position_id):'')}
         ${partMode?movementSelect('cannibalise_mode','Cannibalise method',[['remove','Remove component'],['replace','Replace Normal option using spare stock']],draft.cannibalise_mode||'remove'):''}
        ${partMode&&!replacement?movementSelect('unit_id','Pump Selection',[['new','Complete pump(s)'],...replacementUnits().map(u=>[u.id,'Incomplete pump · '+unitLabel(u)])],draft.unit_id||'new'):''}
        
        <label>Batch Date<input name="batch_date" readonly value="${esc(displayDate(source?.received_on||source?.created_at))}"></label>
        <label>Available Quantity<input name="available" readonly></label>
         ${['transfer','return','receive'].includes(action)?movementSelect('location_id','Destination Location',
          state.locations.filter(l=>!l.retired&&(action!=='transfer'||source?.location_id!==l.id)).map(l=>[l.id,l.label]),draft.location_id||(action==='receive'?source?.location_id:'')):''}
        ${action==='reconfigure'?movementSelect('choice','Change one Normal Group option',choices,draft.choice):''}
        ${partMode?`${state.can_cost?`<label>Original Landed Unit Cost (RM)<input readonly value="${esc(source?.cost??'—')}"></label>`:''}
          ${replacement?movementSelect('part_id','Part to replace',eligibleParts.map(p=>[p.id,p.label]),draft.part_id):
            `<div class="stock-parts-label">Parts Removed</div><fieldset aria-label="Parts Removed">${eligibleParts.map(p=>
              `<label><input type="checkbox" data-component-id="${esc(p.id)}" ${(draft.part_ids||[]).includes(p.id)?'checked':''}>
                ${esc(p.label)}${cfg?' · '+esc(specNames(partSpecs(p,cfg))):''}</label>`).join('')||'No eligible components'}</fieldset>`}
          ${replacement?`<label>Applicable Part Specifications<textarea readonly rows="2">${esc(part?specNames(partSpecs(part,cfg)):'')}</textarea></label>`:''}`:''}
        ${replacement?movementSelect('old_option','Current Normal option',fromChoices,draft.old_option)+movementSelect('new_option','Replacement Normal option',toChoices,draft.new_option)+movementSelect('spare_source','Recorded compatible spare',spares.map(m=>[m.id,m.part_label+' · '+specNames(m.specifications)+' · '+formatQty(spareAvailable(m))+' available']),draft.spare_source):''}
        <label>${partMode?'Pump Quantity Affected':action==='transfer'?'Transfer Quantity':'Quantity'}
          <input type="number" name="quantity" min="${partMode?1:0}" step="${partMode?1:'any'}" required value="${esc(existing||replacement?1:draft.quantity)}"></label>
        ${partMode?`<label>Part Quantity Removed<input name="part_quantity" readonly></label>
          ${replacement?'':movementSelect('purpose','Purpose',Object.entries(partPurpose),draft.purpose)}`:''}
        <label>Date<input type="date" name="date" required value="${esc(draft.date)}"></label>
        ${action==='receive'?`<label>Supplier<select name="supplier_id" required><option value="">Select supplier</option>${state.suppliers.filter(s=>!s.retired).map(s=>`<option value="${s.id}" ${(draft.supplier_id||source?.supplier_id)===s.id?'selected':''}>${esc(s.label)}</option>`).join('')}</select></label>${state.can_cost?`<label>Landed Unit Cost (RM)<input name="unit_cost_myr" type="number" min="0" step="any" value="${esc(draft.unit_cost_myr??source?.cost??'')}"></label>`:''}`:''}
        ${['receive','reserve','issue','cannibalise'].includes(action)?`<label>Customer${customerPicker('stockMovementCustomer','customer_name',draft.customer_name||draft.customer_query,draft.customer_id,action==='reserve')}</label>
          ${action==='reserve'? `<label>PO No.<input name="po_no" value="${esc(draft.po_no)}"></label>`:`<label>Invoice No.${invoicePicker('stockMovementInvoice',draft.invoice_no)}</label>`}`:''}
        <label>Serial No.<textarea name="serials" placeholder="Separate each serial number with a comma (,).">${esc(draft.serials)}</textarea><small data-serial-count></small></label>
        <label>Reason<input name="reason" ${['write_off','return','adjust'].includes(action)?'required':''} value="${esc(draft.reason)}"></label>
        <label>Reference<input name="reference" ${action==='return'?'required':''} value="${esc(draft.reference)}"></label>
        <label>Remark<input name="remark" value="${esc(draft.remark)}"></label>
        <output class="stock-inline-footer" aria-live="polite"></output>
        <div class="stock-inline-footer"><button class="btn">${editing?'Save Changes':'Save '+esc(actionLabels[action])}</button>${editing?' <button class="btn secondary" type="button" data-cancel>Cancel</button>':''}</div>`;
      if(form.querySelector('[data-customer-picker]'))bindCustomerPicker(form.querySelector('[data-customer-picker]'),(id,name)=>{draft.customer_id=id;draft.customer_name=name;});
      if(form.elements.invoice_no)bindInvoicePicker(form.elements.invoice_no,value=>draft.invoice_no=value);
      if(form.elements.model)bindModelPicker(form.elements.model);
      update();
      for(const control of form.querySelectorAll('select,input,textarea')){
        const auto=control.readOnly||(draft.automaticFields.includes(control.name)&&!!control.value);
        control.dataset.entryColor=['customer_name','customer_id','customer_query','invoice_no'].includes(control.name)?'shared':control.closest('.stock-model-picker')?'auto':auto?'auto':control.required?'required':'optional';
      }
    };
    const dependent=['series','model','configuration','source_location','batch_method','position_id','unit_id','part_id'];
    form.oninput=e=>{if(e.target.name)draft[e.target.name]=e.target.value;if(['quantity','serials'].includes(e.target.name))update();};
    form.onchange=e=>{
      if(e.target.dataset.componentId){
        draft.part_ids=[...form.querySelectorAll('[data-component-id]:checked')].map(input=>input.dataset.componentId);
        update();return;
      }
      const name=e.target.name;
      if(!name)return;
      draft[name]=e.target.value;
      draft.automaticFields=draft.automaticFields.filter(field=>field!==name);
      if(['cannibalise_mode','old_option','new_option','spare_source'].includes(name)){if(name==='cannibalise_mode'){delete draft.unit_id;delete draft.old_option;delete draft.new_option;delete draft.spare_source;}if(name==='old_option'){delete draft.new_option;delete draft.spare_source;}if(name==='new_option')delete draft.spare_source;draw();return;}
      
      if(dependent.includes(name)||name==='movement_id'){
        if(name!=='part_id')delete draft.part_ids;
        for(const field of dependent.slice(dependent.indexOf(name)+1)){
          if(field!=='batch_method')delete draft[field];
        }
        if(name!=='part_id')delete draft.serials;
        if(name==='batch_method'&&draft.batch_method==='manual'&&initial&&candidates().some(b=>b.id===initial.id))draft.position_id=initial.id;
        if(name==='source_location')delete draft.location_id;
        if(action==='receive'&&['series','model','configuration','source_location','position_id'].includes(name)){delete draft.location_id;delete draft.supplier_id;delete draft.unit_cost_myr;}
        draw();
        form.elements[name]?.focus();
      }else{update();if(e.target.dataset.entryColor!=='shared')e.target.dataset.entryColor=e.target.readOnly?'auto':e.target.required?'required':'optional';}
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const p=formData(form), source=chosen()[0];
      if(action!=='return'&&!source)return message('Select eligible source stock.',true);
      if(source){
        p.position_id=source.id;
        p.source_configuration=source.configuration_id;
        p.source_location=source.location_id;
      }
      if(p.choice){[p.group_id,p.option_id]=p.choice.split(':');delete p.choice;}
      if(partMode){
        if(draft.cannibalise_mode==='replace')p.part_revision=activePart()?.revision;
        else {
          p.parts=selectedParts().map(part=>({part_id:part.id,part_revision:part.revision,part_quantity:Number(p.quantity)*part.units_per_pump}));
          if(!p.parts.length)return message('Select at least one component to remove.',true);
          delete p.part_quantity;
        }
        p.unit_id=p.unit_id==='new'?null:p.unit_id;
      }
      delete p.available;delete p.display_label;delete p.batch_date;delete p.series;delete p.model;delete p.configuration;delete p.customer_query;
      p.serials=serialValues(p.serials);
      if(action!=='issue'&&new Set(p.serials.map(x=>x.toLowerCase())).size!==p.serials.length)return message('Serial numbers must be unique for this movement type.',true);
      if(p.serials.length&&p.serials.length!==Number(p.quantity))return message('Serial number count must match quantity.',true);
      if(action==='receive'){
        const cfg=configs.get(source.configuration_id),loc=p.location_id||source.location_id;
        if(!loc)return message('Assign a destination location before receiving stock.',true);
        const payload={family:models.get(cfg.item_key).family,supplier_id:p.supplier_id,date:p.date,reason:p.reason||'',reference:p.reference||'',customer_id:p.customer_id,customer_name:p.customer_name,invoice_no:p.invoice_no,
          shared_variant:cfg.variant||'',rows:[{item_key:cfg.item_key,location_id:loc,quantity:p.quantity,unit_cost_myr:p.unit_cost_myr||null,variant:cfg.variant||'',selections:cfg.selections,serials:p.serials,remark:p.remark||''}]};
        return submitLedger(form,'receive',payload,finishCheckAction);
      }
      if(action==='reserve'){
        if(!p.customer_id&&!p.customer_name?.trim())return message('Customer is required.',true);
        p.configuration_id=source.configuration_id;
      }
      if(partMode&&draft.cannibalise_mode==='replace'){p.quantity=1;return submitLedger(form,'replace_normal',p,finishCheckAction);}
      submitLedger(form,action,p,finishCheckAction);
    };
    draw();
    if(editing&&partMode){
      const panel=$('stockMovementEditPanel');
      panel.onclick=event=>{
        if(event.target.closest('[data-cancel]')){panel.hidden=true;panel.replaceChildren();}
      };
      form.onsubmit=event=>{
        event.preventDefault();
        const p=Object.fromEntries(new FormData(form)),source=chosen()[0];
        const previousParts=[...(prior.part_ids||[])].sort().join(',');
        const partList=selectedParts();
        const serials=serialValues(p.serials);
        const replacement=p.cannibalise_mode==='replace';
        const physicalChange=source?.id!==initialPosition||p.cannibalise_mode!==prior.cannibalise_mode||
          (replacement?['part_id','old_option','new_option','spare_source','date'].some(name=>p[name]!==prior[name]):
            (p.unit_id||'new')!==prior.unit_id||partList.map(part=>part.id).sort().join(',')!==previousParts)||
          Number(p.quantity)!==Number(editing.quantity)||
          (Object.hasOwn(p,'serials')&&JSON.stringify(serials)!==JSON.stringify(editing.serials||[]));
        const payload={event_id:editing.id,revision:editing.edit_revision||0};
        for(const field of ['customer_name','customer_id','invoice_no','reason','reference','remark','date','purpose']){
          const previous=field==='customer_name'?editing.customer:field==='date'?editing.effective_on:field==='purpose'?prior.purpose:editing[field];
          if(Object.hasOwn(p,field)&&p[field]!==String(previous??''))payload[field]=p[field];
        }
        if(physicalChange){
          if(!source||(!replacement&&!partList.length))return message('Select a batch and at least one component.',true);
          Object.assign(payload,{position_id:source.id,source_configuration:source.configuration_id,source_location:source.location_id,
            quantity:p.quantity,unit_id:!p.unit_id||p.unit_id==='new'?null:p.unit_id,serials,cannibalise_mode:p.cannibalise_mode});
          if(replacement)Object.assign(payload,{part_id:p.part_id,part_revision:activePart()?.revision,
            old_option:p.old_option,new_option:p.new_option,spare_source:p.spare_source});
          else payload.parts=partList.map(part=>({part_id:part.id,part_revision:part.revision,part_quantity:Number(p.quantity)*part.units_per_pump}));
        }
        submitRequest(form,'correct_component_removal',payload);
      };
      return;
    }
    if(editing){
      const destination=ledger().positions.find(p=>p.id===editing.destination_id);
      const destinationEditable=['receive','return','transfer'].includes(action)&&destination;
      const quantityEditable=destinationEditable||['issue','write_off'].includes(action);
      const editable=new Set(['customer_name','customer_id','customer_query','invoice_no','serials','reason','reference','remark']);
      if(destinationEditable)editable.add('location_id');
      if(quantityEditable)editable.add('quantity');
      for(const field of form.querySelectorAll('input,select,textarea')){
        if(!editable.has(field.name)){
          if(field.matches('input:not([type=date],[type=checkbox]),textarea'))field.readOnly=true;
          else field.disabled=true;
        }
      }
      for(const picker of form.querySelectorAll('.stock-model-picker, [data-location-picker]')){
        if(![...picker.querySelectorAll('input,select')].some(control=>editable.has(control.name))){
          for(const button of picker.querySelectorAll('button'))button.disabled=true;
        }
      }
      bindLocationPickers(form);
      if(form.elements.reason)form.elements.reason.required=false;
      if(form.elements.reference)form.elements.reference.required=false;
      form.elements.quantity.readOnly=!quantityEditable;
      form.elements.quantity.value=editing.quantity;
      form.elements.quantity.removeAttribute('max');
      form.elements.serials.closest('label').hidden=false;
      form.elements.serials.disabled=false;
      form.elements.serials.required=false;
      form.oninput=null;
      form.onchange=null;
      form.querySelector('output').textContent='';
      bindMovementEditSubmit(form,editing,destinationEditable,quantityEditable,destination);
    }
  }
  function eventConfiguration(e){
    return {variant:e.configuration_snapshot??'',label:e.label_snapshot??''};
  }
  const operatorName=e=>e.operator_name||'Unknown operator';
  const spareMovementLabel=e=>({receive:'Spare Stock In',sale:'Spare Part Sale',adjust:'Spare Stock Adjustment',repair:'Spare Repair'})[e.movement_type]||'Spare Movement';
  function spareMovementDetail(e){
    const spec=savedSpecNames(e)||specNames(e.specifications)||'All applicable pumps';
    return `<details class="stock-movement-detail"><summary>${esc(e.part_label)} · ${esc(e.quantity_before)} → ${esc(e.quantity_after)}</summary>
      <p>Specification: ${esc(spec)}</p><p>Source batch: ${esc(e.source_batch_no)} · ${esc(e.batch_id||e.retained_id)} · ${esc(locationLabel(e.location_id))}</p>
      ${e.destination_unit_id?`<p>Destination batch: ${esc(batchNo(e.destination_lot_id))} · Incomplete unit ${esc(e.destination_unit_id)} · ${esc(locationLabel(e.destination_location_id))}</p>`:''}
      ${Object.hasOwn(e,'unit_cost_myr')?`<p>Unit cost (RM): ${esc(e.unit_cost_myr??'Not recorded')}</p>`:''}
      <p>${esc(e.reason)} · ${esc(e.remark)}</p><p>Recorded ${esc(displayTimestamp(e.recorded_at))} · ${esc(operatorName(e))} · ${esc(e.actor)}</p></details>`;
  }
  function movementResults(){
    const events=ledger().events.filter(e=>!e.voided_at&&!e.reverses_void_id&&matchesPeriod(e.effective_on,movementFilter)).sort((a,b)=>b.effective_on.localeCompare(a.effective_on)||b.recorded_at.localeCompare(a.recorded_at));
    const rows=events.map(e=>{
      const cfg=eventConfiguration(e);
      const edit=ledgerCap(movementEditPermission[e.kind])?`<button class="btn secondary" type="button" data-edit-movement="${esc(e.id)}">Edit</button>`:'';
      const details=`<details class="stock-movement-detail"><summary>${esc(actionLabels[e.kind]||e.kind)}</summary><p>Recorded ${esc(displayTimestamp(e.recorded_at))} · Operator ID ${esc(e.actor)}</p>${edit}</details>`;
      const fields=[displayModel(String(e.item_key||'').split(':')[0],e.model),cfg.variant,cfg.label,formatQty(Number(e.quantity)),e.source_location||'',e.destination_location||'',e.customer,e.invoice_no,(e.serials||[]).join(', '),e.reason,e.reference,e.remark,operatorName(e)];
      return `<tr><td>${esc(displayDate(e.effective_on))}</td><td>${details}</td>${fields.map((value,i)=>`<td class="${i===2?'stock-log-label':i===3?'stock-log-qty':''}">${esc(value)}</td>`).join('')}</tr>`;
    });
    const spares=(state.spare_movements||[]).filter(e=>matchesPeriod(e.effective_on,movementFilter)).map(e=>{
      const model=item(e.item_key);
      return `<tr><td>${esc(displayDate(e.effective_on))}</td><td>${esc(spareMovementLabel(e))}</td><td>${esc(model?.model||e.item_key)}</td>
        <td>${esc(e.part_label)}</td><td>${esc(e.source_batch_no)}</td><td>${esc(e.quantity)}</td><td>${spareMovementDetail(e)}</td></tr>`;
    });
    return `<div class="stock-log-top" aria-label="Scroll stock movement log" tabindex="0"><div></div></div><div class="stock-log-bottom">${stockTable(['Date','Type','Model','Configuration','Label','Qty','From','To','Customer','Invoice No.','Serial No.','Reason','Reference','Remark','Operator'],rows,'No stock movements match this period.')}</div>
      ${spareV50117()?`<h3>Separate Spare Stock Movements</h3>${stockTable(['Date','Type','Model','Component','Batch','Qty','Details'],spares,'No spare stock movements match this period.')}`:''}`;
  }
  function bindMovementScroll(){
    const root=$('stockMovementResults'),top=root?.querySelector('.stock-log-top'),bottom=root?.querySelector('.stock-log-bottom .stock-scroll');
    if(!top||!bottom)return;
    root.onclick=event=>{
      const id=event.target.closest('[data-edit-movement]')?.dataset.editMovement;
      if(id)openMovementEdit(ledger().events.find(e=>e.id===id));
    };
    const measure=()=>top.firstElementChild.style.width=bottom.scrollWidth+'px';
    measure();top.onscroll=()=>{if(bottom.scrollLeft!==top.scrollLeft)bottom.scrollLeft=top.scrollLeft;};
    bottom.onscroll=()=>{if(top.scrollLeft!==bottom.scrollLeft)top.scrollLeft=bottom.scrollLeft;};
    if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>{if(!top.isConnected){observer.disconnect();return;}measure();});observer.observe(bottom);}
  }
  const movementEditPermission={receive:'receive_stock',issue:'confirm_stock_out',reserve:'reserve_stock',
    write_off:'adjust_stock',return:'adjust_stock',supplier_return:'adjust_stock',transfer:'move_stock',cannibalise:'move_stock'};
  const spareEditPermission={receive:'receive_stock',sale:'confirm_stock_out',adjust:'adjust_stock',repair:'move_stock'};
  const replacementRecord=e=>e?.kind==='reconfigure'&&partRows().find(part=>
    part.removed_event===e.id&&part.restored_event===e.id&&part.spare_source);
  const editPermission=e=>replacementRecord(e)?'move_stock':movementEditPermission[e?.kind];
  function openSpareEdit(e){
    if(tab!=='history'||!e||!ledgerCap(spareEditPermission[e.movement_type]))return;
    const panel=$('stockMovementEditPanel'),batch=state.spare_batches?.find(b=>b.id===e.batch_id);
    const receiving=e.movement_type==='receive'&&batch;
    const optionList=(records,id)=>records.filter(r=>!r.retired||r.id===id).map(r=>[r.id,r.label]);
    panel.hidden=false;
    panel.innerHTML=`<h3>Edit ${esc(spareMovementLabel(e))}</h3><form class="stock-inline-fields stock-spare-form">
      <label>Series<input readonly value="${esc(seriesLabel(item(e.item_key)?.family))}"></label>
      <label>Model<input readonly value="${esc(item(e.item_key)?.model||e.item_key)}"></label>
      <label>Critical Group<input readonly value="${esc(e.part_label)}"></label>
      <label>Specification / Material<input readonly value="${esc(specNames(e.specifications)||'All applicable pumps')}"></label>
      ${receiving?movementSelect('supplier_id','Supplier',optionList(state.suppliers,batch.supplier_id),batch.supplier_id)
        +movementSelect('location_id','Location',optionList(state.locations,batch.location_id),batch.location_id):
        `<label>Location<input readonly value="${esc(locationLabel(e.location_id))}"></label>`}
      <label>Date<input name="date" type="date" required value="${esc(e.effective_on)}" ${receiving?'':'readonly'} data-entry-color="auto"></label>
      <label>Reason<input name="reason" required value="${esc(e.reason)}"></label>
      <label>Quantity<input name="quantity" type="number" min="1" step="1" required value="${esc(e.quantity)}" ${receiving?'':'readonly'} data-entry-color="required"></label>
      ${receiving&&state.can_cost?`<label>Unit Cost (RM)<input name="unit_cost_myr" type="number" min="0" step="any" value="${esc(e.unit_cost_myr)}"></label>`:''}
      <label>Remark<input name="remark" value="${esc(e.remark)}" data-entry-color="optional"></label>
      <div class="stock-inline-footer"><button class="btn">Save Changes</button>
        <button type="button" class="btn secondary" data-cancel>Cancel</button></div>
      </form>`;
    panel.querySelector('[data-cancel]').onclick=()=>{panel.hidden=true;panel.replaceChildren();};
    const form=panel.querySelector('form'),initial=Object.fromEntries(new FormData(form));
    form.onsubmit=event=>{
      event.preventDefault();
      const changed=Object.fromEntries([...new FormData(form)].filter(([name,value])=>value!==initial[name]));
      if(Object.keys(changed).length)submitRequest(form,'edit_spare_movement',{...changed,event_id:e.id,revision:e.edit_revision||0});
    };
    panel.scrollIntoView({block:'start'});
  }
  function openMovementEdit(e){
    if(tab!=='history'||!e||e.voided_at||e.reverses_void_id||!ledgerCap(editPermission(e)))return;
    const panel=$('stockMovementEditPanel');
    const pos=ledger().positions.find(p=>p.id===e.destination_id);
    const destinationEditable=['receive','return','transfer'].includes(e.kind)&&pos;
    const quantityEditable=destinationEditable||['issue','write_off'].includes(e.kind);
    const cfg=eventConfiguration(e);
    panel.hidden=false;
    if(e.kind==='reserve'){
      panel.innerHTML=`<h3>Edit Reservation</h3><form class="stock-inline-fields stock-reservation-form">${reservationFields(e)}</form>`;
      const form=panel.querySelector('form');
      bindCustomerPicker(form.querySelector('[data-customer-picker]'));
      bindMovementEditSubmit(form,e,false,false,null);
      panel.scrollIntoView({block:'start'});
      return;
    }
    const replacement=replacementRecord(e);
    if(replacement||['receive','issue','transfer','return','cannibalise','write_off','supplier_return'].includes(e.kind)){
      let origin=e.source_id||e.destination_id;
      if(e.kind==='return')origin=ledger().events.find(event=>event.id===e.return_of)?.source_id||origin;
      const source=currentBatches().find(batch=>batch.id===origin);
      if(source){
        const parts=partRows().filter(part=>part.removed_event===e.id);
        const previousUnit=parts.length&&partRows().some(part=>part.unit_id===parts[0].unit_id&&part.removed_event!==e.id)?
          parts[0].unit_id:'new';
        const sourceLot=ledger().lots.find(lot=>lot.id===source.lot_id);
        const action=replacement?'cannibalise':e.kind,label=replacement?'Cannibalise Stock · Normal option replacement':actionLabels[action];
        const replacementFields={};
        if(replacement){
          const sourceConfig=configById().get(source.configuration_id),destinationConfig=configById().get(pos?.configuration_id);
          const definition=(state.parts||[]).find(part=>part.id===replacement.part_id);
          for(const group of definition?.group_ids||[]){
            const before=[sourceConfig?.selections?.[group]].flat().filter(Boolean),after=[destinationConfig?.selections?.[group]].flat().filter(Boolean);
            const old=before.find(id=>!after.includes(id)),next=after.find(id=>!before.includes(id));
            if(old&&next)Object.assign(replacementFields,{old_option:old,new_option:next});
          }
          Object.assign(replacementFields,{part_id:replacement.part_id,spare_source:replacement.spare_source});
        }
        panel.innerHTML=`<h3>Edit ${esc(label)}</h3><div class="stock-inline-fields stock-movement-type"><label>Movement Type<input readonly value="${esc(label)}"></label></div><form class="stock-inline-fields stock-movement-form"></form>`;
        movementInputs(panel.querySelector('form'),action,origin,{
          batch_method:'manual', movement_id:e.return_of, location_id:pos?.location_id,
          quantity:e.quantity, date:e.effective_on, supplier_id:sourceLot?.supplier_id,
          customer_name:e.customer||'', customer_id:e.customer_id||'', invoice_no:e.invoice_no||'',
          serials:(e.serials||[]).join(', '), reason:e.reason, reference:e.reference, remark:e.remark,
          part_ids:[...new Set(parts.map(part=>part.part_id))], purpose:parts[0]?.purpose, unit_id:previousUnit,
          cannibalise_mode:replacement?'replace':'remove',...replacementFields
        },e);
        panel.scrollIntoView({block:'start'});
        return;
      }
    }
    panel.innerHTML=`<h3>Edit ${esc(actionLabels[e.kind]||e.kind)}</h3><form class="stock-inline-fields">
      <label>Model<input readonly value="${esc(e.model)}"></label>
      <label>Configuration<input readonly value="${esc([cfg.variant,cfg.label].filter(Boolean).join(' — '))}"></label>
      <label>Date<input readonly value="${esc(displayDate(e.effective_on))}"></label>
      <label>Quantity<input type="number" name="quantity" min="0.000001" step="any" ${quantityEditable?'required':'readonly'} value="${esc(e.quantity)}"></label>
      <label>From<input readonly value="${esc(e.source_location)}"></label>
      ${destinationEditable?movementSelect('location_id','Destination Location',state.locations.filter(l=>!l.retired).map(l=>[l.id,l.label]),pos.location_id)
        :`<label>To<input readonly value="${esc(e.destination_location)}"></label>`}
      <label>Customer${customerPicker('stockEditCustomer','customer_name',e.customer,e.customer_id,false)}</label>
      <label>Invoice No.${invoicePicker('stockEditInvoice',e.invoice_no)}</label>
      <label>Serial No.<textarea name="serials">${esc((e.serials||[]).join(', '))}</textarea></label>
      <label>Reason<input name="reason" value="${esc(e.reason)}"></label>
      <label>Reference<input name="reference" value="${esc(e.reference)}"></label>
      <label>Remark<input name="remark" value="${esc(e.remark)}"></label>
      <div class="stock-inline-footer"><button class="btn">Save Changes</button>
        <button type="button" class="btn secondary" data-cancel>Cancel</button></div>
    </form>`;
    const form=panel.querySelector('form');
    bindCustomerPicker(form.querySelector('[data-customer-picker]'));
    bindInvoicePicker(form.elements.invoice_no,()=>{});
    bindLocationPickers(form);
    bindMovementEditSubmit(form,e,destinationEditable,quantityEditable,pos);
    panel.scrollIntoView({block:'start'});
  }
  function bindMovementEditSubmit(form,e,destinationEditable,quantityEditable,pos){
    const panel=$('stockMovementEditPanel');
    const cancel=panel.querySelector('[data-cancel]');
    cancel.onclick=()=>{panel.hidden=true;panel.replaceChildren();};
    if(['receive','issue','transfer','reserve'].includes(e.kind)&&
      window.KeySuitePermissions?.level('delete_stock_movement')==='full'){
      const button=document.createElement('button');
      button.type='button';
      button.className='btn stock-danger';
      button.textContent='Hold 3s to Delete';
      cancel.after(button);
      hold(button,3,()=>{
        if(!button.isConnected||tab!=='history'||busy)return;
        const cfg=eventConfiguration(e);
        const details=[
          'Void this stock movement and reverse its stock effect?',
          actionLabels[e.kind]||e.kind,
          'Model: '+e.model,
          'Configuration: '+([cfg.variant,cfg.label].filter(Boolean).join(' — ')||'—'),
          'Quantity: '+formatQty(Number(e.quantity)),
          'Customer: '+(stockCustomerName(e)||'—'),
          'Date: '+displayDate(e.effective_on)
        ];
        if(window.confirm(details.join('\n'))){
          submitRequest(form,'void_movement',{event_id:e.id,revision:e.edit_revision||0},()=>{
            panel.hidden=true;
            panel.replaceChildren();
          });
        }
      });
    }
    form.onsubmit=event=>{
      event.preventDefault();
      const values=Object.fromEntries(new FormData(form));
      for(const name of Object.keys(values))if(!['quantity','location_id','customer_name','customer_id','invoice_no','serials','reason','reference','remark','po_no'].includes(name))delete values[name];
      if(values.customer_name===(e.customer||'')&&values.customer_id===(e.customer_id||'')){
        delete values.customer_name;delete values.customer_id;
      }
      for(const field of ['invoice_no','reason','reference','remark']){
        if(values[field]===(e[field]||''))delete values[field];
      }
      if(!destinationEditable||values.location_id===pos.location_id)delete values.location_id;
      if(!quantityEditable||Number(values.quantity)===Number(e.quantity))delete values.quantity;
      if(e.kind==='reserve'&&values.po_no===(ledger().reservations.find(row=>row.id===e.reservation_id)?.po_no||''))delete values.po_no;
      const serials=serialValues(values.serials);
      if(JSON.stringify(serials)===JSON.stringify(e.serials||[]))delete values.serials;
      else values.serials=serials;
      if(!Object.keys(values).length){panel.hidden=true;panel.replaceChildren();return;}
      submitRequest(form,'edit_movement',{...values,event_id:e.id,revision:e.edit_revision||0});
    };
    panel.scrollIntoView({block:'start'});
  }
  function serialSearchResults(){
    if(!ledger())return '<p>The current database has no serial ledger.</p>';
    const q=snTerm.trim().toLowerCase();if(!q)return '<p>Enter a full or partial serial number.</p>';
    const configs=configById(),models=new Map(items().map(x=>[x.key,x])),events=ledger().events,batches=currentBatches();
    const matches=events.slice().sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at)).flatMap(e=>
      (e.serials||[]).filter(sn=>textMatch(sn,q)).map(sn=>{
        const cfg=eventConfiguration(e);
        return textRow([sn,displayModel(models.get(e.item_key)?.family,e.model),[cfg.variant,cfg.label].filter(Boolean).join(' — '),
          displayDate(e.effective_on),actionLabels[e.kind]||e.kind,e.source_location,e.destination_location,
          e.customer,e.invoice_no,e.reason,e.reference,operatorName(e)]);
      }));
    const opening=batches.flatMap(b=>(b.serials||[]).filter(sn=>textMatch(sn,q)).map(sn=>{
      const cfg=configs.get(b.configuration_id), model=models.get(cfg?.item_key);
      return textRow([sn,model?.model,compactConfiguration(cfg),displayDate(b.received_on),'Current stock','',
        locationLabel(b.location_id),'','','','','']);
    }));
    return stockTable(['Serial No.','Model','Configuration','Date','Movement','From','To','Customer','Invoice No.',
      'Reason','Reference','Operator'],matches.concat(opening),'No matching serial numbers.');
  }
  function serialSearch(){return `<h2>SN Search</h2><label>Serial No.<input type="search" id="stockSerialSearch" value="${esc(snTerm)}" placeholder="Full or partial serial number"></label><div id="stockSerialResults">${serialSearchResults()}</div>`;}
  function movementView(){
    const actions=Object.keys(movementTypes).filter(action=>ledgerCap(movementTypes[action])&&(action!=='cannibalise'||stockV105()));
    const action=actions.includes(actionContext?.action)?actionContext.action:actions[0];
    return `<h2>Stock Movement</h2>
      ${action?`<details id="stockMovementFormPanel" ${actionContext?.position?'open':''}><summary>Record stock movement</summary>
        <div class="stock-inline-fields stock-movement-type"><label>Movement Type<select id="stockMovementAction">${actions.map(a=>`<option value="${a}" ${action===a?'selected':''}>${actionLabels[a]}</option>`).join('')}</select></label></div>
        <form class="stock-inline-fields" id="stockMovementForm"></form></details>`:''}
      ${timeFrame('stockMovementTime',movementFilter,timeFrameDays.stockMovementTime)}
      <section id="stockMovementEditPanel" class="card" hidden></section>
      <div id="stockMovementResults">${movementResults()}</div>`;
  }
  function bindMovement(){
    bindTimeFrame('stockMovementTime',movementFilter,()=>{$('stockMovementResults').innerHTML=movementResults();bindMovementScroll();});
    bindMovementScroll();
    const selector=$('stockMovementAction');
    if(!selector)return;
    const form=$('stockMovementForm');
    selector.onchange=()=>movementInputs(form,selector.value,actionContext?.position,movementDraft);
    movementInputs(form,selector.value,actionContext?.position,movementDraft||actionContext?.preset);
  }
  function receiptRow(){
    return `<tr data-receipt-row>
      <td><input name="model" aria-label="Model" required placeholder="Enter model"></td>
      <td><select name="configuration" aria-label="Configuration" data-entry-color="auto" required></select></td>
      <td><select name="label" aria-label="Label" data-entry-color="auto"></select></td>
      <td><input name="cost" aria-label="Cost (RM)" type="text" inputmode="decimal" ${state.can_cost?'':'disabled'} placeholder="${state.can_cost?'Optional':'Restricted'}"></td>
      <td><input name="quantity" aria-label="Quantity" type="number" min="0" step="any" required></td>
      <td><select name="location_id" aria-label="Location" required><option value="">Select location</option>${refOptions('location')}</select></td>
      <td><input name="remark" aria-label="Remark"></td><td><button type="button" class="btn stock-danger" aria-label="Delete row" title="Delete row" data-remove-row>×</button></td>
    </tr>`;
  }
  let receiptDefaults=null;
  function receiveView(){
    return `<div class="stock-receive-heading"><h2>Add Stock</h2><button type="button" id="stockResetReceipt" class="btn">↻ Reset</button></div><form id="stockReceiveForm">
      <details open><summary>General</summary><div class="receipt-general">
        <label>Series<select id="stockReceiveSeries" name="family" required><option value="">Select series</option>
          ${eligibleSeries().filter(id=>catalogueOrder?.canReceive(id)??true).map(id=>`<option value="${esc(id)}">${esc(seriesLabel(id))}</option>`).join('')}</select></label>
        <label>Supplier<select name="supplier_id" required><option value="">Select supplier</option>${refOptions('supplier')}</select></label>
        ${dateField()}
        <label>Reference<input name="reference"></label>
      </div></details>
      <details id="stockReceiptPricelistLink" open><summary>Pricelist Link</summary><div class="stock-panel-fields"><label>Configuration<select id="receiptVariant"></select></label></div><p role="status" id="receiptCompatibility"></p></details>
      <details open><summary>Normal Group</summary><div id="stockReceiptConfig" class="stock-panel-fields"></div></details>
      <details open><summary>Stock</summary>
        ${stockTable(['Model','Configuration','Label','Cost (RM)','Qty','Location','Remark','Delete'],[receiptRow()],'','id="stockReceiptRows"')}
        <div class="stock-actions"><button type="button" id="stockAddReceiptRow" class="btn secondary">Add row</button></div>
      </details>
      <div class="stock-actions"><button class="btn">Save Receiving</button></div></form>`;
  }
  function bindReceive(){
    const form=$('stockReceiveForm'), series=$('stockReceiveSeries'), config=$('stockReceiptConfig');
    const rows=$('stockReceiptRows').tBodies[0],feedback=$('receiptCompatibility');
    const submit=form.querySelector('button:not([type])'),addRow=$('stockAddReceiptRow');
    const drafts=new WeakMap(), variant=$('receiptVariant');
    const seriesCache=new Map(); // The form is rebuilt when stock data or the signed-in account changes.
    let models=[], offered=[], normalGroups=[], pickerChoices=[], choicesByModel=new Map();
    let generation=0, ready=false, pendingTimer;
    const norm=value=>value.trim().toLowerCase().replace(/\s+/g,' ');
    function findModel(value){
      const text=norm(value);
      if(!text)return;
      const options=models.filter(({label})=>norm(label)===text);
      if(options.length===1)return options[0].model;
      const candidates=models.filter(({model})=>norm(model.model)===text||norm(model.model).endsWith(' '+text));
      if(candidates.length===1)return candidates[0].model;
    }
    function configurations(model,linked,mappings,optionIds,skuCode){
      if(model.family==='BDX'||window.KeySuitePumpCatalogue.isFamily(model.family))return linked.length?[]:(model.choices||[])
        .filter(choice=>window.KeyStockPhaseDisplay.configuration(choice.code)?.series===model.family)
        .map(choice=>({variant:choice.code,label:choice.label,selections:{}}));
      const choices=model.choices||[];
      if(hasSkuPricelistLink(model.family)){
        return choices.length===1&&choices[0].code===skuCode&&!linked.length
          ?[{variant:skuCode,label:choices[0].label,selections:{}}]:[];
      }
      if(!linked.length)return choices.length?choices.map(v=>({variant:v.code,label:v.label,selections:{}})):[{variant:'',label:'Unmapped',selections:{}}];
      const available=mappings.filter(m=>choices.some(v=>v.code===m.variant)&&Object.keys(m.selections).length===linked.length&&linked.every(g=>optionIds.get(g.id)?.has(m.selections[g.id])));
      return [...new Map(available.map(m=>[key(m),{...m,label:m.variant}])).values()];
    }
    const key=m=>JSON.stringify([m.variant,Object.entries(m.selections).sort()]);
    const normalKey=s=>JSON.stringify(Object.entries(s).sort()),normalValue=v=>Object.fromEntries(JSON.parse(v||'[]'));
    const normalFor=model=>normalGroups.filter(g=>!model||g.item_key===model.key||g.series_key===model.family);
    const upperNormal=()=>Object.fromEntries([...config.querySelectorAll('select')].flatMap(s=>{const value=s.multiple?[...s.selectedOptions].map(o=>o.value).filter(Boolean).sort():s.value;return value.length?[[s.dataset.receiveGroup,value]]:[];}));
    const normalTitle=s=>Object.entries(s).flatMap(([g,v])=>[v].flat().map(id=>state.options.find(o=>o.id===id)?.label||'')).filter(Boolean).join(' / ');
    const prefix=s=>configurationPrefix({selections:s});
    function normalOptions(gs,current){
      const choices=new Map([[normalKey({}),{}]]);for(const g of gs)for(const o of options(g)){const s={[g.id]:g.series_key?[o.id]:o.id};choices.set(normalKey(s),s);}
      if(current)choices.set(normalKey(current),current);const upper=upperNormal();if(Object.keys(upper).length)choices.set(normalKey(upper),upper);
      return [...choices.values()];
    }
    function drawRow(row,inherit=false){
      const model=findModel(row.querySelector('[name=model]').value),cs=row.querySelector('[name=configuration]'),ls=row.querySelector('[name=label]');
      const d=drafts.get(row)||{variant:'',normal:{},configured:false,labelled:false};drafts.set(row,d);
      if(inherit&&!d.configured&&variant.value){d.variant=variant.value;d.configured=true;}
      if(inherit&&!d.labelled&&Object.keys(upperNormal()).length){d.normal=upperNormal();d.labelled=true;}
      const ms=model?choicesByModel.get(model):offered;
      const csOptions=ms.map(m=>new Option(m.variant||m.label,key(m)));cs.replaceChildren(new Option('Select configuration',''),...csOptions);
      if(!ms.some(m=>key(m)===d.variant)&&d.variant&&model){const prior=offered.find(m=>key(m)===d.variant),matches=ms.filter(m=>m.variant===prior?.variant);if(matches.length===1)d.variant=key(matches[0]);}
      cs.value=d.variant;if(d.variant&&!cs.value){const o=new Option('Not applicable — select','');o.selected=true;cs.replaceChildren(o,...csOptions);}
      const ns=normalFor(model),choices=normalOptions(ns,d.normal).filter(s=>Object.keys(s).every(id=>ns.some(g=>g.id===id)));
      ls.replaceChildren(...choices.map(s=>{const o=new Option(prefix(s)||'—',normalKey(s));o.title=normalTitle(s)||'No Normal Group';return o;}),new Option('Edit options…','custom'));
      ls.value=normalKey(d.normal);if(!ls.value){ls.prepend(new Option('Not applicable — select','invalid',true,true));ls.value='invalid';}
      // When opened, expose full option names; when closed, compact prefixes only.
      ls.onfocus=()=>{for(const o of ls.options)if(!['custom','invalid'].includes(o.value))o.textContent=o.title?(o.title==='No Normal Group'?'—':(prefix(normalValue(o.value))?prefix(normalValue(o.value))+' — ':'')+o.title):'—';};
      ls.onblur=()=>{for(const o of ls.options)if(!['custom','invalid'].includes(o.value))o.textContent=prefix(normalValue(o.value))||'—';};
      cs.onchange=()=>{d.variant=cs.value;d.configured=true;};
      ls.onchange=()=>{if(ls.value==='custom'){
        const dialog=document.createElement('dialog');dialog.className='stock-normal-dialog';dialog.innerHTML=`<h3>Normal Group options</h3>${ns.map(g=>`<label>${esc(g.label)}<select data-group="${g.id}" ${g.series_key?'multiple size="4"':''}><option value="">None</option>${options(g).map(o=>`<option value="${o.id}" ${[d.normal[g.id]].flat().includes(o.id)?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`).join('')}<div class="stock-actions"><button type="button" class="btn" data-apply>Apply</button><button type="button" class="btn secondary" data-cancel>Cancel</button></div>`;form.append(dialog);dialog.showModal();dialog.querySelector('[data-apply]').onclick=()=>{d.normal=Object.fromEntries([...dialog.querySelectorAll('select')].flatMap(s=>{const v=s.multiple?[...s.selectedOptions].map(o=>o.value).filter(Boolean).sort():s.value;return v.length?[[s.dataset.group,v]]:[];}));d.labelled=true;dialog.close();};dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.onclose=()=>{dialog.remove();drawRow(row);};
      }else if(ls.value!=='invalid'){d.normal=normalValue(ls.value);d.labelled=true;ls.blur();}};
    }
    function prepareSeries(code){
      const members=eligibleCatalogue().filter(i=>i.family===code).map(i=>
        i.family==='ISO'?{...i,model:displayModel(i.family,i.model)}:i).sort(modelCompare)
        .flatMap(model=>code==='BFI'?bfiPhaseModels(model):[model]);
      const ids=new Set(members.map(model=>model.key));
      const relevant=state.groups.filter(g=>!g.retired&&(g.series_key===code||ids.has(g.item_key)));
      const normalGroups=relevant.filter(g=>g.kind==='normal').sort(sort);
      const linked=relevant.filter(g=>g.kind==='linked');
      const skuCodes=hasSkuPricelistLink(code)?
        new Map([...skuPricelistConfigurations(code,members).values()].flatMap(entry=>
          entry.models.map(model=>[model.key,entry.id]))):new Map();
      const allowedGroups=new Set(linked.map(g=>g.id));
      const optionIds=new Map();
      for(const option of state.options){
        if(option.retired||!allowedGroups.has(option.group_id))continue;
        if(!optionIds.has(option.group_id))optionIds.set(option.group_id,new Set());
        optionIds.get(option.group_id).add(option.id);
      }
      const seriesMappings=(state.series_mappings||[]).filter(m=>m.series_key===code&&!m.retired);
      const itemMappings=new Map();
      for(const m of state.mappings){
        if(m.retired||!ids.has(m.item_key))continue;
        if(!itemMappings.has(m.item_key))itemMappings.set(m.item_key,[]);
        itemMappings.get(m.item_key).push(m);
      }
      const choicesByModel=new Map(members.map(model=>[model,orderConfigurations(
        configurations(model,linked.filter(g=>g.series_key===code||g.item_key===model.key),
          [...seriesMappings,...(itemMappings.get(model.key)||[])],optionIds,skuCodes.get(model.key)),code,x=>x.variant)]));
      const counts=new Map();
      members.forEach(m=>counts.set(norm(m.model),(counts.get(norm(m.model))||0)+1));
      const models=members.map(model=>({model,label:counts.get(norm(model.model))>1?model.model+' · '+model.key:model.model}));
      const offered=orderConfigurations([...new Map([...choicesByModel.values()].flatMap(choices=>choices.map(m=>[key(m),m]))).values()],code,x=>x.variant);
      return {models,normalGroups,offered,choicesByModel,pickerChoices:models.map(({label})=>[label,label])};
    }
    function drawSeries(prepared,defaults){
      ({models,offered,normalGroups,pickerChoices,choicesByModel}=prepared);
      variant.replaceChildren(new Option('Select configuration',''),...offered.map(m=>new Option(m.variant||m.label,key(m))));
      if(offered.length===1)variant.selectedIndex=1;
      config.innerHTML=normalGroups.map(g=>`<label>${esc(g.label)}<select data-receive-group="${g.id}" ${g.series_key?'multiple size="3"':''}><option value="">Select option</option>${options(g).map(o=>`<option value="${o.id}">${esc(o.label)}</option>`).join('')}</select></label>`).join('')||'<p>No Normal Group configured.</p>';
      if(defaults){
        if([...variant.options].some(o=>o.value===defaults.variant))variant.value=defaults.variant;
        for(const control of config.querySelectorAll('select')){
          const saved=[defaults.normal[control.dataset.receiveGroup]].flat();
          for(const option of control.options)option.selected=saved.includes(option.value);
        }
      }
      for(const r of rows.children){
        const input=r.querySelector('[name=model]');
        input.value='';input.setCustomValidity('');
        drafts.delete(r);drawRow(r,true);bindModelPicker(input,pickerChoices,true);
      }
      feedback.textContent=series.value&&!offered.length?'No applicable configurations are configured for this series.':'';
    }
    function changeSeries(defaults){
      const code=series.value, token=++generation, snapshot=state;
      clearTimeout(pendingTimer);
      ready=false;
      submit.disabled=addRow.disabled=variant.disabled=true;
      config.inert=rows.inert=true;
      feedback.textContent=code?'Loading configuration…':'';
      const finish=()=>{
        if(token!==generation||!form.isConnected||series.value!==code||state!==snapshot)return;
        try{
          if(!seriesCache.has(code))seriesCache.set(code,prepareSeries(code));
          drawSeries(seriesCache.get(code),defaults);
          ready=Boolean(code);
          submit.disabled=!ready;
          addRow.disabled=variant.disabled=!ready;
          config.inert=rows.inert=!ready;
        }catch{
          seriesCache.delete(code);
          feedback.textContent='Could not load the series configuration. ';
          const retry=document.createElement('button');
          retry.type='button';retry.textContent='Retry';
          retry.onclick=()=>changeSeries(defaults);
          feedback.append(retry);
        }
      };
      if(seriesCache.has(code)||!code)finish();
      else requestAnimationFrame(()=>{
        if(token===generation)pendingTimer=setTimeout(finish,0);
      });
    }
    variant.onchange=()=>{for(const r of rows.children)drawRow(r,true);};config.onchange=()=>{for(const r of rows.children)drawRow(r,true);};
    series.onchange=()=>changeSeries();
    const defaults=receiptDefaults?.context===authContext?receiptDefaults:null;
    if(defaults)for(const [name,value] of Object.entries(defaults.general))form.elements[name].value=value;
    changeSeries(defaults);
    $('stockResetReceipt').onclick=()=>{
      if(busy||busyReceiptForm())return;
      receiptDefaults=null;
      render();
    };
    rows.onchange=e=>{if(e.target.name==='model')drawRow(e.target.closest('tr'),true);};
    const costValue=raw=>String(raw).trim().replace(/,/g,'');
    rows.addEventListener('focusin',e=>{if(e.target.name==='cost'&&e.target.value)e.target.value=e.target.dataset.rawCost??costValue(e.target.value);});
    rows.addEventListener('focusout',e=>{if(e.target.name==='cost'){const raw=costValue(e.target.value);e.target.dataset.rawCost=raw;if(raw&&/^\d+(?:\.\d+)?$/.test(raw)&&Number.isFinite(Number(raw)))e.target.value=Number(raw).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});}});
    rows.onclick=e=>{
      const button=e.target.closest('[data-remove-row]');
      if(!button||rows.children.length===1)return;
      button.closest('tr').remove();
    };
    $('stockAddReceiptRow').onclick=()=>{
      if(rows.children.length>=200)return;
      rows.insertAdjacentHTML('beforeend',receiptRow());
      drawRow(rows.lastElementChild,true);bindModelPicker(rows.lastElementChild.querySelector('[name=model]'),pickerChoices,true);
      // A new row captures the defaults at creation, including intentional blanks.
      const draft=drafts.get(rows.lastElementChild);draft.configured=true;draft.labelled=true;
      rows.lastElementChild.querySelector('input').focus();
    };
    bindInlineReferences(form);
    form.onsubmit=e=>{
      e.preventDefault();
      if(!ready||busy)return;
      if(!stockV50118())return message('Apply the V5.01.18 database migration before saving mixed receiving rows.',true);
      const p={family:series.value,supplier_id:form.elements.supplier_id.value,date:form.elements.date.value,
        reference:form.elements.reference.value,individual_rows:true,rows:[]};
      for(const [index,row] of [...rows.children].entries()){
        const field=name=>row.querySelector(`[name="${name}"]`).value;
        const model=findModel(field('model')), draft=drafts.get(row);
        if(!model)return message(`Row ${index+1}: select an unambiguous model from the chosen series.`,true);
        const mapping=choicesByModel.get(model).find(m=>key(m)===draft?.variant);
        if(!mapping)return message('Configuration is incompatible with '+model.model,true);
        const gs=normalFor(model);if(Object.entries(draft.normal).some(([id,vs])=>!gs.some(g=>g.id===id&&[vs].flat().every(v=>options(g).some(o=>o.id===v)))))return message(`Row ${index+1}: Normal Group is incompatible with ${model.model}.`,true);
        const data={item_key:model.key,selections:{...draft.normal,...mapping.selections},variant:mapping.variant,
          location_id:field('location_id'),quantity:field('quantity'),remark:field('remark')};
        if(!(Number(data.quantity)>0&&Number(data.quantity)<1000000000000))return message(`Row ${index+1}: enter a positive stock quantity.`,true);
        const cost=row.querySelector('[name=cost]'),raw=document.activeElement===cost?costValue(cost.value):cost.dataset.rawCost??costValue(cost.value);if(state.can_cost&&raw!==''){if(!/^\d+(?:\.\d+)?$/.test(raw)||!Number.isFinite(Number(raw)))return message(`Row ${index+1}: invalid cost.`,true);data.unit_cost_myr=raw;}
        p.rows.push(data);
      }
      const defaults={context:authContext,variant:variant.value,normal:upperNormal(),
        general:Object.fromEntries(['family','supplier_id','date','reference'].map(name=>[name,form.elements[name].value]))};
      submitLedger(form,'receive',p,()=>{receiptDefaults=defaults;});
    };
  }
  function serialPolicyView(){
    if(!ledger()||!ledgerCap('manage_stock_dropdowns'))return '';
    return `<details><summary>Serial tracking</summary>
      <form id="stockSerialPolicy" class="stock-tools">
        <label>Apply to<select name="scope"><option value="series">Series</option><option value="product">Product</option></select></label>
        <label>Series or product<select name="subject" required></select></label>
        <label>Serial tracking<select name="required"><option value="">Use default / inherit</option><option value="true">Required</option><option value="false">Optional</option></select></label>
        <button class="btn" ${editMode?'':'disabled'}>Save serial rule</button>
      </form><p class="stock-metrics-note">Product rules override series rules for new receipts. Existing lots retain their tracking.</p></details>`;
  }
  function bindSerialPolicy(){
    const f=$('stockSerialPolicy');
    if(!f)return;
    const scope=f.elements.scope, subject=f.elements.subject, required=f.elements.required;
    function updateRule(){
      const row=ledger().serial_policy.find(p=>p.scope===scope.value&&p.subject===subject.value);
      required.value=row?String(row.required):'';
    }
    function updateSubjects(){
      const available=scope.value==='series'?eligibleSeries().map(code=>[code,seriesLabel(code)]):items().filter(i=>!i.unavailable&&!i.independent)
        .map(i=>[i.key,`${seriesLabel(i.family)} · ${i.model}`]);
      subject.replaceChildren(new Option('Select', ''),...available.map(([key,label])=>new Option(label,key)));
      updateRule();
    }
    scope.onchange=updateSubjects;subject.onchange=updateRule;updateSubjects();
    f.onsubmit=e=>{
      e.preventDefault();
      if(!editMode||!canDropdowns())return message('Hold 3s to Edit before saving.',true);
      submitLedger(f,'serial_policy',{scope:scope.value,subject:subject.value,required:required.value===''?null:required.value==='true'});
    };
  }
  function configurationTable(rows) {
    const columns=kind=>[...new Set(rows.flatMap(r=>Object.keys(r.config.selections)))].map(id=>
      state.groups.find(g=>g.id===id)).filter(g=>g?.kind===kind).sort(sort);
    const normal=columns('normal'), linked=columns('linked');
    const cell=(r,g)=>esc(optionLabel(r.config.selections[g.id]));
    const locationLabel=r=>state.locations.find(l=>l.id===r.location)?.label||'Not Assigned';
    return `<div class="stock-scroll"><table class="stock-config-table">
      <thead><tr>${normal.map(g=>`<th>${esc(g.label)}</th>`).join('')}
        <th>Quantity</th><th>Location</th><th>Configuration details</th></tr></thead>
      <tbody>${rows.map(r=>`<tr>${normal.map(g=>`<td>${cell(r,g)}</td>`).join('')}
        <td>${formatQty(r.quantity)}</td><td>${esc(locationLabel(r))}</td><td>
        <details><summary>Materials and Pricelist</summary>
          <dl>${linked.map(g=>`<dt>${esc(g.label)}</dt><dd>${cell(r,g)}</dd>`).join('')}
          <dt>Pricelist configuration</dt><dd>${esc(r.config.variant||(r.item.independent?'Independent item':'Unmapped'))}</dd></dl>
        </details>
        <details><summary>Critical Parts</summary>
          <p>${stockV105()?`Complete ${formatQty(r.complete)} · Not Complete ${formatQty(r.incomplete)} · On Hand ${formatQty(r.complete-r.reserved)}`:`Assemblable stock ${ledger()?'Unknown':formatQty(r.assemblable)}`}</p>
          <dl>${[...r.missing].map(([id,qty])=>`<dt>${esc(state.options.find(o=>o.id===id)?.label||'Historical part')}</dt><dd>${formatQty(qty)} missing</dd>`).join('')||(ledger()?'<dd>Component requirements pending</dd>':'<dd>No missing parts recorded</dd>')}</dl>
        </details>
        </td></tr>`).join('')}</tbody></table></div>`;
  }
  function table() {
    const models=new Map(), allowed=new Set(filtered().map(i=>i.key));
    const locationSearch=tab==='location'?stockSearch(query):null;
    for(const row of stockRows()){
      if(locationSearch){
        if(!row.config||row.location!==location||(family&&row.item.family!==family)||!locationSearch(row.item,row.config))continue;
      }else if(!allowed.has(row.item.key))continue;
      const exact=tab==='location'&&window.KeySuitePumpCatalogue.isFamily(row.item.family)&&row.config?.variant;
      const identity=exact?row.item.key+'|'+row.config.variant:row.item.key;
      const list=models.get(identity)||[];
      list.push(row);models.set(identity,list);
    }
    const cards=[];
    const projected=([,rows])=>({...rows[0].item,model:tab==='location'&&window.KeySuitePumpCatalogue.isFamily(rows[0].item.family)&&rows[0].config
      ?phaseModelName(rows[0].item,rows[0].config.variant):rows[0].item.model});
    for(const [key,rows] of [...models].sort((a,b)=>modelCompare(projected(a),projected(b)))){
      const i=rows[0].item, configs=rows.filter(r=>r.config);
      const exact=tab==='location'&&window.KeySuitePumpCatalogue.isFamily(i.family)&&configs[0]?.config.variant;
      const total=rows.reduce((n,r)=>n+r.quantity,0), assemblable=rows.reduce((n,r)=>n+r.assemblable,0);
      const reserved=rows.reduce((n,r)=>n+(r.reserved||0),0);
      if(tab==='check' && ((status==='positive'&&total<=0)||(status==='zero'&&total!==0)||(status==='unconfigured'&&configs.length)))continue;
      const open=expanded.has(key), power=rating(i);
      const count=new Set(configs.map(r=>r.config.id)).size;
      cards.push(`<article class="stock-model">
        <div class="stock-model-row">
          <div><button class="stock-link" ${exact?`data-stock-detail="${esc(i.key)}" data-stock-phase="${esc(exact)}"`:`data-item="${esc(i.key)}"`}>${esc(exact?phaseModelName(i,exact):i.model)}</button>
            <small>${esc(i.brand)} · ${esc(i.family)}${i.unavailable?' · Source unavailable':''}</small></div>
          <div class="stock-rating">${power?`<small>Rating</small>${power.value} ${power.unit}`:''}</div>
          <div><small>Physical On Hand</small><strong>${formatQty(total)}</strong></div>
          <div><small>Assemblable Stock</small><strong>${ledger()&&!stockV105()?'—':formatQty(assemblable)}</strong></div>
          <div><small>Reserved Stock</small><span>${ledger()?formatQty(reserved):'—'}</span></div>
          <div><small>Available to Promise</small><span>${stockV105()?formatQty(assemblable-reserved):'—'}</span></div>
          ${count?`<button class="btn secondary" aria-expanded="${open}" data-expand-model="${esc(key)}">${open?'▾':'▸'} ${count} configuration${count===1?'':'s'}</button>`:'<small>Not Configured</small>'}
        </div>${open&&configs.length?configurationTable(configs):''}</article>`);
    }
    return `<div class="stock-summary"><span>${cards.length.toLocaleString()} models shown</span><span>${items().length.toLocaleString()} catalogue models</span></div>
      <p class="stock-metrics-note">${stockV105()?'Assemblable Stock reflects complete pumps. Available to Promise excludes reservations.':ledger()?'Assemblable and Available to Promise quantities await component requirements.'
        :'Totals are for overview. Reservations and Available to Promise are not tracked in this phase.'}</p>
      ${cards.join('')||'<p>No stock matches this filter.</p>'}`;
  }
  function selectors(kind,values={}){return groups(kind).map(g=>`<label>${esc(g.label)}<select data-stock-group="${g.id}" data-kind="${g.kind}" required><option value="">Select</option>${options(g).map(o=>`<option value="${o.id}" ${values[g.id]===o.id?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`).join('');}
  function selections(root=$('stockContent'),linkedOnly=false){return Object.fromEntries([...root.querySelectorAll('[data-stock-group]')].filter(n=>!linkedOnly||n.dataset.kind==='linked').map(n=>[n.dataset.stockGroup,n.value]).filter(x=>x[1]));}
  function resolve(selections,direct=''){const gs=groups('linked');if(!gs.length)return choices().find(v=>v.code===direct)||null;const s=Object.fromEntries(gs.filter(g=>selections[g.id]).map(g=>[g.id,selections[g.id]]));const equal=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());if(Object.keys(s).length!==gs.length)return null;const m=state.mappings.find(m=>m.item_key===selected&&!m.retired&&equal(m.selections,s));return m?choices().find(v=>v.code===m.variant)||null:null;}
  function inputForm(){const i=item();if(!i)return '<p>Select a model from the catalogue.</p>';const config=correction?state.configurations.find(c=>c.id===correction.configuration_id):null;const vals=config?.selections||{};const cost=state.purchase_costs?.find(c=>c.opening_id===correction?.id)?.unit_cost_myr;
    return `<h2>${esc(i.model)}</h2><p>${esc(i.brand)} · ${esc(i.family)}</p>${i.unavailable?'<p>This source model is unavailable. Existing stock remains visible.</p>':''}<form id="stockInputForm" class="stock-form"><div class="stock-wide stock-message">${correction?'Correcting an opening balance. The original entry remains in the audit history.':'Opening balance only. Enter each initial physical stock lot once.'}</div>${selectors('linked',vals)}${selectors('normal',vals)}${!groups('linked').length&&!i.independent?`<label>Pricelist configuration<select id="stockVariant">${choiceOptions(config?.variant||'')}</select></label>`:''}<div class="stock-wide" id="stockResolution"></div><details class="stock-wide"><summary>Critical Parts</summary><div class="stock-form">${groups('critical').map(g=>`<fieldset><legend>${esc(g.label)}</legend>${options(g).map(o=>`<label>${esc(o.label)} — missing quantity<input data-critical="${o.id}" type="number" min="0" step="any" value="${state.critical_quantities.find(q=>q.opening_id===correction?.id&&q.option_id===o.id)?.missing_quantity??0}"></label>`).join('')}</fieldset>`).join('')||'<p>No critical dropdowns configured.</p>'}</div></details><label>Quantity<input name="quantity" type="number" min="0" step="any" value="${correction?.quantity??''}" required></label>${inlineReference('location',correction?.location_id||'')}${inlineReference('supplier',correction?.supplier_id||'')}${state.can_cost?`<label>Unit Purchase Cost MYR (optional)<input name="unit_cost_myr" type="number" min="0" step="any" value="${cost??''}" placeholder="Not entered"><small>Blank is unknown, not zero.</small></label>`:''}<label class="stock-wide">Remarks (optional)<textarea name="remarks">${esc(correction?.remarks||'')}</textarea></label>${correction?'<label class="stock-wide">Correction reason<input name="correction_reason" required></label>':''}<div class="stock-wide stock-actions"><button class="btn" ${state.can_manage&&!i.unavailable?'':'disabled'}>Save Opening Balance</button><button type="button" class="btn secondary" id="stockNewEntry">New Entry</button></div></form>${history(i)}`;}
  function history(i){
    const ids=new Set(state.configurations.filter(c=>c.item_key===i.key).map(c=>c.id));
    const rows=state.opening_balances.filter(b=>ids.has(b.configuration_id)).sort((a,b)=>b.created_at.localeCompare(a.created_at));
    return `<details style="margin-top:20px"><summary>Opening balance history (${rows.length})</summary><div class="stock-scroll">
      <table><thead><tr><th>Date / Status</th><th>Recorded Configuration</th><th>Quantity</th><th>Supplier / Remarks</th>
      ${state.can_cost?'<th>Unit Cost MYR</th>':''}<th></th></tr></thead>
      <tbody>${rows.map(b=>`<tr><td>${esc(displayTimestamp(b.created_at))}<small>
        ${b.voided_at?'Corrected: '+esc(b.void_reason):ledger()?'Opening count':'Active'}</small></td>
        <td>${esc(b.snapshot.variant)}<small>${esc(Object.values(b.snapshot.selections||{}).map(s=>s.label+': '+s.option).join(' · '))}</small></td>
        <td>${b.quantity}</td><td>${esc(b.supplier)}<small>${esc(b.remarks)}</small></td>
        ${state.can_cost?`<td>${state.purchase_costs?.find(c=>c.opening_id===b.id)?.unit_cost_myr??'Not entered'}</td>`:''}
        <td>${!ledger()&&!b.voided_at&&state.can_manage?`<button class="btn secondary" data-correct="${b.id}">Correct</button>`:''}</td></tr>`).join('')}
      </tbody></table></div></details>`;
  }
  function bindInput(){if(!$('stockInputForm'))return;bindInlineReferences($('stockInputForm'));const update=()=>{const matched=resolve(selections(),$('stockVariant')?.value||'');$('stockResolution').textContent=item()?.independent?'Independent stock item — no Pricelist link':matched?`Mapped to existing Pricelist: ${item().family} · ${item().model} · ${matched.label}`:'Unmapped — no exact Pricelist combination. No price will be substituted.';};$('stockInputForm').onchange=update;update();$('stockNewEntry').onclick=()=>{correction=null;entryId=uid();render();};$('stockInputForm').onsubmit=e=>{e.preventDefault();if(!state.can_manage)return;const f=new FormData(e.target),p={id:entryId,item_key:selected,selections:selections(),variant:$('stockVariant')?.value||'',quantity:Number(f.get('quantity')),location_id:f.get('location_id'),supplier_id:f.get('supplier_id'),remarks:f.get('remarks'),critical:[...e.target.querySelectorAll('[data-critical]')].map(n=>({option_id:n.dataset.critical,missing_quantity:Number(n.value)}))};if(state.can_cost)p.unit_cost_myr=f.get('unit_cost_myr')===''?null:Number(f.get('unit_cost_myr'));if(correction){p.corrects=correction.id;p.correction_reason=f.get('correction_reason');}save('opening',p,()=>{correction=null;entryId=uid();});};$('stockContent').querySelectorAll('[data-correct]').forEach(b=>b.onclick=()=>{correction=state.opening_balances.find(e=>e.id===b.dataset.correct);entryId=uid();render();});}
  function groupEditor(g={id:uid(),kind:'normal',label:'',sort_order:groups().length}){const opts=state.options.filter(o=>o.group_id===g.id).sort(sort);return `<form id="stockGroupForm" data-id="${g.id}" class="stock-form"><label>Dropdown Type<select name="kind" ${g.label?'disabled':''}>${['critical','linked','normal'].map(k=>`<option value="${k}" ${g.kind===k?'selected':''}>${{critical:'Critical Dropdown',linked:'Pricelist Linked Dropdown',normal:'Normal Dropdown'}[k]}</option>`).join('')}</select></label><label>Dropdown Label<input name="label" value="${esc(g.label)}" required></label><label>Group order<input name="sort_order" type="number" step="1" value="${g.sort_order}"></label><div class="stock-wide stock-options" id="stockOptions">${opts.map(optionEditor).join('')}</div><div class="stock-wide stock-actions"><button type="button" class="btn secondary" id="stockAddOption">Add Option</button><button class="btn">Save Group</button><button type="button" class="btn secondary" id="stockCancelGroup">Cancel</button></div></form>`;}
  function optionEditor(o={id:uid(),label:'',retired:false}){return `<div class="stock-option" data-id="${o.id}"><input aria-label="Option label" value="${esc(o.label)}" required><button type="button" class="btn secondary" data-move="-1" aria-label="Move option up">↑</button><button type="button" class="btn secondary" data-move="1" aria-label="Move option down">↓</button><label><input type="checkbox" ${o.retired?'checked':''}>Retired</label></div>`;}
  function bindGroup(g){$('stockGroupEditor').innerHTML=groupEditor(g);const f=$('stockGroupForm');$('stockAddOption').onclick=()=>{$('stockOptions').insertAdjacentHTML('beforeend',optionEditor());};$('stockOptions').onclick=e=>{const b=e.target.closest('[data-move]');if(!b)return;const row=b.closest('.stock-option');if(b.dataset.move==='-1'&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);if(b.dataset.move==='1'&&row.nextElementSibling)row.parentNode.insertBefore(row.nextElementSibling,row);};$('stockCancelGroup').onclick=()=>{$('stockGroupEditor').innerHTML='';};f.onsubmit=e=>{e.preventDefault();const fd=new FormData(f);save('group',{item_key:selected,id:f.dataset.id,kind:g?.kind||fd.get('kind'),label:fd.get('label'),sort_order:Number(fd.get('sort_order')),options:[...$('stockOptions').children].map((r,n)=>({id:r.dataset.id,label:r.querySelector('input').value,retired:r.querySelector('[type=checkbox]').checked,sort_order:n}))});};}
  function dropdowns() {
    if (!item()) return '<p>Select a model to configure dropdowns.</p>';
    const mappings = state.mappings.filter(m=>m.item_key===selected&&!m.retired);
    const conflicts = state.duplicate_groups.filter(g=>g.item_key===selected);
    return `<h2>${esc(item().model)}</h2>
      ${conflicts.length?`<p class="stock-message error">Duplicate groups retained for review: ${conflicts.map(g=>esc(g.label+' ('+g.kind+', '+g.count+')')).join(', ')}. Review their options and historical references before changing them.</p>`:''}
      <div class="stock-actions"><button class="btn" id="stockAddGroup">Add Group</button></div>
      ${groups().map(g=>`<div class="stock-tools"><b>${esc(g.label)}</b><span class="stock-badge">${esc(g.kind)}</span>
        <span>${options(g).map(o=>esc(o.label)).join(' · ')}</span><button class="btn secondary" data-edit-group="${g.id}">Edit Group</button></div>`).join('')}
      <div id="stockGroupEditor"></div><hr>
      ${!item().independent&&state.can_manage?`<h3>Pricelist Mappings</h3><p>Choose an exact existing Pricelist configuration for all linked selections.</p>
      <form id="stockMappingForm" class="stock-form">${selectors('linked')}
        <label>Existing Pricelist Configuration<select name="variant" required>${choiceOptions('')}</select></label>
        <div class="stock-wide"><button class="btn" ${groups('linked').length?'':'disabled'}>Save Mapping</button></div>
      </form>
      <div class="stock-ref-list">${mappings.map(m=>`<div><label><input type="checkbox" data-select-mapping="${m.id}">${esc(configLabel(m))}</label>
        ${caps('delete_stock_mapping')?`<button class="btn stock-danger" data-delete-mapping="${m.id}">Hold 5s to Delete</button>`:''}</div>`).join('')}</div>
      ${mappings.length?targetPicker(true):''}`:''}
      ${targetPicker(false)}`;
  }
  function bindDropdowns() {
    if (!$('stockAddGroup')) return;
    $('stockAddGroup').onclick=()=>bindGroup();
    $('stockContent').querySelectorAll('[data-edit-group]').forEach(b=>b.onclick=()=>bindGroup(state.groups.find(g=>g.id===b.dataset.editGroup)));
    if ($('stockMappingForm')) $('stockMappingForm').onsubmit=e=>{
      e.preventDefault();
      save('mapping',{item_key:selected,selections:selections(e.target,true),variant:new FormData(e.target).get('variant')});
    };
    $('stockContent').querySelectorAll('[data-delete-mapping]').forEach(b=>hold(b,5,()=>{
      if(window.confirm('Retire this KeyStock mapping? Existing stock configurations retain their recorded variant.')){
        save('delete_mapping',{item_key:selected,id:b.dataset.deleteMapping});
      }
    }));
    bindCopy();
  }
  function eligible(i) {
    return !state.configurations.some(c=>c.item_key===i.key)
      && !state.groups.some(g=>g.item_key===i.key)
      && !state.mappings.some(m=>m.item_key===i.key);
  }
  function management() {
    const current=state.items.find(i=>i.independent&&i.key===editKey);
    const canForm=editMode&&(current?caps('edit_stock_model'):caps('add_stock_model'));
    return `<h2>Manual stock models</h2>
      ${!editMode&&mayEdit()?'<p>Hold Edit in the KeyStock header for three seconds to unlock model management.</p>':''}
      ${canForm?`<form id="stockItemForm" class="stock-form">
        <label>Brand<input name="brand" required value="${esc(current?.brand||'')}"></label>
        <label>Series / Family<input name="family" value="${esc(current?.family||'SPARES')}" required></label>
        <label>Model / Item<input name="model" required value="${esc(current?.model||'')}"></label>
        <label class="stock-wide">Stock notes<textarea name="notes">${esc(current?.notes||'')}</textarea></label>
        <div class="stock-wide stock-actions"><button class="btn">${current?'Save Model':'Add Manual Model'}</button>
          ${current?'<button type="button" class="btn secondary" id="stockCancelItem">Cancel</button>':''}</div>
      </form>`:''}
      <div class="stock-scroll"><table><thead><tr><th>Brand</th><th>Series</th><th>Model</th><th>Stock notes</th><th>Actions</th></tr></thead>
      <tbody>${filtered().filter(i=>i.independent).map(i=>`<tr><td>${esc(i.brand)}</td><td>${esc(i.family)}</td>
        <td><button class="stock-link" data-item="${esc(i.key)}">${esc(i.model)}</button></td><td>${esc(i.notes)}</td>
        <td>${editMode&&caps('edit_stock_model')?`<button class="btn secondary" data-edit-item="${esc(i.key)}">Edit model</button>`:''}
        ${editMode&&caps('delete_stock_model')?(eligible(i)?`<button class="btn stock-danger" data-delete-item="${esc(i.key)}">Hold 5s to Delete</button>`:'<small>Stock history or setup exists</small>'):''}</td></tr>`).join('')||'<tr><td colspan="5">No manual models match.</td></tr>'}</tbody></table></div>`;
  }
  function bindManagement() {
    if($('stockItemForm')) $('stockItemForm').onsubmit=e=>{
      e.preventDefault();
      const p=Object.fromEntries(new FormData(e.target));
      p.id=editKey?editKey.slice('MANUAL:'.length):uid();
      save('item',p,()=>{editKey='';family='';query='';});
    };
    if($('stockCancelItem')) $('stockCancelItem').onclick=()=>{editKey='';render();};
    $('stockContent').querySelectorAll('[data-edit-item]').forEach(b=>b.onclick=()=>{
      editKey=b.dataset.editItem;render();$('stockItemForm')?.scrollIntoView({block:'nearest'});
    });
    $('stockContent').querySelectorAll('[data-delete-item]').forEach(b=>hold(b,5,()=>{
      if(window.confirm(`Delete manual model ${item(b.dataset.deleteItem)?.model}?`)){
        save('delete_item',{item_key:b.dataset.deleteItem},()=>{if(editKey===b.dataset.deleteItem)editKey='';});
      }
    }));
  }
  const editFormSelector='#stockBatchCorrection,#stockSeriesOptionForm,#stockLinkForm,#stockSerialPolicy,#stockItemForm,#stockInputForm,#stockGroupForm,#stockMappingForm,[data-ref-form]';
  const editFormDefaults=new WeakMap();
  const editFormValues=form=>JSON.stringify([...form.querySelectorAll('input,select,textarea')]
    .filter(field=>!field.disabled&&!field.readOnly)
    .map(field=>field.validity.badInput?null:field.multiple?[...field.selectedOptions].map(option=>option.value):
      ['checkbox','radio'].includes(field.type)?field.checked:field.value));
  function bindEditToggle(){
    let edit=$('stockEdit');
    const mode=editMode?'editing':'locked';
    if(edit.dataset.mode!==mode){
      const restoreFocus=document.activeElement===edit;
      edit.cancelStockHold?.();
      const replacement=edit.cloneNode(false);
      replacement.dataset.mode=mode;
      edit.replaceWith(replacement);
      edit=replacement;
      if(restoreFocus)edit.focus();
      edit.textContent=editMode?'Done Editing':'Hold 3s to Edit';
      if(editMode){
        edit.onclick=()=>{
          if(busy)return;
          const dirty=[...$('stockContent').querySelectorAll(editFormSelector)].some(form=>
            editFormDefaults.get(form)!==editFormValues(form));
          if(dirty&&!window.confirm('Discard unsaved KeyStock changes and exit editing? Cancel to stay in editing mode and save your changes.'))return;
          editMode=false;editKey='';optionDraft=null;linkDraft=null;batchEdit=null;correction=null;
          render();
        };
      }else hold(edit,3,()=>{
        if(edit.hidden||edit.disabled||busy)return;
        editMode=true;editKey='';
        render();
      });
    }
    if(!editMode)edit.cancelStockHold?.();
    const canEditMovements=[...Object.values(movementEditPermission),...Object.values(spareEditPermission)].some(ledgerCap);
    edit.hidden=tab==='codes'||tab==='history'||!canViewStock()||(!editMode&&(tab==='references'?!(caps('manage_stock_locations')||caps('manage_stock_suppliers')):tab==='detail'?!(mayEdit()||ledgerCap('delete_stock_batch')||ledgerCap('edit_stock_batch')):tab==='dropdowns'?!canDropdowns():!(mayEdit()||canEditMovements)));
  }
  function render() {
    if(!state||busyReceiptForm())return;
    if(!canViewStock()&&canSummary())tab='summary';
    if((tab==='summary'&&!canSummary())||(tab==='input'&&!ledger()&&!state.can_manage)||(tab==='dropdowns'&&!canDropdowns())
      ||(tab==='receive'&&!ledgerCap('receive_stock')))tab='check';
    bindEditToggle();
    $('stockVersion').textContent=stockVersion();
    const currentTab=tab==='detail'?'check':tab;
    const pageItems=Object.entries(pages).filter(([key])=>
      key==='summary'?canSummary():canViewStock()&&(key!=='dropdowns'||canDropdowns())&&(key!=='receive'||ledgerCap('receive_stock')));
    const firstManagement=pageItems.find(([key])=>['receive','dropdowns','references','summary'].includes(key))?.[0];
    $('stockTabs').innerHTML='<button type="button" class="stock-sidebar-toggle" aria-label="Collapse KeyStock sidebar" aria-expanded="true">‹</button>'+pageItems
      .map(([key,[label,path]])=>`${key===firstManagement?'<div class="stock-management-label">Management</div>':''}
        <button type="button" data-tab="${key}" ${currentTab===key?'aria-current="page"':''}>${navIcon(path)}<span>${label}</span></button>`).join('');
    $('stockTabs').querySelector('.stock-sidebar-toggle').onclick=()=>{
      setSidebarCollapsed(true,true);
      $('stockSidebarExpand').focus();
    };
    setSidebarCollapsed(sidebarCollapsed);
    $('stockTabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
      if(actionContext&&b.dataset.tab===tab){actionContext=null;movementDraft=null;render();return;}
      actionContext=null;moveTo(b.dataset.tab);
    });
    let body;
    if(tab==='references')body=referencePage();
    else if(tab==='codes')body=stockCodePage();
    else if(tab==='check')body=stockCheck();
    else if(tab==='detail')body=stockDetail();
    else if(tab==='missing')body=missingParts();
    else if(tab==='history')body=stockHistory();
    else if(tab==='summary')body='<h2>Stock Summary</h2><div id="stockSummaryResults" aria-live="polite">Loading stock quantities and landed values…</div>';
    else if(tab==='serial')body=serialSearch();
    else if(tab==='receive')body=receiveView();
    else if(tab==='reservations')body=ledger()?reservationsView():'<h2>Reservations</h2><p>The current database has no reservation ledger. Reservation balances and stock-out actions are unavailable.</p>';
    else if(tab==='movement')body=ledger()?movementView():`<h2>Stock Movement</h2>${timeFrame('stockMovementTime',movementFilter,timeFrameDays.stockMovementTime)}
      <p>The current database has no stock movement ledger.</p>`;
    else if(tab==='location')body=stockTool('check','Back to Stock Check')+filters()+`<label>Location<select id="stockLocation"><option value="">Not Assigned</option>${refOptions('location',location,true)}</select></label>
        <div id="stockTable">${table()}</div>`;
    else if(tab==='items')body=stockTool(ledgerCap('receive_stock')?'receive':'references','Back to Management')+filters()+management();
    else if(tab==='input')body=stockTool('history','Back to Stock History')+filters(true)+(ledger()?(item()?history(item()):'<p>Select a model to view original opening balances.</p>'):inputForm());
    else body=seriesDropdowns()+serialPolicyView();
    closeStockCalendar();$('stockContent').innerHTML=body;
    renderCodeEditAction();
    bindPanelPreferences();
    $('stockContent').querySelectorAll('[data-stock-tool]').forEach(b=>b.onclick=()=>moveTo(b.dataset.stockTool));
    if(tab==='references')bindReferencePage();
    else if(tab==='codes'){bindStockCodes();return;}
    else if(tab==='check')bindStockCheck();
    else if(tab==='detail')bindStockDetail();
    else if(tab==='history')bindStockHistory();
    else if(tab==='summary')void bindStockSummary();
    else if(tab==='serial')$('stockSerialSearch').oninput=e=>{snTerm=e.target.value;$('stockSerialResults').innerHTML=serialSearchResults();};
    else if(tab==='receive')bindReceive();
    else if(tab==='reservations'&&ledger())bindReservations();
    else if(tab==='movement'){
      if(ledger())bindMovement();else bindTimeFrame('stockMovementTime',movementFilter);
    }
    else if(tab==='missing'){
      bindRestoreParts();
      $('stockContent').querySelectorAll('[data-missing-filter]').forEach(input=>input.oninput=()=>{
        missingFilter[input.dataset.missingFilter]=input.value;
        $('stockMissingResults').innerHTML=missingResults();bindRestoreParts();
      });
    }else{
      bindFilters();bindInput();bindDropdowns();bindManagement();bindReferences();bindRows();
      if(tab==='dropdowns'){bindSeriesDropdowns();bindSerialPolicy();}
      if($('stockLocation'))$('stockLocation').onchange=e=>{
        location=e.target.value;
        $('stockTable').innerHTML=table();
        bindRows();
      };
    }
    bindStockDates($('stockContent'));
    bindLocationPickers($('stockContent'));
    $('stockContent').querySelectorAll(editFormSelector).forEach(form=>editFormDefaults.set(form,editFormValues(form)));
  }
  function bindRows() {
    $('stockContent').querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>moveTo(state.can_manage?'input':'detail',b.dataset.item));
    $('stockContent').querySelectorAll('[data-stock-detail]').forEach(b=>b.onclick=()=>moveTo('detail',b.dataset.stockDetail,b.dataset.stockPhase));
    $('stockContent').querySelectorAll('[data-expand-model]').forEach(b=>b.onclick=()=>{
      const key=b.dataset.expandModel;
      if(expanded.has(key))expanded.delete(key);else expanded.add(key);
      $('stockTable').innerHTML=table();
      bindRows();
      [...$('stockTable').querySelectorAll('[data-expand-model]')].find(n=>n.dataset.expandModel===key)?.focus({preventScroll:true});
    });
  }
  function clearStockView(){
    $('stockEdit').hidden=true;
    $('stockCodeEditAction').querySelector('button')?.cancelStockHold?.();
    $('stockCodeEditAction').replaceChildren();
    $('stockTabs').replaceChildren();
    $('stockContent').replaceChildren();
  }
  function install(){
    const main=document.querySelector('main');
    if($('keyStock')||!main)return;
    const section=document.createElement('section');
    section.id='keyStock';
    section.className='page';
    section.innerHTML=`<div class="stock-heading"><h1>KeyStock <small id="stockVersion">V1.02</small></h1>
      <div id="stockEditActions"><button class="btn secondary" id="stockEdit" hidden>Hold 3s to Edit</button><span id="stockCodeEditAction"></span>
      <button class="btn secondary" id="stockRefresh">Refresh</button></div></div>
      <div id="stockMessage" class="stock-message" role="status"></div>
      <div class="stock-workspace"><div class="stock-sidebar"><div id="stockTabs" class="stock-tabs" role="navigation" aria-label="KeyStock"></div>
      <button type="button" id="stockSidebarExpand" aria-label="Expand KeyStock sidebar" aria-expanded="false" hidden></button></div>
      <div id="stockContent" class="card"></div></div>`;
    main.append(section);
    $('stockSidebarExpand').onclick=()=>{
      setSidebarCollapsed(false,true);
      $('stockTabs').querySelector('.stock-sidebar-toggle')?.focus();
    };
    new MutationObserver(()=>{
      if(tab==='codes')return;
      bindStockDates($('stockContent'));bindLocationPickers($('stockContent'));
    }).observe($('stockContent'),{childList:true,subtree:true});
    const nav=document.createElement('button');
    nav.type='button';
    nav.innerHTML='<span>KeyStock</span>'+navIcon('M12 2l4 2.3v4.5L12 11 8 8.8V4.3L12 2zM8 4.3l4 2.3 4-2.3m-4 2.3V11m-5 0 4 2.3v4.5L7 20l-4-2.2v-4.5L7 11zm-4 2.3 4 2.3 4-2.3m-4 2.3V20m10-9 4 2.3v4.5L17 20l-4-2.2v-4.5l4-2.3zm-4 2.3 4 2.3 4-2.3m-4 2.3V20');
    nav.dataset.page='keyStock';
    nav.id='keyStockNav';
    nav.onclick=()=>window.KeySuiteApp.showPage('keyStock');
    $('keyAiNavButton')?.before(nav);
    const refreshVisibility=()=>{nav.hidden=!canViewStock()&&!canSummary();};
    refreshVisibility();
    $('stockRefresh').onclick=()=>{if(busyReceiptForm()||!approveLeavingCodes())return;clearSharedDispatch();actionContext=null;movementDraft=null;load();};
    window.addEventListener('KEYSUITE_PAGE_CHANGED',e=>{
      if(e.detail?.page!=='keyStock'){clearSharedDispatch();checkWorkflow=false;actionContext=null;movementDraft=null;return;}
      if(tab==='detail')back();
      if(tab==='check')checkWorkflow=true;
      if(tab==='history')historyFilter.period='1';
      trail.length=0;
      if(state)render();else load();
    });
    window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>{
      refreshVisibility();
      ++authContext;++request;
      stockCodes=null;codeDraft.clear();codeEditing=false;codeSeries=null;codeQuery='';codePage=0;
      state=null;selected='';family='';query='';location='';status=stockStatusPreference();tab='check';trail.length=0;batchEdit=null;
      expanded.clear();expandedConfigurations.clear();editMode=false;editKey='';correction=null;entryId=uid();
      stockFilter=emptyStockFilter();
      historyFilter=emptyHistoryFilter();
      movementFilter={period:'1',from:'',to:'',open:false};
      restoredPreferenceKey='';
      sidebarTabHeights.clear();
      const sidebarKey=statusPreferenceKey();
      let collapsed=false;
      try{collapsed=!!sidebarKey&&localStorage.getItem(sidebarKey.replace(':stock-status:',':stock-sidebar:'))==='collapsed';}catch(_){}
      setSidebarCollapsed(collapsed);
      missingFilter={model:'',series:'',component:''};
      dropdownFilter=['','','',''];
      catalogueSortingOpen=false;
      dropdownSeries='';dropdownKind='critical';dropdownOption='';optionDraft=null;linkDraft=null;
      newestFirst=false;
      actionContext=null;clearSharedDispatch();checkWorkflow=true;
      clearStockView();
      message('');
    });
    window.addEventListener('keysuite-permissions-changed',()=>{
      refreshVisibility();
      state=null;stockCodes=null;codeDraft.clear();codeEditing=false;++authContext;editMode=false;editKey='';optionDraft=null;linkDraft=null;++request;clearSharedDispatch();actionContext=null;movementDraft=null;
      clearStockView();
      if($('keyStock').classList.contains('active'))load();
    });
  }
  window.addEventListener('beforeunload',event=>{if(codeDraft.size){event.preventDefault();event.returnValue='';}});
  window.KeyStock={version:'1.05',fetchStockCodes,approveLeavingCodes,refresh:()=>{if(!approveLeavingCodes())return;clearSharedDispatch();actionContext=null;movementDraft=null;return load();},back,resetTab:()=>{if(!approveLeavingCodes())return;tab='check';checkWorkflow=true;clearSharedDispatch();correction=null;actionContext=null;entryId=uid();render();},stockRows:()=>state?stockRows():[],resolve:(s,d)=>state?resolve(s,d):null};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();

