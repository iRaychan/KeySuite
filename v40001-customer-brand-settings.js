/* KeySuite V4.28.24 — Customer-owned Brand settings with central Supabase Price Preference and strict Role Brand scope.
 * - Brand Margin belongs to Customer + selling Brand only. No global Brand fallback.
 * - Dashboard Brand / Series Settings Save belongs to the currently selected Customer.
 * - Opening/switching a Customer restores that Customer's Brand / Series preference.
 * - Customer list and Key > Customer expose the same preference.
 * - Brand master switch hides a Brand without destroying saved child Series ticks.
 * - Assigned PDF Brand logo fallback remains: selected Brand -> B.G.Reich assigned logo -> native.
 * - CHC mechanical seal display label: Carbon V Silicon Carbide (Ca SiC).
 * Event-driven with bounded deferred refreshes only; no MutationObserver / permanent polling.
 */
(()=>{
  'use strict';
  if(window.top!==window.self||window.__KEYSUITE_V40001_CUSTOMER_BRAND_SETTINGS__)return;
  window.__KEYSUITE_V40001_CUSTOMER_BRAND_SETTINGS__=true;

  const VERSION=window.KEYSUITE_VERSION||'4.28.72';
  const $=id=>document.getElementById(id);
  const norm=v=>String(v??'').trim();
  const low=v=>norm(v).toLowerCase();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const api=()=>window.KeySuiteV394410||window.KeySuiteV39449||window.KeySuiteV39446||window.KeySuiteV39445||window.KeySuiteV39444||window.KeySuiteV3944||window.KeySuiteV3943||window.KeySuiteV3942||window.KeySuiteV3941||window.KeySuiteV391||null;
  const client=()=>window.KeySuiteAuth?.getClient?.()||null;
  const authority=()=>window.KeySuiteAuthority||null;
  const currentRole=()=>norm(authority()?.state?.access?.role||window.KEYSUITE_ACCESS?.role||window.KEYSUITE_PROFILE?.role||'viewer').toLowerCase();
  const isOwnerAccount=()=>currentRole()==='owner';
  const customerSettingsLevel=()=>isOwnerAccount()?'full':String(window.KeySuitePermissions?.level?.('customer_settings',currentRole())||'none').toLowerCase();
  const canEditCustomerSettings=()=>customerSettingsLevel()==='full';
  const accountScopeReady=()=>isOwnerAccount()||authority()?.state?.loaded===true;
  const accountScopeKeys=()=>isOwnerAccount()?[]:(authority()?.scopeKeys?.()||[]).map(String);
  const accountAllows=(brandId,family)=>{
    if(isOwnerAccount())return true;
    const a=authority();if(!a?.state?.loaded)return false;
    const set=new Set(accountScopeKeys()),bid=String(brandId||''),fam=String(family||'').toUpperCase();
    return set.has(`${bid}|*`)||set.has(`${bid}|${fam}`);
  };
  const KEYLARGO_SCOPE_ID='KEYLARGO',GWS_SCOPE_ID='GWS';
  const virtualKeylargo=()=>({id:KEYLARGO_SCOPE_ID,brand_name:'Keylargo',brand_key:'keylargo',brand_type:'house',active:true,virtual:true});
  const virtualGws=()=>({id:GWS_SCOPE_ID,brand_name:'GWS',brand_key:'gws',brand_type:'house',active:true,virtual:true});
  const brands=()=>((api()?.state?.brands)||[]).filter(b=>{
    if(!b||b.active===false)return false;
    const key=low(b.brand_key),name=low(b.brand_name);
    return key!=='keylargo'&&name!=='keylargo'&&key!=='gws'&&name!=='gws';
  }).sort((a,b)=>window.compareBrandPriority(a,b));
  const priceBrands=()=>window.brandDisplayOrder?.([virtualKeylargo(),virtualGws(),...brands()])||[virtualKeylargo(),virtualGws(),...brands()];
  const visibleBrands=()=>{
    const all=brands();
    if(isOwnerAccount())return window.brandDisplayOrder?.(all)||all;
    if(!accountScopeReady())return [];
    const allowed=all.filter(b=>rawEntries().some(e=>String(e.brand.id)===String(b.id)&&accountAllows(b.id,e.family)));
    return window.brandDisplayOrder?.(allowed)||allowed;
  };
  const byId=id=>priceBrands().find(b=>String(b.id)===String(id))||null;
  const bgReich=()=>brands().find(b=>low(b.brand_key)==='b.g.reich'||low(b.brand_name)==='b.g.reich')||null;
  const isMaster=b=>!!b&&(low(b.brand_type)==='master'||low(b.brand_key)==='b.g.reich'||low(b.brand_name)==='b.g.reich');
  const mappings=()=>((api()?.state?.mappings)||[]).filter(m=>m&&m.active!==false);
  const HYDRAULIC_FAMILIES=['CHC','CR','KV','BFI','BFI-A','BGF','BSW','ES','HSC','ISO'];
  const PRICE_GROUPS=['CHC_G1','CHC_G2','CR','KV','BDX','BFI','BGF','BGH','BHI','BGJ','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BRH','BSI','BSV','BSW','ES','HSC','ISO','MOTOR','ENGINE','BASEPLATE','COUPLING','KEYPLC','MANIFOLD','GWS'];
  const priceGroups=()=>{const found=new Set(PRICE_GROUPS);document.querySelectorAll('[data-category-product]').forEach(button=>found.add(normalizeGroup(button.dataset.categoryProduct)));(window.KEYSUITE_SECURE_DATA?.categories||[]).forEach(category=>Object.keys(category?.productRules||{}).forEach(group=>found.add(normalizeGroup(group))));found.delete('GENERAL');found.delete('KEYLAB');return [...found].filter(Boolean)};
  const FAMILIES=HYDRAULIC_FAMILIES;
  const normalizeGroup=v=>String(v??'').trim().toUpperCase().replace(/\s+/g,'_');
  const hydraulicFamily=v=>{
    const g=normalizeGroup(v);
    if(g==='CHC'||g==='CHC_G1'||g==='CHC_G2')return 'CHC';
    if(g==='CR')return 'CR';
    if(g==='KV')return 'KV';
    if(['BFI','BSI','BHI'].includes(g))return g;
    if(['BGF','BSW','ES','HSC','ISO'].includes(g))return g;
    return '';
  };
  const keyOf=(bid,f)=>`${String(bid)}|${String(f).toUpperCase()}`;
  const priceKeyOf=(bid,g)=>`${String(bid)}|${normalizeGroup(g)==='CHC'?'CHC_G2':normalizeGroup(g)}`;
  const normalizedPriceGroup=g=>normalizeGroup(g)==='CHC'?'CHC_G2':normalizeGroup(g);
  const companyId=()=>String(window.KEYSUITE_PROFILE?.company_id||window.KEYSUITE_ACCESS?.company_id||api()?.state?.brands?.[0]?.company_id||'');

  const cache=new Map();
  const pendingReads=new Map();
  let authorityGeneration=0;
  let dashboardCustomerId='';
  let detailCustomerId='';
  let formulaWrapped=false;
  let contextWrapped=false;
  let loadToken=0;

  function markVersion(){
    document.title='KeySuite V'+VERSION;
    document.querySelectorAll('.auth-brand small').forEach(n=>n.textContent='V'+VERSION);
    document.querySelectorAll('.brand small').forEach(n=>n.textContent='Full Suite V'+VERSION);
    document.querySelectorAll('.suite-version').forEach(n=>n.textContent='KeySuite V'+VERSION);
  }
  function customerName(id){return norm(window.KeySuiteApp?.getCustomerById?.(String(id||''))?.company)||'Selected Customer'}
  function selectedDashboardCustomer(){return String($('startCustomer')?.value||'')}
  function rawEntries(){
    if(window.KeySuiteHydraulicRegistry)return brands().flatMap(b=>window.KeySuiteHydraulicRegistry.forBrand(b).map(r=>({brand:b,family:r.family,label:r.label,productGroup:r.group,key:keyOf(b.id,r.group==='CHC_G2'?'CHC':r.group)})));
    const out=[];
    brands().forEach(b=>{
      if(isMaster(b)){
        out.push({brand:b,family:'CHC',productGroup:'CHC_G1',key:keyOf(b.id,'CHC_G1')});
        out.push({brand:b,family:'CHC',productGroup:'CHC_G2',key:keyOf(b.id,'CHC')});
        out.push({brand:b,family:'CR',productGroup:'CR',key:keyOf(b.id,'CR')});
        out.push({brand:b,family:'KV',productGroup:'KV',key:keyOf(b.id,'KV')});
        out.push({brand:b,family:'BFI',productGroup:'BFI',key:keyOf(b.id,'BFI')});
        out.push({brand:b,family:'BSI',productGroup:'BSI',key:keyOf(b.id,'BSI')});
        out.push({brand:b,family:'BHI',productGroup:'BHI',key:keyOf(b.id,'BHI')});
        ['BGF','BSW','ES','HSC'].forEach(f=>out.push({brand:b,family:f,productGroup:f,key:keyOf(b.id,f)}));
        out.push({brand:b,family:'ISO',productGroup:'ISO',key:keyOf(b.id,'ISO')});
        return;
      }
      const groups=mappings().filter(m=>String(m.brand_id)===String(b.id)).map(m=>normalizeGroup(m.master_family));
      // V4.21.02: CHC G1 and G2 are independent hydraulic Selection entries.
      if(groups.includes('CHC_G1'))out.push({brand:b,family:'CHC',productGroup:'CHC_G1',key:keyOf(b.id,'CHC_G1')});
      if(groups.includes('CHC_G2')||groups.includes('CHC'))out.push({brand:b,family:'CHC',productGroup:'CHC_G2',key:keyOf(b.id,'CHC')});
      if(groups.includes('CR'))out.push({brand:b,family:'CR',productGroup:'CR',key:keyOf(b.id,'CR')});
      if(groups.includes('KV'))out.push({brand:b,family:'KV',productGroup:'KV',key:keyOf(b.id,'KV')});
      if(groups.includes('BFI'))out.push({brand:b,family:'BFI',productGroup:'BFI',key:keyOf(b.id,'BFI')});
      ['BGF','BSW','ES','HSC'].filter(f=>groups.includes(f)).forEach(f=>out.push({brand:b,family:f,productGroup:f,key:keyOf(b.id,f)}));
      if(groups.includes('ISO'))out.push({brand:b,family:'ISO',productGroup:'ISO',key:keyOf(b.id,'ISO')});
    });
    return out;
  }
  function allEntries(){
    const out=rawEntries();
    if(isOwnerAccount())return out;
    if(!accountScopeReady())return [];
    return out.filter(e=>roleAllowsPrice(e.brand.id,e.productGroup||e.family));
  }

  function rawPriceEntries(){
    const out=[];
    brands().forEach(b=>{
      if(isMaster(b)){
        out.push({brand:b,priceGroup:'CHC_G1',family:'CHC',selectionKey:keyOf(b.id,'CHC_G1'),key:priceKeyOf(b.id,'CHC_G1')});
        out.push({brand:b,priceGroup:'CHC_G2',family:'CHC',selectionKey:keyOf(b.id,'CHC'),key:priceKeyOf(b.id,'CHC_G2')});
        out.push({brand:b,priceGroup:'CR',family:'CR',selectionKey:keyOf(b.id,'CR'),key:priceKeyOf(b.id,'CR')});
        out.push({brand:b,priceGroup:'KV',family:'KV',selectionKey:keyOf(b.id,'KV'),key:priceKeyOf(b.id,'KV')});
        out.push({brand:b,priceGroup:'BFI',family:'BFI',selectionKey:keyOf(b.id,'BFI'),key:priceKeyOf(b.id,'BFI')});
        out.push({brand:b,priceGroup:'BSV',family:'BSV',selectionKey:'',key:priceKeyOf(b.id,'BSV')});
        out.push({brand:b,priceGroup:'BSW',family:'BSW',selectionKey:keyOf(b.id,'BSW'),key:priceKeyOf(b.id,'BSW')});
        out.push({brand:b,priceGroup:'BGF',family:'BGF',selectionKey:keyOf(b.id,'BGF'),key:priceKeyOf(b.id,'BGF')});
        out.push({brand:b,priceGroup:'BGJ',family:'BGJ',selectionKey:'',key:priceKeyOf(b.id,'BGJ')});
        out.push({brand:b,priceGroup:'BSI',family:'BSI',selectionKey:keyOf(b.id,'BSI'),key:priceKeyOf(b.id,'BSI')});
        out.push({brand:b,priceGroup:'BHI',family:'BHI',selectionKey:keyOf(b.id,'BHI'),key:priceKeyOf(b.id,'BHI')});
        out.push({brand:b,priceGroup:'ES',family:'ES',selectionKey:keyOf(b.id,'ES'),key:priceKeyOf(b.id,'ES')});
        out.push({brand:b,priceGroup:'HSC',family:'HSC',selectionKey:keyOf(b.id,'HSC'),key:priceKeyOf(b.id,'HSC')});
        out.push({brand:b,priceGroup:'ISO',family:'ISO',selectionKey:keyOf(b.id,'ISO'),key:priceKeyOf(b.id,'ISO')});
        out.push({brand:b,priceGroup:'MOTOR',family:'MOTOR',selectionKey:'',key:priceKeyOf(b.id,'MOTOR'),label:'Motor'});
        out.push({brand:b,priceGroup:'ENGINE',family:'ENGINE',selectionKey:'',key:priceKeyOf(b.id,'ENGINE'),label:'Engine'});
        return;
      }
      const groups=[...new Set(
        mappings().filter(m=>String(m.brand_id)===String(b.id))
          .map(m=>normalizedPriceGroup(m.master_family))
          .filter(g=>priceGroups().includes(g))
      )];
      groups.forEach(g=>out.push({
        brand:b,
        priceGroup:g,
        family:g==='ES'?'ES':g==='ISO'?'ISO':g==='BGF'?'BGF':g==='BFI'?'BFI':g==='KV'?'KV':g==='CR'?'CR':g==='MOTOR'?'MOTOR':g==='ENGINE'?'ENGINE':'CHC',
        selectionKey:g==='CHC_G1'?keyOf(b.id,'CHC_G1'):g==='CHC_G2'?keyOf(b.id,'CHC'):g==='CR'?keyOf(b.id,'CR'):g==='KV'?keyOf(b.id,'KV'):g==='BFI'?keyOf(b.id,'BFI'):g==='ES'?keyOf(b.id,'ES'):g==='ISO'?keyOf(b.id,'ISO'):'',
        key:priceKeyOf(b.id,g),
        label:g==='MOTOR'?'Motor':''
      }));
    });
    const keylargo=virtualKeylargo();
    [
      ['BASEPLATE','BASEPLATE','Baseplate'],
      ['COUPLING','COUPLING','Coupling'],
      ['KEYPLC','KEYPLC','KeyPLC Panel'],
      ['MANIFOLD','MANIFOLD','Manifold']
    ].forEach(([group,family,label])=>out.push({brand:keylargo,priceGroup:group,family,selectionKey:'',key:priceKeyOf(keylargo.id,group),label}));
    const gws=virtualGws();
    out.push({brand:gws,priceGroup:'GWS',family:'TANK',selectionKey:'',key:priceKeyOf(gws.id,'GWS'),label:'GWS Tank'});
    for(const brand of brands().filter(brand=>isMaster(brand)||brand.brand_key==='dp')){
      for(const entry of api()?.brandFamilies?.(brand)||[]){
        const group=normalizedPriceGroup(entry.productGroup||entry.family),key=priceKeyOf(brand.id,group);
        if(out.some(row=>row.key===key))continue;
        out.push({brand,priceGroup:group,family:entry.family,selectionKey:'',key,label:entry.label});
      }
    }
    const master=brands().find(isMaster),existing=new Set(out.map(entry=>normalizedPriceGroup(entry.priceGroup)));
    if(master)priceGroups().filter(group=>!existing.has(group)).forEach(group=>out.push({brand:master,priceGroup:group,family:group,selectionKey:group==='ISO'?keyOf(master.id,'ISO'):'',key:priceKeyOf(master.id,group),label:priceGroupLabel(group)}));
    // Selection eligibility comes from the same commercial registry as Quick Selection.
    rawEntries().forEach(entry=>{
      const key=priceKeyOf(entry.brand.id,entry.productGroup||entry.family);
      let row=out.find(e=>e.key===key);
      if(!row){row={brand:entry.brand,priceGroup:entry.productGroup||entry.family,key};out.push(row)}
      row.family=entry.family;row.selectionKey=entry.key;if(entry.label)row.label=entry.label;
    });
    return out;
  }
  function allPriceEntries(){
    const seen=new Set();
    return rawPriceEntries().filter(e=>{if(seen.has(e.key))return false;seen.add(e.key);return isOwnerAccount()||roleAllowsPrice(e.brand.id,e.priceGroup)});
  }
  function visiblePriceBrands(){
    const allowed=new Set(allPriceEntries().map(e=>String(e.brand.id)));
    return priceBrands().filter(b=>allowed.has(String(b.id)));
  }
  function priceGroupLabel(group){
    return ({CHC_G1:'CHC C4',CHC_G2:'CHC C6',CR:'CR',KV:'KV',BFI:'BFI',BGF:'BGF',ES:'End Suction',ISO:'ISO',MOTOR:'Motor',BASEPLATE:'Baseplate',COUPLING:'Coupling',KEYPLC:'KeyPLC Panel',MANIFOLD:'Manifold',GWS:'GWS Tank'})[normalizedPriceGroup(group)]||String(group||'').replace(/_/g,' ');
  }
  function priceEntrySeriesLabel(entry){
    if(entry.label)return String(entry.label);
    const series=seriesLabel(entry.brand,entry.family,entry.priceGroup);
    return `${series}${series&&series!==priceGroupLabel(entry.priceGroup)?` · ${priceGroupLabel(entry.priceGroup)}`:''}`;
  }
  function seriesLabel(b,f,productGroup=''){
    const group=normalizeGroup(productGroup||f)||String(f||'').toUpperCase();
    try{return norm(api()?.brandSeriesFor?.(b,group))||norm(api()?.brandContext?.(b.id,f,'',group)?.brandSeries)||f}catch(_){return f}
  }
  function priceGroupsForBrand(brandId){
    return [...new Set(mappings().filter(m=>String(m.brand_id)===String(brandId)).map(m=>{
      const group=normalizeGroup(m.master_family);
      return group==='CHC'?'CHC_G2':group;
    }).filter(Boolean))];
  }
  function noHydraulicStatus(brandId){
    const groups=priceGroupsForBrand(brandId);
    return 'No hydraulic Selection series configured for this Brand.';
  }
  function normalizeFeatures(raw){
    const features=raw&&typeof raw==='object'?raw:{};
    const metering=features.tesk_metering&&typeof features.tesk_metering==='object'?features.tesk_metering:{};
    const enabled=!!metering.enabled;
    return {
      ...features,
      tesk_metering:{enabled,chemical_selection:enabled&&!!metering.chemical_selection}
    };
  }
  function defaultPreference(){
    const brand_enabled={};visiblePriceBrands().forEach(b=>brand_enabled[String(b.id)]=true);
    // V4.15.07: Customer Price and Curve preferences are opt-in.
    // New / unset customers start with every Price and Curve checkbox OFF.
    return {
      keys:[],
      price_keys:[],
      brand_enabled,
      features:normalizeFeatures(null),
      exists:false,
      _hiddenKeys:[],
      _hiddenPriceKeys:[],
      _readError:'',
      _source:'supabase'
    };
  }
  function normalizePreference(raw,exists=true){
    const def=defaultPreference();
    if(raw==null)return def;
    if(Array.isArray(raw))raw={keys:raw};
    if(typeof raw!=='object')return def;

    const rawSelValid=new Set(rawEntries().map(e=>e.key)),visibleSelValid=new Set(allEntries().map(e=>e.key));
    const rawPriceValid=new Set(rawPriceEntries().map(e=>e.key)),visiblePriceValid=new Set(allPriceEntries().map(e=>e.key));

    const fullKeys=Array.isArray(raw.keys)
      ?raw.keys.map(String).filter(k=>rawSelValid.has(k))
      :[...def.keys,...def._hiddenKeys];
    const fullPriceKeys=Array.isArray(raw.price_keys)
      ?raw.price_keys.map(String).filter(k=>rawPriceValid.has(k))
      :[...def.price_keys,...def._hiddenPriceKeys];

    // Keep Selection memory even when Price is OFF.
    // isSelectionAllowed() applies Price as the live master gate.
    const keys=fullKeys.filter(k=>visibleSelValid.has(k));
    const price_keys=fullPriceKeys.filter(k=>visiblePriceValid.has(k));
    const hiddenKeys=fullKeys.filter(k=>!visibleSelValid.has(k));
    const hiddenPriceKeys=fullPriceKeys.filter(k=>!visiblePriceValid.has(k));

    const brand_enabled={};visiblePriceBrands().forEach(b=>brand_enabled[String(b.id)]=true);
    return {keys,price_keys,brand_enabled,features:normalizeFeatures(raw.features),exists,_hiddenKeys:hiddenKeys,_hiddenPriceKeys:hiddenPriceKeys,_readError:raw?._readError||'',_source:raw?._source||'supabase'};
  }

  const localKey=cid=>`keysuite-v3964-customer-brand-series-${cid||'none'}`;
  function missingPreferenceRpc(error){
    const code=String(error?.code||'').toUpperCase(),msg=String(error?.message||error||'').toLowerCase();
    return code==='PGRST202'||code==='42883'||msg.includes('could not find the function')||msg.includes('schema cache')||msg.includes('does not exist');
  }
  async function readCentralPreference(cid){
    const c=client();if(!c)throw new Error('Secure database connection is not ready.');
    let result=await c.rpc('keysuite_get_customer_price_preference_v41710',{p_customer_id:cid});
    if(result.error&&missingPreferenceRpc(result.error)){
      // Installation fallback only. Once V41710 SQL is installed, this path is not used.
      result=await c.rpc('keysuite_get_customer_quick_preference_v41705',{p_customer_id:cid});
      if(result.error&&missingPreferenceRpc(result.error)){
        result=await c.rpc('keysuite_get_customer_quick_preference_v3963',{p_customer_id:cid});
      }
    }
    if(result.error)throw result.error;
    return result.data;
  }
  function loadPreference(cid,{force=false}={}){
    cid=String(cid||'');
    if(pendingReads.has(cid))return pendingReads.get(cid);
    const task=readPreference(cid,force,authorityGeneration);
    pendingReads.set(cid,task);
    const clear=()=>{if(pendingReads.get(cid)===task)pendingReads.delete(cid)};
    task.then(clear,clear);
    return task;
  }
  async function readPreference(cid,force,generation){
    cid=String(cid||'');if(!cid)return defaultPreference();
    if(cache.has(cid)&&!force)return cache.get(cid);
    let raw=null,exists=false,readError='';
    try{
      const data=await readCentralPreference(cid);
      if(data!=null){raw=data;exists=true}
    }catch(e){
      readError=String(e?.message||e||'Customer Price Preference could not be loaded.');
      console.warn('V4.17.03 central customer preference read:',e);
    }

    // IMPORTANT: localStorage is no longer an authority source for Price Preference.
    // It remains only a successful-save backup. Cross-user pricing must come from Supabase.
    const normalized=normalizePreference(raw,exists);
    normalized._readError=readError;
    normalized._source='supabase';
    if(generation!==authorityGeneration)return {...normalized,_readError:'Account permissions changed.'};
    cache.set(cid,normalized);
    try{window.dispatchEvent(new CustomEvent('KEYSUITE_CUSTOMER_BRAND_PREFERENCE_CHANGED',{detail:{customerId:cid,source:'supabase',error:readError}}))}catch(_){}
    return normalized;
  }
  async function savePreference(cid,pref){
    cid=String(cid||'');if(!cid)throw new Error('Select a customer before saving Brand / Series preference.');
    const prior=cache.get(cid)||defaultPreference(),hiddenKeys=prior._hiddenKeys||[],hiddenPriceKeys=prior._hiddenPriceKeys||[];
    const payload={
      keys:[...new Set([...(pref?.keys||[]).map(String),...hiddenKeys.map(String)])],
      price_keys:[...new Set([...(pref?.price_keys||[]).map(String),...hiddenPriceKeys.map(String)])],
      brand_enabled:{},
      features:normalizeFeatures(pref?.features??prior.features)
    };
    visiblePriceBrands().forEach(b=>payload.brand_enabled[String(b.id)]=true);

    // V4.17.10 generic Supabase store accepts virtual / non-hydraulic keys.
    const c=client();if(!c)throw new Error('Secure database connection is not ready.');
    const customer=window.KeySuiteApp?.getCustomerById?.(cid);
    const changedPrice=JSON.stringify([...payload.price_keys].sort())!==JSON.stringify([...(prior.price_keys||[]),...hiddenPriceKeys].sort());
    if(customer?.staffProfileId&&changedPrice){
      await window.KeySuiteStaffCustomerPricing.edit(customer,{preferences:payload});
      return payload;
    }
    const {data,error}=await c.rpc('keysuite_save_customer_price_preference_v41710',{p_customer_id:cid,p_selection:payload});
    if(error){
      if(missingPreferenceRpc(error))throw new Error('V4.17.10 Customer Price Preference database is not installed. Run supabase/migrations/V41710_GENERIC_CUSTOMER_PRICE_PREFERENCE.sql.');
      throw error;
    }

    const saved=normalizePreference(payload,true);saved._readError='';saved._source='supabase';
    cache.set(cid,saved);
    try{localStorage.setItem(localKey(cid),JSON.stringify(payload))}catch(_){}
    try{window.dispatchEvent(new CustomEvent('KEYSUITE_CUSTOMER_BRAND_PREFERENCE_CHANGED',{detail:{customerId:cid,source:'supabase'}}))}catch(_){}
    return data||payload;
  }

  function injectStyle(){
    if($('ksV3964CustomerBrandStyle'))return;
    const s=document.createElement('style');s.id='ksV3964CustomerBrandStyle';s.textContent=`
      .v3964-brand-master{display:flex!important;align-items:center;gap:7px;margin:0 0 6px;font-size:12px;font-weight:800;color:#17365d;cursor:pointer}
      .v3964-brand-master input{width:auto!important;min-height:0!important;margin:0!important;pointer-events:auto!important}
      .ks39442-pref-brand.v3964-brand-off{background:#f7f8fa}.ks39442-pref-brand.v3964-brand-off .ks39442-check{opacity:.55}
      .v3964-customer-pref{margin-top:16px;border-top:1px solid #dbe4ed;padding-top:16px}.v3964-customer-pref h3{margin:0;color:#17365d}
      .v3964-pref-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-top:10px}
      .v3964-pref-card{border:1px solid #dbe4ed;border-radius:9px;background:#fff;padding:9px}.v3964-pref-card.off{background:#f7f8fa}.v3964-pref-card.off .v3964-series{opacity:.55}
      .v3964-series{display:flex;align-items:center;gap:7px;font-size:12px;margin:6px 0}.v3964-series input,.v3964-pref-card input{width:auto!important;min-height:0!important;margin:0!important}
      .v41501-authorized{font-size:10px;font-weight:800;color:#2d6a4f;margin-left:auto;white-space:nowrap}.v41501-no-series{font-size:11px;color:#64748b;margin:8px 0 2px;line-height:1.35}
      .v3964-pref-grid,#ks39442PrefGrid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;align-items:stretch}
      .v3964-pref-card,.ks39442-pref-brand{min-width:0!important;max-width:100%!important;overflow:hidden!important;box-sizing:border-box!important}
      .v3964-brand-master{display:flex!important;align-items:center!important;gap:8px!important;min-width:0!important}
      .v3964-brand-master b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .v41710-brand-toggle-wrap{display:flex;align-items:center;gap:7px;min-width:0;cursor:pointer}
      .v41710-brand-toggle-wrap input{width:auto!important;min-height:0!important;margin:0!important}
      .v41710-brand-toggle-note{font-size:9px;color:#64748b;font-weight:700;white-space:nowrap}
      .v41504-pref-head,.v41504-pref-row{display:grid;grid-template-columns:minmax(0,1fr) 54px 66px;column-gap:8px;align-items:center;width:100%;min-width:0;box-sizing:border-box}
      .v41504-pref-head{font-size:10px;font-weight:800;color:#64748b;border-bottom:1px solid #e5edf5;padding:6px 0}
      .v41504-pref-head span:nth-child(2),.v41504-pref-head span:nth-child(3){text-align:center;white-space:nowrap}
      .v41504-pref-row{font-size:12px;padding:7px 0;border-bottom:1px solid #f0f3f6}.v41504-pref-row:last-child{border-bottom:0}
      .v41504-pref-row>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:2px}
      .v41504-pref-row label{display:flex;justify-content:center;align-items:center;margin:0;min-width:0}.v41504-pref-row input{width:auto!important;min-height:0!important;margin:0!important}
      .v41504-disabled{opacity:.45}.v41504-no-curve{font-size:10px;color:#64748b;text-align:center;line-height:1.15;white-space:normal;overflow-wrap:anywhere}
      .v41506-price-head,.v41506-price-row{display:grid;grid-template-columns:minmax(0,1fr) 68px;gap:10px;align-items:center;width:100%;box-sizing:border-box}
      .v41506-selection-head,.v41506-selection-row{display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:10px;align-items:center;width:100%;box-sizing:border-box}
      .v41506-price-head,.v41506-selection-head{padding:6px 0;border-bottom:1px solid #e5edf5;font-size:10px;font-weight:800;color:#64748b}
      .v41506-price-head span:last-child,.v41506-selection-head span:last-child{text-align:center}
      .v41506-price-row,.v41506-selection-row{padding:8px 0;border-bottom:1px solid #f0f3f6;font-size:12px}
      .v41506-price-row:last-child,.v41506-selection-row:last-child{border-bottom:0}
      .v41506-price-row>span,.v41506-selection-row>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .v41506-price-row label,.v41506-selection-row label{display:flex;align-items:center;justify-content:center;margin:0}
      .v41506-price-row input,.v41506-selection-row input{width:auto!important;min-height:0!important;margin:0!important}
      .v41506-empty{grid-column:1/-1;border:1px dashed #cbd5e1;border-radius:9px;padding:12px;color:#64748b;background:#f8fafc;font-size:12px}
      @media (max-width:900px){.v3964-pref-grid,#ks39442PrefGrid{grid-template-columns:1fr!important}}
      @media (max-width:520px){.v41504-pref-head,.v41504-pref-row{grid-template-columns:minmax(0,1fr) 48px 58px;column-gap:5px}.v41501-authorized{font-size:9px}}
      .v3964-pref-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.v3964-pref-status{font-size:12px;color:#64748b}
      .v3964-customer-margin-note{font-size:11px;color:#64748b;margin-top:3px}
    `;document.head.appendChild(s);
  }

  function zeroGlobalBrandMargins(){
    const a=api();if(!a?.state?.brands)return;a.state.brands.forEach(b=>{b.brand_premium=0});
  }
  function removeGlobalBrandMarginUi(){
    $('v394412PremiumCard')?.remove();
    const rows=$('v391DefaultMarginRows');if(rows){const card=rows.closest('.v391-card,.card')||rows.parentElement;card?.remove()}
    document.querySelectorAll('#brandManagement .v391-card,#generalPriceList .v391-card,#generalPriceList .card').forEach(card=>{const t=norm(card.textContent);if(/Default Brand Margin|Brand Premium|Global Brand Margin/i.test(t)&&!card.querySelector('#v391CustomerMarginGrid'))card.remove()});
  }
  function decorateCustomerMarginUi(){
    const section=$('v391CustomerBrandPricing');if(!section)return;
    const h=section.querySelector('h3');if(h)h.textContent='Customer Brand Margin';
    const muted=section.querySelector('.muted');if(muted)muted.textContent='Each customer has an independent margin for each selling Brand. If no value is stored, the margin is 0%.';
    const cid=String($('companySettingsCompanySelect')?.value||'');
    section.querySelectorAll('.v391-customer-margin').forEach(input=>{
      const bid=String(input.dataset.brandId||''),key=`${cid}::${bid}`,has=api()?.state?.customerMargins?.has?.(key),v=has?Number(api().state.customerMargins.get(key)||0)*100:0;
      if(!has&&Number(input.value||0)!==0)input.value='0.0';
      const note=input.closest('.v391-margin-item')?.querySelector('.v391-margin-default');if(note){note.className='v3964-customer-margin-note';note.textContent=has?`Saved for ${customerName(cid)} · ${v.toFixed(1)}%`:'0% for this customer';}
      const label=input.closest('.v391-margin-item')?.querySelector('label');if(label){const b=byId(bid);if(b)label.textContent=`${b.brand_name} Margin`}
    });
  }
  function wrapFormula(){
    if(formulaWrapped||!window.KeySuitePricing?.formula)return;
    const original=window.KeySuitePricing.formula.bind(window.KeySuitePricing);
    window.KeySuitePricing.formula=(...args)=>{
      let text=String(original(...args)||'').replace(/Customer Brand Margin/gi,'__KEYSUITE_CBM__').replace(/Brand Premium/gi,'Customer Brand Margin').replace(/Brand Margin/gi,'Customer Brand Margin').replace(/__KEYSUITE_CBM__/g,'Customer Brand Margin');
      if(!/Customer Brand Margin/i.test(text))text=text.replace(/(\+\s*Transport)/i,'$1 → ÷ (1 − Customer Brand Margin)');
      return text;
    };
    formulaWrapped=true;
  }
  function normalizeVisibleFormula(){
    document.querySelectorAll('body *').forEach(n=>{if(n.children.length||!n.textContent||n.closest('#staffManagement'))return;const t=n.textContent;if(!/(Brand Premium|Brand Margin)/i.test(t))return;if(!/(Transport|Commission|Margin|Quote)/i.test(t)&&!n.closest('#v391CustomerBrandPricing'))return;n.textContent=t.replace(/Customer Brand Margin/gi,'__KEYSUITE_CBM__').replace(/Brand Premium/gi,'Customer Brand Margin').replace(/Brand Margin/gi,'Customer Brand Margin').replace(/__KEYSUITE_CBM__/g,'Customer Brand Margin')});
  }

  function wrapBrandContext(){
    if(contextWrapped)return;const a=api(),original=a?.brandContext?.bind(a);if(!a||!original)return;
    a.brandContext=(...args)=>{const ctx=original(...args);if(!ctx)return ctx;if(!norm(ctx.logo)){const bg=bgReich();if(bg?.logo_data)ctx.logo=String(bg.logo_data)}return ctx};
    a.effectiveBrandLogo=brandId=>norm(byId(brandId)?.logo_data)||norm(bgReich()?.logo_data)||'';
    window.KeySuiteV394412=a;contextWrapped=true;
  }
  function logoStatus(brand){
    const bg=bgReich();if(brand?.logo_data)return 'Assigned Brand logo. Pump technical PDF output uses this logo.';
    if(isMaster(brand))return 'No assigned B.G.Reich logo. Native B.G.Reich report logo is the final fallback.';
    return bg?.logo_data?`No logo assigned to ${brand?.brand_name||'this Brand'}. PDF uses the assigned B.G.Reich logo.`:'No Brand logo assigned. PDF uses the native B.G.Reich report logo.';
  }
  function decorateLogoPanel(){
    const select=$('v392LogoBrandSelect'),preview=$('v392BrandLogoPreview'),status=$('v393BrandLogoStatus');if(!select||!preview)return;
    const brand=byId(select.value);if(!brand)return;const bg=bgReich();
    if(brand.logo_data)preview.src=brand.logo_data;else if(!isMaster(brand)&&bg?.logo_data)preview.src=bg.logo_data;
    if(status)status.textContent=logoStatus(brand);
    const canEdit=!select.disabled;[$('v392UploadLogo'),$('v392RemoveLogo'),$('v392SaveLogo')].forEach(b=>{if(b)b.disabled=!canEdit});
  }
  async function saveLogo(){
    const select=$('v392LogoBrandSelect'),preview=$('v392BrandLogoPreview'),brand=byId(select?.value);if(!brand||!preview||$('v392SaveLogo')?.disabled)return;
    const c=client();if(!c)return;const remove=preview.dataset.remove==='1',logo=remove?'':(preview.dataset.pending||brand.logo_data||'');
    let q=c.from('ks_oem_brands').update({logo_data:logo,updated_at:new Date().toISOString()}).eq('id',brand.id);if(brand.company_id)q=q.eq('company_id',brand.company_id);const {error}=await q;
    if(error){const m=$('v391BrandMessage');if(m)m.textContent=error.message||String(error);return}
    brand.logo_data=logo;preview.dataset.pending='';preview.dataset.remove='';const m=$('v391BrandMessage');if(m)m.textContent=`${brand.brand_name} logo saved.`;
    try{await api()?.loadData?.({force:true})}catch(_){}setTimeout(refresh,0);
  }

  function sealLabel(){
    ['sealFaces','productSeal'].forEach(id=>{const opt=$(id)?.querySelector('option[value="Car/Cer"]');if(opt)opt.textContent='Carbon V Silicon Carbide (Ca SiC)'});
    ['selectorFrame','productSelectorFrame'].forEach(id=>{try{const d=$(id)?.contentDocument,opt=d?.querySelector('option[value="Car/Cer"]');if(opt)opt.textContent='Carbon V Silicon Carbide (Ca SiC)'}catch(_){}});
  }

  // V4.16.03: Dashboard Quick Selection Brand / Series UI is owned by
  // v40201-quick-selection.js (user preference within Role/Owner authority).
  // Customer Brand settings must never rename, hide, rebuild or filter that panel.
  function dashboardPrefTitle(cid){ return true; }

  function renderDashboardPreference(pref=cache.get(dashboardCustomerId)||defaultPreference()){ return true; }
  function cardBrand(card){
    const name=norm(card?.querySelector(':scope > b,:scope > .v3964-brand-master b')?.textContent||'');return brands().find(b=>low(b.brand_name)===low(name))||null;
  }
  function collectDashboardPreference(){
    const keys=[...document.querySelectorAll('#ks39442PrefGrid input[data-pref-key]')].filter(x=>x.checked&&!x.disabled).map(x=>String(x.dataset.prefKey||''));
    const price_keys=[...document.querySelectorAll('#ks39442PrefGrid input[data-v41504-price-key]')].filter(x=>x.checked).map(x=>String(x.dataset.v41504PriceKey||''));
    return {keys,price_keys,brand_enabled:{},exists:true};
  }
  function decorateDashboardCards(pref){ return true; }
  function applyDashboardPreference(pref=cache.get(dashboardCustomerId)||defaultPreference()){ return true; }
  function applyResultVisibility(pref=cache.get(dashboardCustomerId)||defaultPreference()){ return true; }
  function prepareDashboardRun(){ return true; }
  async function loadDashboardCustomer(cid,{force=false}={}){
    cid=String(cid||'');dashboardCustomerId=cid;const token=++loadToken;dashboardPrefTitle(cid);
    if(!cid){applyDashboardPreference(defaultPreference());const st=$('ksDutyStatus');if(st)st.textContent='Select a customer to use customer Brand / Series preference.';return}
    const pref=await loadPreference(cid,{force});if(token!==loadToken)return;applyDashboardPreference(pref);
    const st=$('ksDutyStatus');if(st)st.textContent=`Brand / Series preference loaded for ${customerName(cid)}.`;
    setTimeout(()=>applyDashboardPreference(pref),80);setTimeout(()=>applyDashboardPreference(pref),350);
  }
  async function saveDashboard(){ return true; }

  function pricePreferenceEditorHtml(cid){
    const pref=cache.get(String(cid))||defaultPreference(),priceSet=new Set(pref.price_keys||[]),editable=canEditCustomerSettings();
    const cards=pricePreferenceCards(priceSet,editable,visiblePriceBrands(),allPriceEntries());
    const metering=normalizeFeatures(pref.features).tesk_metering;
    const meteringCard=`<div class="v3964-pref-card v42801-special-module">
      <div class="v3964-brand-master"><b>TESK</b><span class="v41501-authorized">KeyBot Special Module</span></div>
      <div class="v41506-price-head"><span>Feature</span><span>Assigned</span></div>
      <div class="v41506-price-row"><span><b>Chemical Pump</b><small style="display:block;font-weight:400;color:#60758a">TESK chemical dosing / metering pump selection in KeyBot</small></span><label><input type="checkbox" data-v42801-tesk-metering="1" ${metering.enabled?'checked':''} ${editable?'':'disabled'}></label></div>
      <div class="v41506-price-row"><span><b>Chemical / Material Selection</b><small style="display:block;font-weight:400;color:#60758a">Medium + concentration + temperature compatibility</small></span><label><input type="checkbox" data-v42801-tesk-chemical="1" ${metering.chemical_selection?'checked':''} ${editable&&metering.enabled?'':'disabled'}></label></div>
    </div>`;
    return `<div class="v391-note" style="margin-bottom:10px"><b>Customer Brand Assignment:</b> every checked Price row is assigned to this Customer. When this Customer is selected in Quick Selection, the Left Panel shows only the intersection of the user's Role Brand Assigned and these checked Brand / Series rows.</div>
      <div class="v3964-pref-grid">${cards||'<div class="v41506-empty">No Role-authorized Price Groups are available.</div>'}${meteringCard}</div>
      <div class="v3964-pref-actions"><button class="btn" type="button" data-v41506-save-price="1" ${editable?'':'disabled'}>${editable?'Save Customer Assignment':'View Only'}</button><span class="v3964-pref-status" data-v41506-price-status></span></div>`;
  }

  function pricePreferenceCards(priceSet,editable,displayBrands,entries,staff=false){
    return displayBrands.map(b=>{
      const bid=String(b.id),rows=entries.filter(e=>String(e.brand.id)===bid).sort((a,b)=>priceEntrySeriesLabel(a).localeCompare(priceEntrySeriesLabel(b),undefined,{numeric:true,sensitivity:'base'}));
      if(!rows.length)return '';
      const checkedCount=rows.filter(e=>priceSet.has(e.key)).length,allChecked=checkedCount===rows.length&&rows.length>0;
      return `<div class="v3964-pref-card" data-v41506-price-brand="${esc(bid)}">
        <div class="v3964-brand-master">
          <label class="v41710-brand-toggle-wrap" title="${editable?'Tick / untick all listed series under this Brand':'View only'}">
            <input type="checkbox" data-v41710-price-brand-toggle="${esc(bid)}" ${allChecked?'checked':''} ${editable?'':'disabled'}>
            <b>${esc(b.brand_name)}</b>
          </label>
          <span class="v41710-brand-toggle-note">All Series</span>
          ${staff?'':'<span class="v41501-authorized">Role Authorized</span>'}
        </div>
        <div class="v41506-price-head"><span>Brand Series</span><span>Price</span></div>
        ${rows.map(e=>`<div class="v41506-price-row">
          <span><b>${esc(priceEntrySeriesLabel(e))}</b></span>
          <label title="${editable?(staff?'Include this series in the Staff profile':'Allow price and quotation for this customer'):'View only'}"><input type="checkbox" aria-label="${esc(b.brand_name+' '+priceEntrySeriesLabel(e))}" data-v41506-price-key="${esc(e.key)}" ${priceSet.has(e.key)?'checked':''} ${editable?'':'disabled'}></label>
        </div>`).join('')}
      </div>`;
    }).filter(Boolean).join('');
  }

  function mountStaffPricePreferences(host,keys,editable){
    const entries=[...new Map(rawPriceEntries().map(entry=>[entry.key,entry])).values()];
    const displayBrands=[...new Map(entries.map(entry=>[String(entry.brand.id),entry.brand])).values()];
    if(!displayBrands.length){
      host.textContent='The shared Brand / Series catalogue is unavailable.';
      return null;
    }
    host.innerHTML=`<div class="v3964-pref-grid">${pricePreferenceCards(new Set(keys||[]),editable,displayBrands,entries,true)}</div>`;
    host.onchange=event=>{
      const master=event.target.closest('[data-v41710-price-brand-toggle]');
      if(master)master.closest('[data-v41506-price-brand]').querySelectorAll('[data-v41506-price-key]').forEach(row=>{row.checked=master.checked});
      syncPriceBrandToggles(host);
    };
    // Preserve selections for archived series that are absent from the current catalogue.
    const visible=new Set(entries.map(entry=>entry.key));
    syncPriceBrandToggles(host);
    return ()=>[...(keys||[]).filter(key=>!visible.has(key)),
      ...Array.from(host.querySelectorAll('[data-v41506-price-key]:checked'),row=>row.dataset.v41506PriceKey)].sort();
  }

  function selectionPreferenceEditorHtml(cid){
    const pref=cache.get(String(cid))||defaultPreference(),priceSet=new Set(pref.price_keys||[]),selectionSet=new Set(pref.keys||[]);
    const cards=visibleBrands().map(b=>{
      const bid=String(b.id);
      // Left Customer page only shows series whose Price is authorized.
      const rows=allPriceEntries().filter(e=>String(e.brand.id)===bid&&!!e.selectionKey&&priceSet.has(e.key));
      if(!rows.length)return '';
      return `<div class="v3964-pref-card" data-v41506-selection-brand="${esc(bid)}">
        <div class="v3964-brand-master"><b>${esc(b.brand_name)}</b><span class="v41501-authorized">Price Authorized</span></div>
        <div class="v41506-selection-head"><span>Brand Series</span><span>Selection</span></div>
        ${rows.map(e=>`<div class="v41506-selection-row">
          <span><b>${esc(priceEntrySeriesLabel(e))}</b></span>
          <label title="Show this Brand / Series in Quick Selection"><input type="checkbox" data-v41506-selection-key="${esc(e.selectionKey)}" ${selectionSet.has(e.selectionKey)?'checked':''}></label>
        </div>`).join('')}
      </div>`;
    }).filter(Boolean).join('');
    return `<div class="v3964-pref-grid">${cards||'<div class="v41506-empty">No Price-authorized Curve / Quick Selection series are available. Enable Price first under Key → Customer.</div>'}</div>
      <div class="v3964-pref-actions"><button class="btn" type="button" data-v41506-save-selection="1">Save Curve Preference</button><span class="v3964-pref-status" data-v41506-selection-status></span></div>`;
  }

  function syncPriceBrandToggles(root){
    if(!root)return;
    root.querySelectorAll('[data-v41710-price-brand-toggle]').forEach(master=>{
      const bid=String(master.dataset.v41710PriceBrandToggle||'');
      const card=master.closest('[data-v41506-price-brand]')||root;
      const rows=[...card.querySelectorAll('[data-v41506-price-key]')];
      const checked=rows.filter(x=>x.checked).length;
      master.checked=rows.length>0&&checked===rows.length;
      master.indeterminate=checked>0&&checked<rows.length;
    });
  }

  async function savePriceOnly(cid,root){
    const prior=cache.get(String(cid))||await loadPreference(cid);
    const price_keys=[...root.querySelectorAll('[data-v41506-price-key]')].filter(x=>x.checked).map(x=>String(x.dataset.v41506PriceKey||''));
    const meteringEnabled=!!root.querySelector('[data-v42801-tesk-metering]')?.checked;
    const chemicalEnabled=meteringEnabled&&!!root.querySelector('[data-v42801-tesk-chemical]')?.checked;
    const features={...normalizeFeatures(prior.features),tesk_metering:{enabled:meteringEnabled,chemical_selection:chemicalEnabled}};
    return savePreference(cid,{...prior,price_keys,keys:[...(prior.keys||[])],features});
  }

  async function saveSelectionOnly(cid,root){
    const prior=cache.get(String(cid))||await loadPreference(cid);
    const selected=[...root.querySelectorAll('[data-v41506-selection-key]')].filter(x=>x.checked).map(x=>String(x.dataset.v41506SelectionKey||''));
    const priceSet=new Set(prior.price_keys||[]);
    const editable=new Set(
      allPriceEntries()
        .filter(e=>!!e.selectionKey&&priceSet.has(e.key))
        .map(e=>String(e.selectionKey))
    );
    // Preserve hidden/off-price selection memory in the background.
    const keep=(prior.keys||[]).map(String).filter(k=>!editable.has(k));
    const keys=[...new Set([...keep,...selected])];
    return savePreference(cid,{...prior,keys,price_keys:[...(prior.price_keys||[])]});
  }

  function bindPriceEditor(root,cid){
    if(!root)return;
    // V4.17.10 Brand checkbox is Select / Clear All for the visible Role-authorized series.
    root.dataset.v41506PriceCustomerId=String(cid||'');
    syncPriceBrandToggles(root);
    if(root.dataset.v41506PriceBound==='1')return;
    root.dataset.v41506PriceBound='1';
    root.addEventListener('change',e=>{
      const master=e.target.closest('[data-v41710-price-brand-toggle]');
      if(master){
        const card=master.closest('[data-v41506-price-brand]');
        card?.querySelectorAll('[data-v41506-price-key]').forEach(box=>{if(!box.disabled)box.checked=master.checked});
        syncPriceBrandToggles(root);
        return;
      }
      if(e.target.matches?.('[data-v42801-tesk-metering]')){
        const child=root.querySelector('[data-v42801-tesk-chemical]');
        if(child){child.disabled=!e.target.checked||!canEditCustomerSettings();if(!e.target.checked)child.checked=false}
        return;
      }
      if(e.target.matches?.('[data-v41506-price-key]'))syncPriceBrandToggles(root);
    });
    root.addEventListener('click',async e=>{
      const btn=e.target.closest('[data-v41506-save-price]');if(!btn)return;
      const status=root.querySelector('[data-v41506-price-status]');
      const activeCid=String(root.dataset.v41506PriceCustomerId||$('companySettingsCompanySelect')?.value||'');
      if(!activeCid){if(status)status.textContent='Select a customer before saving Price Preference.';return}
      if(!canEditCustomerSettings()){if(status)status.textContent='Your role has View-only access to Key → Customer.';return}
      try{
        await savePriceOnly(activeCid,root);
        syncPriceBrandToggles(root);
        if(status)status.textContent=`Price Preference saved to ${customerName(activeCid)}.`;
        if(activeCid===selectedDashboardCustomer())await loadDashboardCustomer(activeCid,{force:true});
      }catch(err){if(status)status.textContent=err.message||String(err)}
    });
  }

  function bindSelectionEditor(root,cid){
    if(!root)return;
    // V4.16.05: same stale-listener protection for Curve / Quick Selection preference.
    root.dataset.v41506SelectionCustomerId=String(cid||'');
    if(root.dataset.v41506SelectionBound==='1')return;
    root.dataset.v41506SelectionBound='1';
    root.addEventListener('click',async e=>{
      const btn=e.target.closest('[data-v41506-save-selection]');if(!btn)return;
      const status=root.querySelector('[data-v41506-selection-status]');
      const activeCid=String(root.dataset.v41506SelectionCustomerId||detailCustomerId||'');
      if(!activeCid){if(status)status.textContent='Select a customer before saving Curve Preference.';return}
      try{
        await saveSelectionOnly(activeCid,root);
        if(status)status.textContent=`Brand / Series Curve Preference saved to ${customerName(activeCid)}.`;
        if(activeCid===selectedDashboardCustomer())await loadDashboardCustomer(activeCid,{force:true});
      }catch(err){if(status)status.textContent=err.message||String(err)}
    });
  }

  async function renderCustomerDetailPreference(cid){
    cid=String(cid||'');if(!cid)return;
    detailCustomerId=cid;
    await loadPreference(cid);
    const host=$('customerDetail');if(!host||host.style.display==='none')return;
    let section=$('v3964CustomerDetailPreference');
    if(!section){section=document.createElement('div');section.id='v3964CustomerDetailPreference';section.className='v3964-customer-pref';host.appendChild(section)}
    section.innerHTML=`<h3>Brand / Series Curve Preference</h3>
      <div class="muted">Curve / Quick Selection only. Only Brand / Series with Price enabled under Key → Customer are shown here.</div>
      ${selectionPreferenceEditorHtml(cid)}`;
    bindSelectionEditor(section,cid);
  }

  async function renderKeyCustomerPreference(cid){
    cid=String(cid||'');
    const editor=$('companyPricingEditor');if(!editor)return;
    let section=$('v3964KeyCustomerPreference');
    if(!section){section=document.createElement('div');section.id='v3964KeyCustomerPreference';section.className='v3964-customer-pref';const actions=editor.querySelector('.actions');editor.insertBefore(section,actions||null)}
    if(!cid){
      section.innerHTML='<h3>Brand / Series Price Preference</h3><div class="muted">Select a customer to edit Price availability.</div>';
      return;
    }
    await loadPreference(cid);
    section.innerHTML=`<h3>Brand / Series Price Preference</h3>
      <div class="muted">Unticked series cannot be priced or quoted. All Series applies to the series listed when you save. Review new series individually or select All Series again.</div>
      ${pricePreferenceEditorHtml(cid)}`;
    bindPriceEditor(section,cid);
  }

  function currentPreferenceCustomerId(){
    return String(selectedDashboardCustomer()||window.KeySuiteApp?.getPricingCustomerId?.()||$('qCustomer')?.value||'');
  }
  function roleAllowsPrice(brandId,group){
    return authority()?.isBrandSeriesAllowed?.(brandId,group==='GWS'?'TANK':group)===true;
  }
  function isPriceAllowed(brandId,priceGroup,cid=currentPreferenceCustomerId()){
    const group=normalizedPriceGroup(priceGroup);
    if(!priceGroups().includes(group))return true;
    if(!cid)return true;
    if(!roleAllowsPrice(brandId,group))return false;
    const key=priceKeyOf(brandId,group);
    if(!allPriceEntries().some(e=>e.key===key))return false;
    const pref=cache.get(String(cid));if(!pref||pref._readError)return null;
    return new Set(pref.price_keys||[]).has(key);
  }
  function selectionPriceScope(entries,cid){
    const pref=cache.get(String(cid));
    if(!pref||pref._readError)return [];
    const selected=new Set(pref.price_keys||[]),available=new Set(allPriceEntries().map(entry=>entry.key));
    const tracked=new Set(priceGroups());
    return entries.filter(entry=>{
      const group=normalizedPriceGroup(entry.productGroup||entry.family);
      if(!tracked.has(group))return true;
      const key=priceKeyOf(entry.brand.id,group);
      return available.has(key)&&selected.has(key)&&roleAllowsPrice(entry.brand.id,group);
    });
  }
  async function checkPriceAccess(brandId,group,cid){
    if(!brandId||!cid)return false;
    const priceGroup=normalizedPriceGroup(group);
    const result=await client()?.rpc('keysuite_customer_price_access_v50101',{
      p_customer:String(cid),p_key:priceKeyOf(brandId,priceGroup)
    });
    if(result?.error)throw new Error(result.error.message||'Pricing authorization could not be verified.');
    return result?.data===true;
  }
  function isSelectionAllowed(brandId,priceGroup,cid=currentPreferenceCustomerId()){
    const group=normalizedPriceGroup(priceGroup);
    if(!rawEntries().some(e=>String(e.brand.id)===String(brandId)&&normalizedPriceGroup(e.productGroup||e.family)===group))return false;
    if(isPriceAllowed(brandId,group,cid)!==true)return false;
    const pref=cache.get(String(cid));if(!pref)return false;
    const selectionKey=group==='CHC_G1'?keyOf(brandId,'CHC_G1'):group==='CHC_G2'?keyOf(brandId,'CHC'):group==='CR'?keyOf(brandId,'CR'):group==='KV'?keyOf(brandId,'KV'):['BFI','BSI','BHI'].includes(group)?keyOf(brandId,group):keyOf(brandId,group);
    return new Set(pref.keys||[]).has(selectionKey);
  }
  function isTeskMeteringEnabled(cid=currentPreferenceCustomerId()){
    if(!cid)return false;
    const pref=cache.get(String(cid));if(!pref||pref._readError)return false;
    return !!normalizeFeatures(pref.features).tesk_metering.enabled;
  }
  function isTeskChemicalSelectionEnabled(cid=currentPreferenceCustomerId()){
    if(!cid)return false;
    const pref=cache.get(String(cid));if(!pref||pref._readError)return false;
    return !!normalizeFeatures(pref.features).tesk_metering.chemical_selection;
  }
  function rowPriceIdentity(row){
    let source={},pump={};try{source=JSON.parse(row?.dataset?.pricingSource||'{}')}catch(_){}
    try{pump=JSON.parse(row?.dataset?.pumpData||'{}')}catch(_){}
    let brandId=String(source.v391_brand_id||pump.keysuite_brand_id||row?.dataset?.v391BrandId||'');
    let group=normalizedPriceGroup(source.v41413_price_group_code||source.v41413_product_group_code||pump.keysuite_price_group_code||pump.keysuite_product_group_code||'');
    const family=String(source.product_family||source.family||pump.keysuite_product_family||row?.dataset?.v391Family||'').toUpperCase();
    if(family==='HSC')group='HSC';
    if(!group){
      if(family==='BFI')group='BFI';
      else if(family==='KV')group='KV';
      else if(family==='ES')group='ES';
      else if(family==='ISO')group='ISO';
      else if(window.KeySuiteProductFamilies?.get(family)&&!['CHC','GWS','BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].includes(family))group=family;
      else if(['BGJ','BRH','BSI','BHI','BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)||window.KeySuiteDP?.isFamily(family))group=family;
      else if(family==='CR')group='CR';
      else if(family==='CHC')group=String(source.generation_code||pump.keysuite_generation_code||'G2').toUpperCase()==='G1'?'CHC_G1':'CHC_G2';
      else if(family==='MOTOR')group='MOTOR';
      else if(['BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].includes(family))group=family;
      else if(family==='GWS'||family==='TANK')group='GWS';
    }
    if(['BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].includes(group))brandId=KEYLARGO_SCOPE_ID;
    if(group==='GWS')brandId=GWS_SCOPE_ID;
    return {brandId,group};
  }
  function currentBrandPriceBlockReason(){
    let ctx=api()?.brandContext?.();
    const state=api()?.state||{};
    let group=normalizedPriceGroup(ctx?.priceGroup||ctx?.productGroup||state.selectedProductGroup||state.selectedFamily||'');
    let brandId=String(ctx?.id||state.selectedBrandId||''),name=String(ctx?.name||'Selected Brand');
    if(['BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].includes(group)){brandId=KEYLARGO_SCOPE_ID;name='Keylargo'}
    if(group==='GWS'||String(state.selectedBrandId||'')===GWS_SCOPE_ID){group='GWS';brandId=GWS_SCOPE_ID;name='GWS'}
    if(!priceGroups().includes(group)||!brandId)return '';
    const cid=currentPreferenceCustomerId();if(!cid)return '';
    if(!cache.has(cid)){loadPreference(cid).then(()=>refresh()).catch(()=>{});return 'Customer Price Preference is still loading. Please try again.'}
    const pref=cache.get(cid);if(pref?._readError)return `Customer Price Preference could not be loaded from Supabase: ${pref._readError}`;
    return isPriceAllowed(brandId,group,cid)===false?`${name} · ${priceGroupLabel(group)} Price is disabled for this customer.`:'';
  }
  function quotationPriceBlockReason(){
    if(window.KeySuiteApp?.isQuotationSealed?.())return '';
    const cid=currentPreferenceCustomerId();if(!cid)return '';
    if(!cache.has(cid)){loadPreference(cid).then(()=>refresh()).catch(()=>{});return 'Customer Price Preference is still loading. Please try again.'}
    const pref=cache.get(cid);if(pref?._readError)return `Customer Price Preference could not be loaded from Supabase: ${pref._readError}`;
    for(const row of document.querySelectorAll('#quoteItems .quote-item')){
      let source={};
      try{source=JSON.parse(row.dataset.pricingSource||'{}')}catch(_){}
      const parts=source.assembly_items||[];
      const leaves=window.KeySuitePricing?.flattenAssemblyItems?.(parts,1,[],true)||parts;
      for(const item of leaves){
        const pricing=item.pricingSource||{};
        if(String(pricing.product_family||item.productFamily||'').toUpperCase()!=='HSC'||!(Number(item.qty??1)>0))continue;
        const brandId=item.commercialIdentity?.brandId||item.brandId||pricing.v391_brand_id||item.pumpData?.keysuite_brand_id;
        if(!brandId||isPriceAllowed(brandId,'HSC',cid)!==true)return 'HSC Price is disabled for this customer or account.';
      }
      const id=rowPriceIdentity(row);if(!id.brandId||!id.group)continue;
      if(isPriceAllowed(id.brandId,id.group,cid)===false){
        const brand=byId(id.brandId);return `${brand?.brand_name||'Selected Brand'} · ${priceGroupLabel(id.group)} Price is disabled for this customer.`;
      }
    }
    return '';
  }
  let pricingGateWrapped=false;
  function wrapPricingGate(){
    if(pricingGateWrapped||!window.KeySuiteApp)return;pricingGateWrapped=true;
    const originalContext=window.KeySuiteApp.ensureQuotationPricingContext?.bind(window.KeySuiteApp),originalSource=window.KeySuiteApp.ensureQuotationSourcePricing?.bind(window.KeySuiteApp);
    if(originalContext)window.KeySuiteApp.ensureQuotationPricingContext=(action='continue')=>{
      if(!originalContext(action))return false;
      if(/\badd\b/i.test(String(action||''))){
        const reason=currentBrandPriceBlockReason();if(reason){alert(reason);return false}
      }
      return true;
    };
    if(originalSource)window.KeySuiteApp.ensureQuotationSourcePricing=(action='continue')=>{
      const reason=quotationPriceBlockReason();
      if(reason){alert(`${reason}\n\nEnable Price under Brand / Series Settings before you ${action}.`);return false}
      return originalSource(action);
    };
  }

  function refresh(){
    markVersion();injectStyle();zeroGlobalBrandMargins();removeGlobalBrandMarginUi();wrapBrandContext();wrapFormula();wrapPricingGate();decorateCustomerMarginUi();decorateLogoPanel();sealLabel();normalizeVisibleFormula();
    const cid=selectedDashboardCustomer();if(cid!==dashboardCustomerId)loadDashboardCustomer(cid);else if(cid)applyDashboardPreference(cache.get(cid)||defaultPreference());
    const keyCid=String($('companySettingsCompanySelect')?.value||'');if(keyCid)renderKeyCustomerPreference(keyCid);
  }
  function bind(){
    document.addEventListener('click',e=>{
      if(e.target?.closest?.('#ksDashSelect')){prepareDashboardRun();return}
      const detail=e.target?.closest?.('[data-view-c]');if(detail){const cid=String(detail.dataset.viewC||'');detailCustomerId=cid;setTimeout(()=>renderCustomerDetailPreference(cid),0);return}
      if(e.target?.closest?.('#startCustomerClear')){setTimeout(()=>loadDashboardCustomer('',{force:true}),0);return}
      if(e.target?.closest?.('[data-page="brandManagement"],#v391BrandsCard,#v392LogoBrandSelect'))setTimeout(refresh,0);
      if(e.target?.closest?.('[data-page="companySettings"],#saveCompanyPricing'))setTimeout(()=>{decorateCustomerMarginUi();renderKeyCustomerPreference(String($('companySettingsCompanySelect')?.value||''));removeGlobalBrandMarginUi()},60);
    },true);
    document.addEventListener('change',e=>{
      const t=e.target;if(!t)return;
      if(t.matches('#companySettingsCompanySelect')){setTimeout(()=>{decorateCustomerMarginUi();renderKeyCustomerPreference(String(t.value||''))},0);return}
      if(t.matches('#ks39442PrefGrid input[data-v41504-price-key]')){
        const key=String(t.dataset.v41504PriceKey||''),row=t.closest('.v41504-pref-row'),selection=$('ks39442PrefGrid')?.querySelector(`[data-v41504-price-parent="${CSS.escape(key)}"]`);
        row?.classList.toggle('v41504-disabled',!t.checked);
        if(selection){selection.disabled=!t.checked;if(!t.checked)selection.checked=false}
        const p=normalizePreference(collectDashboardPreference(),true);cache.set(dashboardCustomerId,p);applyResultVisibility(p);return
      }
      if(t.matches('#v392LogoBrandSelect'))setTimeout(decorateLogoPanel,0);
    },true);
    window.addEventListener('KEYSUITE_AUTHORITY_CHANGED',()=>{
      cache.clear();
      pendingReads.clear();
      authorityGeneration++;
      setTimeout(()=>{
        refresh();
        const cid=selectedDashboardCustomer();
        if(cid)loadDashboardCustomer(cid,{force:true});
        const keyCid=String($('companySettingsCompanySelect')?.value||'');
        if(keyCid)renderKeyCustomerPreference(keyCid);
      },0);
    });
    window.addEventListener('KEYSUITE_BRANDS_READY',()=>{zeroGlobalBrandMargins();setTimeout(()=>{refresh();loadDashboardCustomer(selectedDashboardCustomer(),{force:true})},0);setTimeout(refresh,350);setTimeout(refresh,1200)});
    window.addEventListener('KEYSUITE_V393_BRAND_CONTEXT_CHANGED',()=>setTimeout(refresh,0));
    window.addEventListener('pageshow',()=>setTimeout(refresh,0));
    window.addEventListener('KEYSUITE_V3964_RUNTIME_READY',()=>setTimeout(refresh,0));
  }
  async function init(){
    injectStyle();bind();markVersion();wrapBrandContext();wrapFormula();wrapPricingGate();sealLabel();
    dashboardCustomerId=selectedDashboardCustomer();if(dashboardCustomerId)await loadDashboardCustomer(dashboardCustomerId);refresh();
    const save=$('v392SaveLogo');if(save)save.onclick=saveLogo;
    setTimeout(()=>{const s=$('v392SaveLogo');if(s)s.onclick=saveLogo;refresh()},250);
    setTimeout(()=>{const s=$('v392SaveLogo');if(s)s.onclick=saveLogo;refresh()},1200);
  }

  window.KeySuiteV40001CustomerBrandSettings={version:VERSION,loadPreference,selectionPriceScope,savePreference,loadDashboardCustomer,renderDashboardPreference,refresh,isPriceAllowed,isSelectionAllowed,isTeskMeteringEnabled,isTeskChemicalSelectionEnabled,currentPreferenceCustomerId,currentDashboardCustomerId:selectedDashboardCustomer,effectiveLogo:brandId=>norm(byId(brandId)?.logo_data)||norm(bgReich()?.logo_data)||''};
  window.KeySuiteV3964CustomerBrandSettings=window.KeySuiteV40001CustomerBrandSettings;
  window.KeySuiteV40001CustomerBrandSettings.mountStaffPricePreferences=mountStaffPricePreferences;
  window.KeySuiteV40001CustomerBrandSettings.checkPriceAccess=checkPriceAccess;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
