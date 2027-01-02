/* KeySuite V4.17.07 — Role Brand Assigned maximum authority; permanent Keylargo + GWS house scopes. */
(() => {
  'use strict';
  if(window.__KEYSUITE_V40407_ROLE_AUTHORITY__)return;
  window.__KEYSUITE_V40407_ROLE_AUTHORITY__=true;

  const VERSION='4.22.03';
  const FAMILIES=['CHC','CR','KV','BDX','BFI','BFI-A','BSI','BGF','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BHI','BRH','BSV','BSW','ES','HSC','ISO','SO'];
  const PRODUCT_PAGE_FAMILY={productBdx:'BDX',bdxPriceList:'BDX',productHSC:'HSC',hscPriceList:'HSC',productChc:'CHC',productCr:'CR',crPriceList:'CR',productKv:'KV',kvPriceList:'KV',productBfi:'BFI',productBfia:'BFI-A',bfiaPriceList:'BFI-A',productBsi:'BSI',productBhi:'BHI',bhiPriceList:'BHI',productBrh:'BRH',brhPriceList:'BRH',productBgf:'BGF',productBsv:'BSV',bsvPriceList:'BSV',productBsw:'BSW',bswPriceList:'BSW',productIso:'ISO',productSo:'SO',soPriceList:'SO',productEs:'ES'};
  // V4.17.02: Product → Keylargo is an Owner-assigned role scope.
  const KEYLARGO_PRODUCT_PAGE_FAMILY={
    productBaseplate:'BASEPLATE',
    productCoupling:'COUPLING',
    productKeyplc:'KEYPLC',
    productManifold:'MANIFOLD'
  };
  const GWS_PRODUCT_PAGE_FAMILY={productGws:'TANK'};
  const HOUSE_PRODUCT_PAGES=new Set(['keyLab']);
  const MOTOR_PRODUCT_PAGES=new Set(['productMotor']);
  const OTHER_PRODUCT_PAGES=new Set([]);
  const SELECTOR_PAGE_FAMILY={selectorHsc:'HSC',selector:'CHC',selectorCr:'CR',selectorKv:'KV',selectorBfi:'BFI',selectorBgf:'BGF',selectorBsw:'BSW',selectorIso:'ISO',selectorEs:'ES'};
  const state={access:null,scope:{keys:[]},loaded:false,loadError:''};
  const norm=v=>String(v??'').trim();
  const upper=v=>norm(v).toUpperCase();
  const role=()=>norm(state.access?.role||window.KEYSUITE_ACCESS?.role||window.KEYSUITE_PROFILE?.role||'viewer').toLowerCase();
  const level=key=>window.KeySuitePermissions?.level?.(key,role())||(role()==='owner'?'full':'none');
  const can=key=>level(key)!=='none';
  const normalizeProductGroup=value=>upper(value).replace(/\s+/g,'_');
  const familyOf=value=>{
    const group=normalizeProductGroup(value);
    if(group==='CHC'||group==='CHC_G1'||group==='CHC_G2')return 'CHC';
    if(group==='CR')return 'CR';
    if(group==='KV')return 'KV';
    if(group==='BFI')return 'BFI';
    if(group==='BGF')return 'BGF';
    if(group==='BSV')return 'BSV';
    if(group==='BSW')return 'BSW';
    if(group==='HSC')return 'HSC';
    if(group==='ES')return 'ES';if(group==='ISO'||group==='SO')return group;
    return '';
  };
  const keyOf=(brandId,family)=>`${norm(brandId)}|${upper(family)}`;
  const brandAllKey=brandId=>`${norm(brandId)}|*`;
  const isMasterBrand=brand=>!!brand&&(upper(brand.brand_type)==='MASTER'||norm(brand.brand_key).toLowerCase()==='b.g.reich'||norm(brand.brand_name).toLowerCase()==='b.g.reich');
  const isKeylargoBrand=brand=>!!brand&&(upper(brand.id)==='KEYLARGO'||norm(brand.brand_key).toLowerCase()==='keylargo'||norm(brand.brand_name).toLowerCase()==='keylargo');
  const brandApi=()=>window.KeySuiteV394410||window.KeySuiteV40001||window.KeySuiteV391||null;
  const keylargoBrandId=()=> 'KEYLARGO';
  const gwsBrandId=()=> 'GWS';
  const wildcardKeys=()=>scopeKeys().filter(k=>upper(k.split('|')[1])==='*');
  const normalizeScope=raw=>{
    let value=raw;
    if(typeof value==='string'){try{value=JSON.parse(value)}catch(_){value={}}}
    if(!value||typeof value!=='object'||Array.isArray(value))value={};
    const keys=Array.isArray(value.keys)?value.keys.map(norm).filter(Boolean):[];
    return {keys:[...new Set(keys)]};
  };
  const scopeKeys=()=>state.scope.keys.slice();
  const scopeSet=()=>new Set(scopeKeys());
  const brandSeriesLocked=()=>!can('choose_brand_series');
  // V4.22.01: Role Brand / Series Assigned is the product-visibility source for every account,
  // including Owner. Owner can manage all users, but the Owner's own Quick Selection / Product
  // visibility follows the Owner account's saved scope for the existing series.
  const scopeEnforced=()=>true;
  const allowedFamilies=()=>{
    if(!scopeEnforced())return FAMILIES.slice();
    const explicit=scopeKeys().map(k=>{const code=normalizeProductGroup(k.split('|')[1]);return familyOf(code)||code}).filter(f=>FAMILIES.includes(f));
    if(!wildcardKeys().length)return [...new Set(explicit)];
    const api=brandApi(),brands=api?.state?.brands||[],maps=api?.state?.mappings||[],wildBrands=new Set(wildcardKeys().map(k=>norm(k.split('|')[0]))),fromWild=[];
    let nonHouseWildcard=false;
    wildBrands.forEach(id=>{
      const virtual=upper(id);
      const brand=virtual==='KEYLARGO'?{id:'KEYLARGO',brand_key:'keylargo',brand_name:'Keylargo'}:brands.find(b=>norm(b?.id)===id);
      // Virtual Keylargo / GWS wildcards authorize house Products only.
      if(virtual==='KEYLARGO'||virtual==='GWS'||isKeylargoBrand(brand))return;
      nonHouseWildcard=true;
      if(isMasterBrand(brand)){fromWild.push(...FAMILIES);return}
      maps.filter(m=>m&&m.active!==false&&norm(m.brand_id)===id).forEach(m=>{const f=familyOf(m.master_family);if(FAMILIES.includes(f))fromWild.push(f)});
    });
    return [...new Set([...explicit,...(fromWild.length?fromWild:(nonHouseWildcard?FAMILIES:[]))])];
  };
  const allowedBrandIds=()=>{
    if(!scopeEnforced())return [];
    return [...new Set(scopeKeys().map(k=>norm(k.split('|')[0])).filter(Boolean))];
  };
  function isBrandAllowed(brandId){
    if(!scopeEnforced())return true;
    return allowedBrandIds().includes(norm(brandId));
  }
  function isBrandSeriesAllowed(brandId,family){
    if(!scopeEnforced())return true;
    const bid=norm(brandId),requested=normalizeProductGroup(family),fam=familyOf(requested)||requested,set=scopeSet();
    if(role()==='owner'&&['BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(requested)&&
      brandApi()?.state?.brands?.some(brand=>norm(brand.id)===bid&&brand.active!==false&&
        /^b\.g\.reich$/i.test(String(brand.brand_name||'').trim())))return true;
    if(requested==='G'&&role()!=='owner')return set.has(keyOf(bid,'G'));
    if(set.has(brandAllKey(bid)))return true;
    if(requested&&set.has(keyOf(bid,requested)))return true;
    // Backward compatibility: an older CHC scope authorizes both C4/G1 and C6/G2 until the Owner resaves it.
    if((requested==='CHC_G1'||requested==='CHC_G2')&&set.has(keyOf(bid,'CHC')))return true;
    // Generic CHC page access is valid when either CHC generation is assigned.
    if(requested==='CHC'&&(set.has(keyOf(bid,'CHC'))||set.has(keyOf(bid,'CHC_G1'))||set.has(keyOf(bid,'CHC_G2'))))return true;
    return false;
  }
  function resolveBrandSeries(brandId='',family=''){
    const requested=normalizeProductGroup(family),fam=familyOf(requested)||requested;
    if(!scopeEnforced())return {brandId:norm(brandId),family:requested||fam};
    const keys=scopeKeys(),bid=norm(brandId),all=brandAllKey(bid);
    if(bid&&requested&&keys.includes(all)&&isBrandSeriesAllowed(bid,requested))return {brandId:bid,family:requested};
    if(bid&&requested&&isBrandSeriesAllowed(bid,requested)){
      if(keys.includes(keyOf(bid,requested)))return {brandId:bid,family:requested};
      if((requested==='CHC_G1'||requested==='CHC_G2')&&keys.includes(keyOf(bid,'CHC')))return {brandId:bid,family:requested};
      if(requested==='CHC'){
        const gen=keys.includes(keyOf(bid,'CHC_G1'))?'CHC_G1':keys.includes(keyOf(bid,'CHC_G2'))?'CHC_G2':'CHC';
        return {brandId:bid,family:gen};
      }
      return {brandId:bid,family:requested};
    }
    // An explicit Brand + Series request must never fall across to another CHC generation.
    if(bid&&requested)return null;
    let hit=keys.find(k=>{const code=normalizeProductGroup(k.split('|')[1]);if(code==='*')return false;const hitFam=familyOf(code)||code;return !fam||hitFam===fam});
    if(hit){const [id,f]=hit.split('|');return {brandId:norm(id),family:normalizeProductGroup(f)}}
    hit=keys.find(k=>normalizeProductGroup(k.split('|')[1])==='*');if(!hit)return null;
    const id=norm(hit.split('|')[0]);return {brandId:id,family:requested||fam||'CHC_G2'};
  }
  function filterBrandSeriesEntries(entries=[]){
    if(!scopeEnforced())return Array.isArray(entries)?entries:[];
    return (Array.isArray(entries)?entries:[]).filter(entry=>isBrandSeriesAllowed(entry?.brand?.id??entry?.brandId,entry?.productGroup||entry?.family));
  }
  function canOpenPage(id){
    const dpPage={productDpva:'DPV_A',productDpvb:'DPV_B',productDphm:'DPHM',productDrv:'DRV',productHu2:'HU2'}[id];
    if(dpPage)return can('use_product')&&window.KeySuiteDP?.allowed(dpPage)===true;
    if(id==='dpPriceList')return can('manage_price_list')&&['DPV_A','DPV_B','DPHM','DRV','HU2'].some(family=>window.KeySuiteDP?.allowed(family));
    const horizontalFamily={productBgh:'BGH',productBgch:'BGCH',productBswg:'BSW-G',productBwo:'BWO',productDivertron:'DIVERTRON',productSlj:'SLJ',productSlk:'SLK',productDrainage:'DRAINAGE',productBkpa:'BKP-A',productBpf:'BPF',productBss:'BSS',productJet:'JET',productBwd:'BWD',productBmb:'BMB',productBpt:'BPT',productPool:'POOL',productPm:'PM',productChca:'CHCA',productMovitek:'MOVITEK',bghPriceList:'BGH',bgchPriceList:'BGCH',bswgPriceList:'BSW-G',bwoPriceList:'BWO',divertronPriceList:'DIVERTRON',sljPriceList:'SLJ',slkPriceList:'SLK',drainagePriceList:'DRAINAGE',bkpaPriceList:'BKP-A',bpfPriceList:'BPF',bssPriceList:'BSS',jetPriceList:'JET',bwdPriceList:'BWD',bmbPriceList:'BMB',bptPriceList:'BPT',poolPriceList:'POOL',pmPriceList:'PM',chcaPriceList:'CHCA',movitekPriceList:'MOVITEK'}[id];
    if(horizontalFamily)return can(id.startsWith('product')?'use_product':'manage_price_list')&&brandApi()?.state?.brands?.some(brand=>
      brand.active!==false&&/^b\.g\.reich$/i.test(brand.brand_name)&&isBrandSeriesAllowed(brand.id,horizontalFamily));
    if(id==='bdxPriceList')return can('manage_price_list')&&brandApi()?.state?.brands?.some(brand=>
      brand.active!==false&&/^b\.g\.reich$/i.test(brand.brand_name)&&isBrandSeriesAllowed(brand.id,'BDX'));
    if(id==='bfiaPriceList')return can('manage_price_list')&&allowedFamilies().includes('BFI-A');
    if(Object.prototype.hasOwnProperty.call(SELECTOR_PAGE_FAMILY,id)){
      const bridge=window.__KEYSUITE_QUICK_SELECTION_OPENING__,family=SELECTOR_PAGE_FAMILY[id],quickBridge=can('use_quick_selection')&&bridge&&Number(bridge.expires||0)>=Date.now()&&upper(bridge.family)===family;
      if(!can('use_selector')&&!quickBridge)return false;
      return !scopeEnforced()||allowedFamilies().includes(family);
    }
    if(id==='productEngine'||id==='productG'||id==='productGCurve'||id==='productB'||id==='productBCP'||id==='productBGJ'){
      const quick=id==='productGCurve'&&window.KeySuiteG?.curveOrigin?.()==='dashboard'&&can('use_quick_selection');
      return (can('use_product')||quick)&&(brandApi()?.state?.brands||[]).some(brand=>
        brand.active!==false&&isMasterBrand(brand)&&brandApi()?.brandFamilies?.(brand).some(item=>item.page===(id==='productGCurve'?'productG':id)&&isBrandSeriesAllowed(brand.id,item.productGroup||item.family)));
    }
    if(Object.prototype.hasOwnProperty.call(PRODUCT_PAGE_FAMILY,id)){
      if(!can('use_product'))return false;
      return !scopeEnforced()||allowedFamilies().includes(PRODUCT_PAGE_FAMILY[id]);
    }
    if(Object.prototype.hasOwnProperty.call(KEYLARGO_PRODUCT_PAGE_FAMILY,id)){
      if(!can('use_product'))return false;
      if(!scopeEnforced())return true;
      const brandId=keylargoBrandId(),family=KEYLARGO_PRODUCT_PAGE_FAMILY[id];
      return !!brandId&&isBrandSeriesAllowed(brandId,family);
    }
    if(Object.prototype.hasOwnProperty.call(GWS_PRODUCT_PAGE_FAMILY,id)){
      if(!can('use_product'))return false;
      if(!scopeEnforced())return true;
      return isBrandSeriesAllowed(gwsBrandId(),GWS_PRODUCT_PAGE_FAMILY[id]);
    }
    if(HOUSE_PRODUCT_PAGES.has(id))return can('use_product');
    if(MOTOR_PRODUCT_PAGES.has(id)){
      if(!can('use_product'))return false;
      if(!scopeEnforced())return true;
      return scopeKeys().some(k=>upper(k.split('|')[1])==='MOTOR'||upper(k.split('|')[1])==='*');
    }
    if(OTHER_PRODUCT_PAGES.has(id))return can('use_product');
    if(id==='keyAiSettings')return can('keyai_access');
    return true;
  }
  function setDisplay(selector,show,display=''){
    document.querySelectorAll(selector).forEach(el=>{el.style.display=show?display:'none'});
  }
  function applyVisibility(){
    try{
      const selectorGroup=document.querySelector('.nav-group[data-nav-group="selectorMenu"]');
      const productGroup=document.querySelector('.nav-group[data-nav-group="productMenu"]');
      const selectorVisible=can('use_selector')&&(!scopeEnforced()||allowedFamilies().length>0);
      const productVisible=can('use_product');
      if(selectorGroup)selectorGroup.style.display=selectorVisible?'':'none';
      if(productGroup)productGroup.style.display=productVisible?'':'none';
      setDisplay('nav button[data-page="keyLab"]',can('use_product'),'block');
      Object.entries(SELECTOR_PAGE_FAMILY).forEach(([page,fam])=>setDisplay(`.nav-group[data-nav-group="selectorMenu"] button[data-page="${page}"]`,can('use_selector')&&(!scopeEnforced()||allowedFamilies().includes(fam)),'block'));

      setDisplay('#dashboard .start-customer-row-v31',can('view_customers'));
      const quick=document.getElementById('ksDashboardDutyFinder');if(quick)quick.style.display=can('use_quick_selection')?'':'none';
      const pref=document.getElementById('ks39442Pref');if(pref)pref.style.display=can('use_quick_selection')?'':'none';
      document.documentElement.classList.toggle('keysuite-brand-series-locked',brandSeriesLocked());
      setDisplay('.v3964-customer-pref',can('edit_customers'));
      setDisplay('[data-assembly-open]',can('create_quotations'));
      setDisplay('[data-go="dpPriceList"]',canOpenPage('dpPriceList'));
      for(const id of ['bdxPriceList','bghPriceList','bgchPriceList','bswgPriceList','bwoPriceList','divertronPriceList','sljPriceList','drainagePriceList'])setDisplay(`[data-go="${id}"]`,canOpenPage(id));
      setDisplay('nav button[data-page="keyAiSettings"]',can('keyai_access'),'block');
      const recentAllowed=can('view_quotations');const recentButton=document.getElementById('dashboardRecentQuotesButton');if(recentButton)recentButton.style.display=recentAllowed?'':'none';const recentDialog=document.getElementById('recentQuotesDialog');if(recentDialog&&!recentAllowed&&recentDialog.open)recentDialog.close();
      const active=document.querySelector('.page.active');if(active&&!canOpenPage(active.id))window.KeySuiteApp?.showPage?.('dashboard');
    }catch(error){console.warn('[KeySuite V4.05.17] authority visibility:',error)}
  }
  function dispatch(){
    applyVisibility();
    try{window.dispatchEvent(new CustomEvent('KEYSUITE_AUTHORITY_CHANGED',{detail:{version:VERSION,role:role(),scope:normalizeScope(state.scope),locked:brandSeriesLocked()}}))}catch(_){}
  }
  async function loadScope(){
    state.loadError='';
    const db=window.KeySuiteAuth?.getClient?.();
    if(!db){state.scope={keys:[]};state.loaded=false;return state.scope}
    try{
      const {data,error}=await db.rpc('keysuite_get_my_selection_scope_v41706');if(error)throw error;
      state.scope=normalizeScope(data);state.loaded=true;return state.scope;
    }catch(error){
      state.scope={keys:[]};state.loaded=false;state.loadError=String(error?.message||error||'Selection authority unavailable');
      console.warn('[KeySuite V4.17.06] selection scope could not be loaded:',error);
      return state.scope;
    }
  }
  async function init(access=null){state.access=access||window.KEYSUITE_ACCESS||state.access;await loadScope();dispatch();return snapshot()}
  function setAccess(access=null){state.access=access||state.access;dispatch()}
  function reset(){state.access=null;state.scope={keys:[]};state.loaded=false;state.loadError='';applyVisibility()}
  function setScope(scope){state.scope=normalizeScope(scope);state.loaded=true;dispatch()}
  function snapshot(){return {version:VERSION,role:role(),permissions:{use_quick_selection:level('use_quick_selection'),use_selector:level('use_selector'),use_product:level('use_product'),choose_brand_series:level('choose_brand_series')},scope:normalizeScope(state.scope),locked:brandSeriesLocked(),scopeEnforced:scopeEnforced(),loaded:state.loaded,loadError:state.loadError}}

  window.addEventListener('keysuite-permissions-changed',()=>dispatch());
  window.addEventListener('KEYSUITE_BRANDS_READY',()=>applyVisibility());
  window.addEventListener('pageshow',()=>applyVisibility());
  document.addEventListener('DOMContentLoaded',()=>applyVisibility(),{once:true});

  window.KeySuiteAuthority={version:VERSION,state,init,setAccess,reset,setScope,loadScope,snapshot,level,can,brandSeriesLocked,scopeEnforced,scopeKeys,allowedFamilies,allowedBrandIds,isBrandAllowed,isBrandSeriesAllowed,resolveBrandSeries,filterBrandSeriesEntries,canOpenPage,applyVisibility,keyOf};
})();
