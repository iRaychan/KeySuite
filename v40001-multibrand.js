/* KeySuite V4.08.09 — cumulative Multi-Brand runtime. Keylargo Baseplate remains directly accessible even when OEM Brand/Series choice is locked. */
(() => {
  'use strict';
  if (window.__KEYSUITE_V394410_MULTIBRAND__) return;
  window.__KEYSUITE_V394410_MULTIBRAND__=true;

  const VERSION=window.KEYSUITE_VERSION||'4.28.72';
  const $=id=>document.getElementById(id);
  const clone=v=>JSON.parse(JSON.stringify(v??{}));
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const num=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
  const roundUp01=v=>Math.ceil((num(v)-1e-10)*10)/10;
  const roundUp10=v=>Math.ceil((num(v)-1e-9)/10)*10;
  const role=()=>String(window.KEYSUITE_ACCESS?.role||'viewer').toLowerCase();
  const permission=key=>window.KeySuitePermissions?.level?.(key,role())||(role()==='owner'?'full':'none');
  const canManagePrice=()=>['full','all'].includes(permission('manage_price_list'));
  const canManageCustomerBrand=()=>role()==='owner'||permission('customer_settings')==='full';
  const canAssignCustomerBrand=()=>role()==='owner';
  const companyId=()=>String(window.KEYSUITE_PROFILE?.company_id||window.KEYSUITE_ACCESS?.company_id||'');
  const client=()=>window.KeySuiteAuth?.getClient?.()||null;
  const authority=()=>window.KeySuiteAuthority||null;
  const brandSeriesLocked=()=>!!authority()?.brandSeriesLocked?.();
  const scopeEnforced=()=>authority()?.scopeEnforced?.()??true;
  const canUseProduct=()=>authority()?.can?.('use_product')??true;
  const resolveAuthorityTarget=(brandId,family)=>authority()?.resolveBrandSeries?.(brandId,String(family||'').toUpperCase())||null;
  const KEYLARGO_SCOPE_ID='KEYLARGO';
  const GWS_SCOPE_ID='GWS';
  const sortMasterSidebar=(host)=>host.append(...[...host.children].sort((a,b)=>sidebarCollator.compare(a.textContent,b.textContent)));
  const sidebarCollator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  const catalogueSeriesOrder=rows=>window.KeySuiteCatalogueOrder?.sort('@series',rows,
    row=>row.productGroup||row.family)||rows;
  const activeBrands=()=>state.brands.filter(b=>b.active!==false).slice().sort((a,b)=>{
    const order=x=>String(x.brand_key||'')==='b.g.reich'?0:String(x.brand_key||'')==='tesk'?1:String(x.brand_key||'')==='o.k. pump'?2:String(x.brand_key||'')==='vec'?3:String(x.brand_key||'')==='keylargo'?4:10;
    return order(a)-order(b)||String(a.brand_name).localeCompare(String(b.brand_name));
  });
  // Keylargo is a separate house-product group in the left Product panel, not an OEM selling brand.
  const commercialBrands=()=>activeBrands().filter(b=>String(b.brand_key||'').toLowerCase()!=='keylargo');

  // V4.17.09 Customer navigation authority:
  // No Quick Selection customer -> Left Panel follows Role Brand Assigned only.
  // Customer selected -> Role Brand Assigned ∩ Customer Brand / Series Price Preference.
  const virtualKeylargo=()=>({id:KEYLARGO_SCOPE_ID,brand_name:'Keylargo',brand_key:'keylargo',brand_type:'house',active:true,virtual:true});
  const virtualGws=()=>({id:GWS_SCOPE_ID,brand_name:'GWS',brand_key:'gws',brand_type:'house',active:true,virtual:true});
  const customerMarginBrands=()=>state.brands
    .filter(b=>{
      if(!b||b.active===false)return false;
      const key=String(b.brand_key||'').trim().toLowerCase(),name=String(b.brand_name||'').trim().toLowerCase();
      return !!key&&!!name&&key!=='keylargo'&&name!=='keylargo'&&key!=='gws'&&name!=='gws';
    })
    .slice()
    .sort((a,b)=>{
      const name=value=>String(value?.brand_name||'').trim(),lowName=value=>name(value).toLowerCase();
      const priority=value=>['b.g.reich','b.g. reich'].includes(lowName(value))?0:lowName(value)==='tesk'?1:/^[a-z0-9]/i.test(name(value))?2:3;
      return priority(a)-priority(b)||name(a).localeCompare(name(b),undefined,{numeric:true,sensitivity:'base'});
    });
  const byBrandId=id=>{
    const key=String(id||'');
    if(key===KEYLARGO_SCOPE_ID)return virtualKeylargo();
    if(key===GWS_SCOPE_ID)return virtualGws();
    return state.brands.find(b=>String(b.id)===key)||null;
  };
  const brandByKey=key=>state.brands.find(b=>String(b.brand_key||'').toLowerCase()===String(key||'').toLowerCase())||null;
  const masterBrand=()=>state.brands.find(b=>b.brand_type==='master'&&b.active!==false)||commercialBrands()[0]||activeBrands()[0]||null;
  const keylargoContextBrand=()=>brandByKey('keylargo')||virtualKeylargo();
  const customerId=()=>String($('companySettingsCompanySelect')?.value||window.KeySuiteApp?.getPricingCustomerId?.()||$('qCustomer')?.value||'');
  const quoteCustomerId=()=>String(window.KeySuiteApp?.getPricingCustomerId?.()||$('qCustomer')?.value||'');
  // Navigation is filtered only by the customer explicitly selected on the
  // Dashboard. Safari restores form values more aggressively than Windows;
  // a restored quotation customer must not silently remove permitted series.
  const navigationCustomerId=()=>String($('startCustomer')?.value||'');
  const customerPreferenceApi=()=>window.KeySuiteV40001CustomerBrandSettings||window.KeySuiteV3964CustomerBrandSettings||null;
  const customerPriceGroup=(productGroup='',family='')=>{
    const group=normalizeProductGroup(productGroup||family);
    if(group==='TANK'||group==='GWS')return 'GWS';
    return priceGroupFor(group||family);
  };
  const customerAllowsProduct=(brandId,productGroup='',family='',cid=navigationCustomerId())=>{
    if(['BSI','BHI','BRH','BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(customerPriceGroup(productGroup,family)))return true;
    cid=String(cid||'');
    if(!cid)return true;
    const api=customerPreferenceApi();if(!api)return false;
    const group=customerPriceGroup(productGroup,family);
    if(!group)return false;
    return api.isPriceAllowed?.(String(brandId||''),group,cid)===true;
  };
  const roleAllowsBrandId=brandId=>authority()?.isBrandAllowed?.(brandId)!==false;
  const roleAllowsFamily=(brandId,family,productGroup='')=>authority()?.isBrandSeriesAllowed?.(brandId,productGroup||family)!==false;
  const navigationCommercialBrands=()=>commercialBrands().filter(b=>{
    if(!roleAllowsBrandId(b.id))return false;
    if(!navigationCustomerId())return true;
    return brandFamilies(b).some(f=>roleAllowsFamily(b.id,f.family,f.productGroup||f.family)&&customerAllowsProduct(b.id,f.productGroup||f.family,f.family));
  });
  const navigationAllowsKeylargo=()=>{
    if(!roleAllowsBrandId(KEYLARGO_SCOPE_ID))return false;
    const families=BUILTIN_FAMILIES?.keylargo||[];
    return families.some(f=>roleAllowsFamily(KEYLARGO_SCOPE_ID,f.family,f.productGroup||f.family)&&customerAllowsProduct(KEYLARGO_SCOPE_ID,f.productGroup||f.family,f.family));
  };
  const navigationAllowsGws=()=>{
    if(!roleAllowsFamily(GWS_SCOPE_ID,'TANK'))return false;
    return customerAllowsProduct(GWS_SCOPE_ID,'GWS','TANK');
  };

  // V4.15.02 Brand Price Group identity.
  // A Price Group may share the same engineering family but still remain
  // commercially distinct, e.g. CHC G1 vs CHC G2.
  const normalizeProductGroup=value=>String(value||'').trim().toUpperCase().replace(/\s+/g,'_');
  const baseFamily=value=>{
    const group=normalizeProductGroup(value);
    if(group==='CHC_G1'||group==='CHC_G2')return 'CHC';
    return group;
  };
  const generationForGroup=value=>{
    const group=normalizeProductGroup(value);
    // Old generic CHC is now CHC G2.
    return group==='CHC_G1'?'G1':(group==='CHC_G2'||group==='CHC')?'G2':'';
  };
  const priceGroupFor=value=>{
    const group=normalizeProductGroup(value);
    // Old generic CHC is permanently interpreted as CHC G2.
    if(group==='CHC')return 'CHC_G2';
    return ['CHC_G1','CHC_G2'].includes(group)?group:baseFamily(group);
  };
  const productGroupLabel=value=>{
    const group=normalizeProductGroup(value);
    return ({CHC:'CHC',CHC_G1:'CHC C4',CHC_G2:'CHC C6'})[group]||window.KeySuiteProductFamilies?.label?.(group,'mapping')||String(value||group).replace(/_/g,' ');
  };
  // V4.21.09 naming: Price Group/admin pricing uses G1/G2; customer-facing Series uses C4/C6.
  const priceGroupAdminLabel=value=>{
    const group=normalizeProductGroup(value);
    return group==='CHC'?window.KeySuiteProductFamilies?.label?.('CHC_G2','mapping'):(window.KeySuiteProductFamilies?.label?.(group,'mapping')||String(value||group).replace(/_/g,' '));
  };
  const priceGroupRegistry=()=>window.KeySuiteProductFamilies?.list?.().map(item=>({value:item.code,label:item.mappingLabel||item.label}))||[];

  const DEFAULT_GENERAL={usdActual:4.5,usdBased:4.5,rmbActual:.65,rmbBased:.65,fuelPrice:2,fuelBasePrice:2,fuelEfficiency:6.3,returnJourney:true};
  const state={
    initialized:false,loading:false,loadPromise:null,coreReady:false,coreError:'',general:{...DEFAULT_GENERAL},generalEditing:false,generalHoldTimer:null,generalHoldTick:null,generalHoldStarted:0,
    brands:[],series:[],mappings:[],assignments:new Map(),customerMargins:new Map(),
    baseMultipliers:{},effectiveMultipliers:{},selectedBrandId:'',selectedFamily:'',selectedProductGroup:'',
    pricingWrapped:false,appWrapped:false,applyingRates:false,applyingMargin:false,quoteObserver:null,customerObserver:null,productDisplayObserver:null,lastCompanyCustomer:'',lastQuoteCustomer:'',mappingSort:{key:'brand',dir:1},mappingBrandFilter:'all'
  };

  function msg(id,text,type=''){
    const n=$(id); if(!n)return; n.textContent=text||''; n.className=`auth-message ${text?'show ':''}${type}`.trim();
  }
  function multibrandDbError(error){
    const text=String(error?.message||error||'Database error');
    return error?.code==='PGRST202'||/keysuite_save_oem_series_mapping_v41503/i.test(text)?`${text}. Run V41503_CHC_G2_PRICE_GROUP_MIGRATION.sql first.`:/keysuite_save_oem_series_mapping_v41413/i.test(text)?`${text}. Run V41413_BRAND_PRODUCT_GROUPS.sql first.`:/keysuite_save_oem_series_mapping_v40404|keysuite_save_oem_brand_v40404|schema cache/i.test(text)?`${text}. Run V40404_SUPABASE_MIGRATION.sql first.`:text;
  }
  function effectiveRate(base,currency){
    const cur=String(currency||'').toUpperCase(); if(cur==='MYR')return 1;
    const actual=cur==='USD'?state.general.usdActual:state.general.rmbActual;
    const based=cur==='USD'?state.general.usdBased:state.general.rmbBased;
    if(!(num(base)>0)||!(actual>0)||!(based>0))return num(base);
    // Keep the stored calculation precision. Rounding belongs only in display.
    return num(base)*(actual/based);
  }
  function buildEffectiveMultipliers(book=state.baseMultipliers){
    const out={}; Object.entries(book||{}).forEach(([family,rates])=>{
      if(['B','BCP','BGF','BGJ','G'].includes(family)){out[family]={...rates};return}
      out[family]={...rates,USD:effectiveRate(rates?.USD,'USD'),RMB:effectiveRate(rates?.RMB,'RMB'),MYR:num(rates?.MYR,1)||1};
    }); return out;
  }
  function currentBrand(){return byBrandId(state.selectedBrandId)||masterBrand();}
  function isMasterBrand(b){return !!b&&(String(b.brand_type||'').toLowerCase()==='master'||String(b.brand_key||'').toLowerCase()==='b.g.reich'||String(b.brand_name||'').toLowerCase()==='b.g.reich');}
  function isUnbrandedOemBrand(b){
    return b?.brand_key!=='dp'&&String(b?.brand_type||'').trim().toLowerCase()==='oem';
  }
  function sourceOfRow(row){try{return JSON.parse(row?.dataset?.pricingSource||'{}')}catch(_){return {}}}
  function pumpDataOfRow(row){try{return JSON.parse(row?.dataset?.pumpData||'{}')}catch(_){return {}}}
  function sourceFamily(source,row=null){return String(source?.product_family||source?.family||source?.productFamily||row?.dataset?.productFamily||'').toUpperCase()}
  function inferFamilyFromPage(page=''){
    const map={productHSC:'HSC',productEngine:'ENGINE',productB:'B',productBCP:'BCP',productChc:'CHC',productCr:'CR',productKv:'KV',productBfi:'BFI',productBfia:'BFI-A',productBdx:'BDX',productBgh:'BGH',productBgch:'BGCH',productBswg:'BSW-G',productBwo:'BWO',productDivertron:'DIVERTRON',productSlj:'SLJ',productSlk:'SLK',productDrainage:'DRAINAGE',productBkpa:'BKP-A',productBpf:'BPF',productBss:'BSS',productJet:'JET',productBwd:'BWD',productBmb:'BMB',productBpt:'BPT',productPool:'POOL',productPm:'PM',productChca:'CHCA',productMovitek:'MOVITEK',productBgf:'BGF',productBGJ:'BGJ',productBrh:'BRH',productBsi:'BSI',productBhi:'BHI',productG:'G',productBsv:'BSV',productBsw:'BSW',productIso:'ISO',productEs:'ES',productMotor:'MOTOR',productGws:'GWS',productKeyplc:'KEYPLC',productManifold:'MANIFOLD',productCoupling:'COUPLING',productBaseplate:'BASEPLATE',selector:'CHC',selectorCr:'CR',selectorKv:'KV',selectorBfi:'BFI',selectorBgf:'BGF',selectorBsw:'BSW',selectorEs:'ES',selectorIso:'ISO'};
    return map[page]||'';
  }
  function inferSeries(model,source={}){
    const raw=String(source.material||source.variant||'').toUpperCase(); if(['CHC','CHCS','CHCN'].includes(raw))return raw;
    if(/^SS\s*316$/.test(raw))return 'CHCN';
    if(/^SS\s*304$/.test(raw))return 'CHCS';
    const m=String(model||'').trim().match(/^(CHCS|CHCN|CHC)\b/i); return m?m[1].toUpperCase():String(source.master_series||'').toUpperCase();
  }
  function resolveChcMapping(brandId,productGroup,variant){
    const group=normalizeProductGroup(productGroup),wanted=String(variant||'CHC').toUpperCase();
    if(!['CHC_G1','CHC_G2','CHC'].includes(group)||!['CHC','CHCS','CHCN'].includes(wanted))return null;
    const rows=state.mappings.filter(m=>String(m.brand_id)===String(brandId)&&m.active!==false&&normalizeProductGroup(m.master_family)===group);
    const exact=rows.filter(m=>String(m.master_series||'').trim().toUpperCase()===wanted);
    if(exact.length===1)return {...exact[0],resolved_source_series:wanted};
    if(exact.length>1){console.warn('Ambiguous CHC variant mapping',brandId,group,wanted);return null}
    const masters=rows.filter(m=>String(m.master_series||'').trim().toUpperCase()==='CHC');
    if(masters.length>1){console.warn('Ambiguous CHC master mapping',brandId,group);return null}
    // Some existing OEM rows name their base sub-series using their own
    // catalogue prefix. A single self-mapping can label this price group.
    // Never use it to choose a variant or to resolve competing mappings.
    const legacy=rows.length===1&&String(rows[0].master_series||'').trim()&&
      String(rows[0].master_series).trim().toUpperCase()===String(rows[0].selling_series||'').trim().toUpperCase();
    const master=masters[0]||(legacy?rows[0]:null);
    const selling=String(master?.selling_series||'').trim();
    if(!selling)return null;
    const suffix=wanted==='CHCS'?'S':wanted==='CHCN'?'N':'';
    return {...master,master_series:wanted,selling_series:selling+suffix,resolved_source_series:wanted,derived_variant:true};
  }
  function resolveChcIdentity(brandId,productGroup,model,material=''){
    const raw=String(model||'').trim(),variant=/^CHCN\b/i.test(raw)?'CHCN':/^CHCS\b/i.test(raw)?'CHCS':chcMasterSeriesFromMaterial(material);
    const mapping=resolveChcMapping(brandId,productGroup,variant);
    if(!mapping)return null;
    const tail=raw.replace(/^(?:CHCN|CHCS|CHC|[A-Za-z][A-Za-z0-9]*)\s*/i,'').trim();
    if(!tail)return null;
    return {sourceModel:`${variant} ${tail}`,sellingModel:`${mapping.selling_series} ${tail}`,sourceSeries:variant,sellingSeries:mapping.selling_series,priceGroup:priceGroupFor(productGroup),mapping};
  }
  function familyMapping(brandId,family,series='',productGroup=''){
    const fam=baseFamily(family),group=normalizeProductGroup(productGroup||family)||fam;
    if(fam==='CHC'){
      const resolved=resolveChcMapping(brandId,group,series||'CHC');
      if(resolved)return resolved;
      if(group==='CHC_G1')return null;
      if(state.mappings.some(m=>String(m.brand_id)===String(brandId)&&m.active!==false&&normalizeProductGroup(m.master_family)===group))return null;
    }
    let rows=state.mappings.filter(m=>String(m.brand_id)===String(brandId)&&m.active!==false&&normalizeProductGroup(m.master_family)===group);
    // Legacy CHC mappings remain valid for an ungenerated CHC group and are a
    // safe technical fallback only. G1/G2 commercial identity is never changed.
    if(!rows.length&&group!==fam){
      rows=state.mappings.filter(m=>String(m.brand_id)===String(brandId)&&m.active!==false&&normalizeProductGroup(m.master_family)===fam);
    }
    if(!rows.length)return null; const wanted=String(series||'').toUpperCase();
    return rows.find(m=>String(m.master_series||'').toUpperCase()===wanted)||rows[0]||null;
  }
  function normalizeMasterModelForMapping(model,family){
    let value=String(model||'').trim();
    if(baseFamily(family)==='CHC')value=value.replace(/^(CHCS|CHCN)\b/i,'CHC');
    return value;
  }
  function modelMapping(brandId,family,model,series='',productGroup=''){
    const fam=baseFamily(family),group=normalizeProductGroup(productGroup||family)||fam;
    if(fam==='CHC'){
      const variant=/^CHCN\b/i.test(String(model))?'CHCN':/^CHCS\b/i.test(String(model))?'CHCS':String(series||'CHC').toUpperCase();
      const resolved=resolveChcMapping(brandId,group,variant);
      if(resolved)return resolved;
      if(group==='CHC_G1')return null;
      if(state.mappings.some(m=>String(m.brand_id)===String(brandId)&&m.active!==false&&normalizeProductGroup(m.master_family)===group))return null;
    }
    let rows=state.mappings.filter(x=>String(x.brand_id)===String(brandId)&&x.active!==false&&normalizeProductGroup(x.master_family)===group);
    if(!rows.length&&group!==fam){
      rows=state.mappings.filter(x=>String(x.brand_id)===String(brandId)&&x.active!==false&&normalizeProductGroup(x.master_family)===fam);
    }
    if(!rows.length)return null;
    const sourceModel=normalizeMasterModelForMapping(model,fam).toUpperCase();
    const matches=rows.filter(x=>{
      const master=String(x.master_series||'').trim().toUpperCase();
      return !!master&&(sourceModel===master||sourceModel.startsWith(master+' ')||sourceModel.startsWith(master+'-'));
    }).sort((a,b)=>String(b.master_series||'').length-String(a.master_series||'').length);
    if(matches.length)return matches[0];
    const wanted=String(series||'').trim().toUpperCase();
    return rows.find(x=>String(x.master_series||'').trim().toUpperCase()===wanted)||rows[0]||null;
  }

  function brandSeriesRow(brandId,productGroup){
    const group=normalizeProductGroup(productGroup);
    return state.series.find(r=>String(r.brand_id)===String(brandId)&&r.active!==false&&normalizeProductGroup(r.product_group)===group)
      ||(group!==baseFamily(group)?state.series.find(r=>String(r.brand_id)===String(brandId)&&r.active!==false&&normalizeProductGroup(r.product_group)===baseFamily(group)):null)
      ||null;
  }
  function brandSeriesFallback(brand,productGroup){
    const group=normalizeProductGroup(productGroup),fam=baseFamily(group),key=String(brand?.brand_key||brand?.brand_name||'').trim().toLowerCase();
    if(group==='CHC_G1'&&isMasterBrand(brand))return 'CHC C4';
    if(group==='CHC_G2'&&isMasterBrand(brand))return 'CHC C6';
    if(fam==='ES')return 'ES';
    if(fam==='CHC'){
      if(isMasterBrand(brand))return 'CHC';
      if(key==='tesk')return 'SVM';
      if(['o.k. pump','o.k.pump','ok pump','vec'].includes(key))return 'VMS';
    }
    if(fam==='MOTOR')return 'Motor';
    const rows=state.mappings.filter(m=>String(m.brand_id)===String(brand?.id)&&m.active!==false&&baseFamily(m.master_family)===fam);
    const preferred=rows.find(m=>String(m.master_series||'').toUpperCase()===fam)||rows[0];
    return String(preferred?.selling_series||preferred?.master_series||productGroupLabel(group)||fam);
  }
  function brandSeriesFor(brandOrId,productGroup){
    const brand=typeof brandOrId==='object'?brandOrId:(byBrandId(brandOrId)||masterBrand());
    const group=normalizeProductGroup(productGroup);
    // V4.21.09: B.G.Reich user-facing CHC generation names are fixed as C4/C6,
    // even if an older saved Brand Series row still contains G1/G2 wording.
    if(isMasterBrand(brand)&&group==='CHC_G1')return 'CHC C4';
    if(isMasterBrand(brand)&&group==='CHC_G2')return 'CHC C6';
    const row=brandSeriesRow(brand?.id,group);
    return String(row?.brand_series||brandSeriesFallback(brand,group)||productGroupLabel(group)).trim();
  }
  function chcMasterSeriesFromMaterial(material=''){
    const v=String(material||'').trim().toUpperCase().replace(/\s+/g,' ');
    if(/(?:CAST\s*IRON|\bCI\b).*CONNECTION/.test(v))return 'CHC';
    if(/^SS\s*316$/.test(v))return 'CHCN';
    if(/^SS\s*304$/.test(v))return 'CHCS';
    return 'CHC';
  }
  function currentChcMaterial(){
    for(const id of ['productMaterial','pumpMaterial','ksDashMaterial']){const el=$(id);if(el&&el.offsetParent!==null&&String(el.value||'').trim())return String(el.value).trim();}
    return sessionStorage.getItem('keysuite-v3944-chc-material')||$('productMaterial')?.value||$('pumpMaterial')?.value||$('ksDashMaterial')?.value||'SS304 (Cast Iron Connection)';
  }
  function currentMasterSeries(family){return String(family||'').toUpperCase()==='CHC'?chcMasterSeriesFromMaterial(currentChcMaterial()):String(family||'').toUpperCase();}
  function marginKey(cid,bid){return `${String(cid)}::${String(bid)}`}
  function customerBrandMargin(cid,bid){
    const key=marginKey(cid,bid);
    if(!state.customerMargins.has(key))return 0;
    const configured=state.customerMargins.get(key);
    return (typeof configured==='number'||typeof configured==='string'&&configured.trim())?Number(configured):NaN;
  }
  function defaultPricingBrand(family){
    const code=baseFamily(family);
    if(code==='GWS')return brandByKey('gws')?.id||GWS_SCOPE_ID;
    if(window.KeySuiteDP?.isFamily(code))return brandByKey('dp')?.id||'';
    if(BUILTIN_FAMILIES.keylargo.some(entry=>entry.family===code))return brandByKey('keylargo')?.id||KEYLARGO_SCOPE_ID;
    if(BUILTIN_FAMILIES['b.g.reich'].some(entry=>entry.family===code))return brandByKey('b.g.reich')?.id||masterBrand()?.id;
    return '';
  }
  function rowBrandId(row){
    const source=sourceOfRow(row),pump=pumpDataOfRow(row);
    return String(row?.dataset?.v391BrandId||source.v391_brand_id||pump.keysuite_brand_id||'');
  }
  function setSelectedBrand(brandId,family='',routePage='',productGroup=''){
    let fam=baseFamily(family),group=normalizeProductGroup(productGroup||family)||fam,target=resolveAuthorityTarget(brandId,group);
    if(scopeEnforced()){if(!target)return false;brandId=target.brandId;fam=baseFamily(target.family);if(!productGroup)group=normalizeProductGroup(target.family)||fam;}
    if(!customerAllowsProduct(brandId,group,fam))return false;
    const brand=byBrandId(brandId)||(scopeEnforced()?null:masterBrand()); if(!brand)return false;
    state.selectedBrandId=String(brand.id); state.selectedFamily=fam; state.selectedProductGroup=group;
    sessionStorage.setItem('keysuite-v391-product-brand',state.selectedBrandId);
    sessionStorage.setItem('keysuite-v391-product-family',state.selectedFamily);
    sessionStorage.setItem('keysuite-v41413-product-group',state.selectedProductGroup);
    postBrandContext(routePage||null);return true;
  }
  function brandContext(brandId=state.selectedBrandId,family=state.selectedFamily,materialOverride='',productGroup=state.selectedProductGroup){
    let fam=baseFamily(family),group=normalizeProductGroup(productGroup||family)||fam,target=resolveAuthorityTarget(brandId,group);
    if(scopeEnforced()){if(!target)return null;brandId=target.brandId;fam=baseFamily(target.family);if(!productGroup)group=normalizeProductGroup(target.family)||fam;}
    if(!customerAllowsProduct(brandId,group,fam))return null;
    const brand=byBrandId(brandId)||(scopeEnforced()?null:masterBrand());
    const material=fam==='CHC'?String(materialOverride||currentChcMaterial()||'SS304 (Cast Iron Connection)').trim():fam==='CR'?String(materialOverride||document.getElementById('crProductMaterial')?.value||'CR').trim():'';
    const masterSeries=fam==='CHC'?chcMasterSeriesFromMaterial(material):fam;
    const map=familyMapping(brand?.id,fam,masterSeries,group);
    const crSeries=fam==='CR'?materialModel('CR',material,'CR'):fam;
    const sellingSeries=String(map?.selling_series||(isMasterBrand(brand)?(fam==='CHC'?masterSeries:crSeries):map?.master_series||masterSeries||fam));
    const brandSeries=brandSeriesFor(brand,group);
    const generation=generationForGroup(group),priceGroup=priceGroupFor(group);
    return brand?{id:String(brand.id),name:String(brand.brand_name||''),key:String(brand.brand_key||''),logo:String(brand.logo_data||''),countryOfOrigin:String(brand.country_of_origin||''),family:fam,productGroup:group,productGroupLabel:productGroupLabel(group),generation,priceGroup,brandSeries,sellingSeries,masterSeries:String(map?.master_series||masterSeries||''),material,templateId:String(brand.quotation_template_id||'')}:null;
  }
  function commercialModelContext(ctx,model){
    const mapping=modelMapping(ctx.id,ctx.family,model,ctx.masterSeries,ctx.productGroup);
    return mapping?{...ctx,masterSeries:mapping.master_series,sellingSeries:mapping.selling_series}:ctx;
  }
  function postBrandContext(page=null,materialOverride=''){
    const ctx=brandContext(state.selectedBrandId,state.selectedFamily,materialOverride); if(!ctx)return;
    // V3.9.4.4.3: targeted/event-driven handoff only. Never sweep every iframe.
    const send=frame=>{try{if(frame?.contentWindow)frame.contentWindow.postMessage({type:'KEYSUITE_V393_BRAND_CONTEXT',brand:ctx},'*')}catch(_){}};
    if(page==='selector')send($('selectorFrame'));
    if(page==='productChc')send($('productSelectorFrame'));
    if(page==='selectorBfi')send($('selectorBfiFrame'));
    if(page==='productBfi')send($('productBfiSelectorFrame'));
    if(page==='selectorEs')send($('selectorEsFrame'));
    if(page==='productEs')send($('productEsSelectorFrame'));
    try{window.dispatchEvent(new CustomEvent('KEYSUITE_V393_BRAND_CONTEXT_CHANGED',{detail:{...ctx,page:page||''}}));}catch(_){}
    decorateProductDisplay();
  }

  function stampRowBrand(row,brandId=state.selectedBrandId,family=state.selectedFamily,{force=false}={}){
    if(!row)return; const existing=rowBrandId(row); if(existing&&!force)return;
    let snapshot;try{snapshot=JSON.parse(row.dataset.quoteItemPayload||'{}').commercialIdentity||pumpDataOfRow(row).commercialIdentity}catch(_){}
    if(snapshot)brandId=snapshot.brandId;
    const brand=byBrandId(brandId); if(!brand){if(snapshot)window.KeySuiteCommercialIdentity?.applyToRow(row);return;}
    if(row.dataset.restoredQuotationItem==='true'){row.dataset.v391BrandId=String(brand.id);return;}
    const source=sourceOfRow(row),pump=pumpDataOfRow(row),detectedFamily=baseFamily(sourceFamily(source,row)||String(family||'').toUpperCase());
    const sourceGeneration=String(source.generation_code||pump.generation_code||pump.keysuite_generation_code||'').toUpperCase();
    const detectedGroup=detectedFamily==='HSC'?'HSC':detectedFamily==='CHC'&&['G1','G2'].includes(sourceGeneration)
      ?`CHC_${sourceGeneration}`
      :(normalizeProductGroup(state.selectedProductGroup)||detectedFamily);
    const rawModel=row.querySelector('.item-model')?.value||pump.quotation_model||pump.model||'';
    const mapping=modelMapping(brand.id,detectedFamily,rawModel,inferSeries(rawModel,source),detectedGroup);
    const masterSeries=String(mapping?.master_series||inferSeries(rawModel,source)||'');
    const sellingSeries=String(mapping?.selling_series||masterSeries||'');
    const generation=generationForGroup(detectedGroup),priceGroup=priceGroupFor(detectedGroup);
    row.dataset.v391BrandId=String(brand.id); row.dataset.v391BrandName=String(brand.brand_name||''); row.dataset.v391Family=detectedFamily;row.dataset.v41413ProductGroup=detectedGroup;row.dataset.v41413PriceGroup=priceGroup;
    source.v391_brand_id=String(brand.id); source.v391_brand_name=String(brand.brand_name||''); source.v391_brand_logo=String(brand.logo_data||''); source.v391_brand_country_of_origin=String(brand.country_of_origin||''); source.v391_product_family=detectedFamily; source.v391_master_series=masterSeries; source.v391_selling_series=sellingSeries;source.v41413_product_group_code=detectedGroup;source.v41413_generation_code=generation;source.v41413_price_group_code=priceGroup;
    pump.keysuite_brand_id=String(brand.id); pump.keysuite_brand_name=String(brand.brand_name||''); pump.keysuite_brand_logo=String(brand.logo_data||''); pump.keysuite_brand_country_of_origin=String(brand.country_of_origin||''); pump.keysuite_product_family=detectedFamily; pump.keysuite_master_series=masterSeries; pump.keysuite_selling_series=sellingSeries;pump.keysuite_product_group_code=detectedGroup;pump.keysuite_generation_code=generation;pump.keysuite_price_group_code=priceGroup;
    if(Object.keys(source).length)row.dataset.pricingSource=JSON.stringify(source);
    if(Object.keys(pump).length)row.dataset.pumpData=JSON.stringify(pump);
    mapRowIdentity(row);
    const brandedPump=pumpDataOfRow(row);if(Object.keys(brandedPump).length){brandedPump.keysuite_brand_id=String(brand.id);brandedPump.keysuite_brand_name=String(brand.brand_name||'');brandedPump.keysuite_brand_logo=String(brand.logo_data||'');brandedPump.keysuite_brand_country_of_origin=String(brand.country_of_origin||'');brandedPump.keysuite_product_family=detectedFamily;brandedPump.keysuite_product_group_code=detectedGroup;brandedPump.keysuite_generation_code=generation;brandedPump.keysuite_price_group_code=priceGroup;brandedPump.keysuite_master_series=masterSeries;brandedPump.keysuite_selling_series=sellingSeries;brandedPump.quotation_model=row.querySelector('.item-model')?.value||brandedPump.quotation_model||brandedPump.model||'';row.dataset.pumpData=JSON.stringify(brandedPump);}
    applyBrandMargin(row,{resetBase:true});
    // Product brand changes never select a quotation template. The current user/customer selection owns it.
    postBrandContext();
  }
  function reapplyQuoteCapacity(row){
    try{window.KeySuiteApp?.syncQuoteCapacityDescription?.(row)}catch(error){console.warn('[KeySuite V4.04.16] Unable to reapply quotation capacity after brand mapping.',error)}
  }
  function materialModel(family,material,model){
    const raw=String(model||'').trim(),value=String(material||'').trim().toUpperCase();
    if(family==='KV'){
      const prefix=['KVC','KV','KVN','KVD','KVSD'].includes(value)?value:/DUPLEX\s*2507/.test(value)?'KVSD':/DUPLEX\s*2205/.test(value)?'KVD':/SS\s*316/.test(value)?'KVN':/CAST\s*IRON/.test(value)?'KVC':'KV';
      return raw.replace(/^(?:KVSD|KVD|KVC|KVN|KV)\b/i,prefix);
    }
    if(family==='CR'){
      const prefix=['CR','CRS','CRN'].includes(value)?value:/SS\s*316/.test(value)?'CRN':/SS\s*304/.test(value)&&!/CAST\s*IRON/.test(value)?'CRS':'CR';
      return raw.replace(/^(?:CRS|CRN|CR)\b/i,prefix);
    }
    return raw;
  }
  function mapRowIdentity(row){
    try{
      const payload=JSON.parse(row?.dataset?.quoteItemPayload||'{}');
      if(payload.commercialIdentity||payload.componentQuote){window.KeySuiteCommercialIdentity?.applyToRow(row);return}
    }catch(_){}
    const bid=rowBrandId(row),brand=byBrandId(bid);if(!row||!brand)return;
    const modelInput=row.querySelector('.item-model'),descInput=row.querySelector('.item-description');if(!modelInput||!descInput)return;
    const source=sourceOfRow(row),pump=pumpDataOfRow(row),family=baseFamily(sourceFamily(source,row)||pump.keysuite_product_family||row.dataset.v391Family||'');
    if(!family||family==='MANUAL'||family==='ASSEMBLY')return;
    if(brand.brand_key==='dp'&&window.KeySuiteDP?.isFamily(family))return;

    if(row.dataset.restoredQuotationItem==='true'){
      if(['KV','CR'].includes(family)&&row.dataset.modelManuallyEdited!=='true'){
        const corrected=materialModel(family,source.material||source.variant||pump.keysuite_material,modelInput.value);
        if(corrected!==modelInput.value){const old=modelInput.value;modelInput.value=corrected;if(row.dataset.descriptionManuallyEdited!=='true')descInput.value=descInput.value.replace(old,corrected);}
      }
      return;
    }

    if(!row.dataset.v391MasterModel)row.dataset.v391MasterModel=source.v391_master_model||source.v390_master_model||pump.base_model||pump.model||modelInput.value||'';
    if(!row.dataset.v391MasterDescription)row.dataset.v391MasterDescription=source.v391_master_description||source.v390_master_description||descInput.value||'';

    let baseModel=String(row.dataset.v391MasterModel||'').trim(),baseDesc=String(row.dataset.v391MasterDescription||'');
    if(family==='CHC'&&row.dataset.modelManuallyEdited!=='true'){
      const material=String(source.material||source.variant||pump.keysuite_material||'').toUpperCase();
      const variant=/CHCN|SS\s*316/.test(material)?'CHCN':/CHCS|SS\s*304(?!\s*\(CAST IRON)/.test(material)?'CHCS':'CHC';
      baseModel=baseModel.replace(/^(?:CHCS|CHCN|CHC)\b/i,variant);
      row.dataset.v391MasterModel=baseModel;
    }
    if(['KV','CR'].includes(family)&&row.dataset.modelManuallyEdited!=='true'){
      baseModel=materialModel(family,source.material||source.variant||pump.keysuite_material,baseModel);
      row.dataset.v391MasterModel=baseModel;
    }
    source.v391_master_model=baseModel;source.v391_master_description=baseDesc;row.dataset.pricingSource=JSON.stringify(source);

    const master=masterBrand();
    if(String(brand.id)===String(master?.id)){
      let masterDesc=baseDesc;
      const masterName=String(brand.brand_name||brand.name||'').trim();
      if(['CHC','ES','CR','KV','BFI','BGF','BSV','BSW','ISO','GWS'].includes(family))masterDesc=window.KeySuiteApp.brandedQuotationDescription(masterDesc,masterName);
      if(family==='MOTOR'&&masterName&&!masterDesc.toLowerCase().includes(masterName.toLowerCase())){
        const lines=masterDesc.split('\n'),idx=Math.max(0,lines.findIndex(line=>line.trim()&&!/^Capacity:/i.test(line.trim())));
        if(lines[idx])lines[idx]=`${masterName} ${lines[idx].trim()}`;
        masterDesc=lines.join('\n');
      }
      masterDesc=masterDesc.replace(/((?:Vertical\s+Multistage|End\s+Suction)\s+Pump\s+Model:\s*)[^\n\r]+/i,`$1${baseModel}`);
      if(row.dataset.modelManuallyEdited!=='true'&&modelInput.value!==baseModel)modelInput.value=baseModel;if(row.dataset.descriptionManuallyEdited!=='true'&&descInput.value!==masterDesc)descInput.value=masterDesc;if(row.dataset.descriptionManuallyEdited!=='true'&&row.dataset.modelManuallyEdited!=='true')reapplyQuoteCapacity(row);return;
    }

    const priceGroup=normalizeProductGroup(
      source.v41413_price_group_code||source.v41413_product_group_code||
      pump.keysuite_price_group_code||pump.keysuite_product_group_code||
      row.dataset.v41413PriceGroup||row.dataset.v41413ProductGroup||
      state.selectedProductGroup||family
    );

    const mapping=modelMapping(brand.id,family,baseModel,inferSeries(baseModel,source),priceGroup);
    const masterSeries=String(mapping?.master_series||source.v391_master_series||pump.keysuite_master_series||inferSeries(baseModel,source)||'').trim();
    const sellingSeries=String(mapping?.selling_series||source.v391_selling_series||pump.keysuite_selling_series||brandSeriesFor(brand,priceGroup)||masterSeries).trim();

    let shownModel=baseModel,shownDesc=baseDesc;

    if(family==='CHC'){
      const normalizedBase=normalizeMasterModelForMapping(baseModel,family);
      if(sellingSeries){
        if(masterSeries){
          const re=masterSeries.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
          shownModel=new RegExp(`^${re}(?=\\s|-|$)`,'i').test(normalizedBase)
            ?normalizedBase.replace(new RegExp(`^${re}(?=\\s|-|$)`,'i'),sellingSeries)
            :normalizedBase.replace(/^(?:CHCS|CHCN|CHC)\b/i,sellingSeries);
        }else{
          shownModel=normalizedBase.replace(/^(?:CHCS|CHCN|CHC)\b/i,sellingSeries);
        }
        shownDesc=shownDesc.replace(/\b(?:CHCS|CHCN|CHC)\b/g,sellingSeries);
      }
    }else if(masterSeries&&sellingSeries){
      const re=masterSeries.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      shownModel=shownModel.replace(new RegExp(`^${re}(?=\\s|-|$)`,'i'),sellingSeries);
      shownDesc=shownDesc.replace(new RegExp(`\\b${re}\\b`,'g'),sellingSeries);
    }

    if(['CHC','ES','CR','KV','BFI','BGF','BSV','BSW','ISO','GWS'].includes(family)){
      shownDesc=window.KeySuiteApp.brandedQuotationDescription(shownDesc,brand.brand_name,master?.brand_name);
    }else if(isUnbrandedOemBrand(brand)){
      const brandName=String(brand.brand_name||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      shownDesc=shownDesc.replace(/B\.G\.Reich\s*/gi,'').replace(/\bOEM\s*/gi,'');
      if(brandName)shownDesc=shownDesc.replace(new RegExp(brandName+'\\s*','gi'),'');
    }else{
      shownDesc=shownDesc.replace(/B\.G\.Reich/gi,String(brand.brand_name||''));
      const brandRe=new RegExp(String(brand.brand_name||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
      if(['CHC','ES','MOTOR'].includes(family)&&!brandRe.test(shownDesc)){
        const lines=shownDesc.split('\n'),idx=Math.max(0,lines.findIndex(line=>line.trim()&&!/^Capacity:/i.test(line.trim())));
        if(lines[idx])lines[idx]=`${brand.brand_name} ${lines[idx].trim()}`;
        shownDesc=lines.join('\n');
      }
    }

    source.v391_master_series=masterSeries;source.v391_selling_series=sellingSeries;row.dataset.pricingSource=JSON.stringify(source);
    const nextPump=pumpDataOfRow(row);
    if(Object.keys(nextPump).length){
      nextPump.keysuite_master_series=masterSeries;nextPump.keysuite_selling_series=sellingSeries;nextPump.quotation_model=shownModel;
      row.dataset.pumpData=JSON.stringify(nextPump);
    }
    // Keep the quotation description's pump model identical to the displayed model.
    // Earlier alias passes independently rewrote the description and could collapse
    // significant punctuation (for example VMS 2-22 became VMS 222).
    shownDesc=shownDesc.replace(/((?:Vertical\s+Multistage|End\s+Suction)\s+Pump\s+Model:\s*)[^\n\r]+/i,`$1${shownModel}`);
    if(row.dataset.modelManuallyEdited!=='true'&&modelInput.value!==shownModel)modelInput.value=shownModel;if(row.dataset.descriptionManuallyEdited!=='true'&&descInput.value!==shownDesc)descInput.value=shownDesc;if(row.dataset.descriptionManuallyEdited!=='true'&&row.dataset.modelManuallyEdited!=='true')reapplyQuoteCapacity(row);
  }
  function calculateWithBrandMargin(source,brandMargin){
    if(source?.manual_override===true||!Number.isFinite(brandMargin)||brandMargin<0||brandMargin>=1)return null;
    const result=calculateBaseWithBrandMargin(source,brandMargin);if(!result)return null;
    if(String(source?.product_family||'').toUpperCase()==='KEYPLC'){
      const surcharge=source?.fixed_price?0:num(source?.enclosure_surcharge,0);
      return {...result,final:result.final+surcharge,unrounded:result.unrounded+surcharge,beforeFuel:result.beforeFuel+surcharge};
    }
    const pump=['ES','ISO'].includes(source?.product_family);
    const addon=source?.fixed_price?0:num(source?.seal_addon_myr,0)+num(source?.component_addon_myr,0);
    if(pump&&source?.fixed_price){
      const component=num(source.component_addon_myr,0);
      return {...result,unrounded:result.final,final:result.final,beforeFuel:result.final-component};
    }
    const fixedAccessory=Math.max(0,num(source?.fixed_addon_myr,0));
    return {...result,final:result.final+addon+fixedAccessory,unrounded:result.unrounded+addon};
  }
  function calculateBaseWithBrandMargin(source,brandMargin){
    const base=num(source?.base_myr,NaN)+num(source?.motor_source_adjustment,0)+num(source?.source_accessory_adjustment,0);if(!(base>0))return null;
    const safe=v=>{v=num(v,0);return v>=0&&v<1?v:0};
    const rarity=String(source?.rarity||'many').toLowerCase();
    if(rarity==='fixed'||source?.fixed_price===true){const final=base/(1-brandMargin);return {adjustedBase:base,withTransport:final,afterBrand:final,unrounded:final,final}}
    // V5.00.34 Phase 05: Brand Margin uses KeySuite's established gross-margin
    // recovery semantics, but it belongs immediately after converted source MYR.
    // Fixed Trimming and Transport therefore remain outside its calculation base.
    const afterBrand=base/(1-brandMargin);
    const marginPrice=afterBrand/(1-safe(source?.margin));
    const afterNormal=(rarity==='common'||rarity==='rare')?marginPrice/(1-safe(source?.normal)):marginPrice;
    const afterRare=rarity==='rare'?afterNormal/(1-safe(source?.rare)):afterNormal;
    const withTrimming=afterRare+num(source?.trimming,0);
    const withTransport=withTrimming+num(source?.transport,0);
    const afterCommission=source?.include_commission===false?withTransport:withTransport/(1-safe(source?.commission));
    const afterSet=source?.include_set_discount===false?afterCommission:afterCommission/(1-safe(source?.set_discount));
    const beforeFuel=source?.include_final_discount===false?afterSet:afterSet/(1-safe(source?.final_discount));
    const fuel=source?.include_fuel_charge===false?0:num(source?.fuel_charge,0),unrounded=beforeFuel+fuel;
    const baseResult={adjustedBase:base,afterBrand,marginPrice,afterNormal,afterRare,withTrimming,withTransport,afterCommission,afterSetDiscount:afterSet,beforeFuel,fuelCharge:fuel,unrounded,final:roundUp10(unrounded)};
    const motorReplacement=source?.motor_replacement;
    if(!motorReplacement||motorReplacement.bareShaft)return baseResult;
    const includedSource=motorReplacement.includedMotorPricingSource||motorReplacement.included_motor_pricing_source;
    const replacementSource=motorReplacement.replacementMotorPricingSource||motorReplacement.replacement_motor_pricing_source;
    if(includedSource&&replacementSource){
      const included=calculateWithBrandMargin(includedSource,brandMargin),replacement=calculateWithBrandMargin(replacementSource,brandMargin);
      if(!included||!replacement)return null;
      const replacementUnrounded=Math.max(0,baseResult.final-included.final+replacement.final);
      return {...baseResult,motorIncludedFinal:included.final,motorReplacementFinal:replacement.final,unrounded:replacementUnrounded,final:roundUp10(replacementUnrounded)};
    }
    // Compatibility for V4.29.13 snapshots: retain their recorded motor delta
    // instead of discarding it and restoring the unmodified pump price.
    const legacyAdjustment=num(motorReplacement.priceAdjustmentFinal??motorReplacement.price_adjustment_final,0);
    const replacementUnrounded=Math.max(0,baseResult.final+legacyAdjustment);
    return {...baseResult,unrounded:replacementUnrounded,final:roundUp10(replacementUnrounded)};
  }
  function applyBrandMargin(row,{resetBase=false}={}){
    if(!row||state.applyingMargin||row.dataset.restoredQuotationItem==='true'||window.KeySuiteApp?.isQuotationSealed?.())return;const price=row.querySelector('.item-price');if(!price)return;
    const bid=rowBrandId(row);if(!bid)return;const source=sourceOfRow(row);if(source.manual_override===true||source.quotation_manual_unit_price!=null||source.bsi_audit_ref)return;const cid=quoteCustomerId(),margin=customerBrandMargin(cid,bid);
    if(source.carried_final_price===true||String(source.product_family).toUpperCase()==='ASSEMBLY')return;
    const invalidMessage='Cannot quote: Brand Margin must be a valid percentage from 0% to below 100%.';
    if(!Number.isFinite(margin)||margin<0||margin>=1){row.dataset.pricingValidationError=invalidMessage;return;}
    if(row.dataset.pricingValidationError===invalidMessage)delete row.dataset.pricingValidationError;
    if(String(source.pricing_brand_id||'')===String(bid)&&String(source.customer_id||'')===String(cid)&&source.brand_margin===margin)return;
    state.applyingMargin=true;
    try{
      const pricing=window.KeySuitePricing;
      const customer=window.KeySuiteApp?.getPricingCustomer?.();
      const category=window.KEYSUITE_SECURE_DATA?.categories?.find(cat=>String(cat.id)===String(customer?.pricingCategoryId));
      const found=source.product_family&&pricing?.repriceSource?.({...source,v391_brand_id:bid},'quotation',{customer,category});
      if(found?.calc&&Number(found.calc.finalPrice)>0&&!pricing.quoteBlockReason(found.calc)){
        price.value=found.calc.finalPrice.toFixed(2);
        const refreshed=JSON.stringify({...source,...pricing.sourceSnapshot(found)});
        price.dispatchEvent(new Event('input',{bubbles:true}));
        row.dataset.pricingSource=refreshed;
        return;
      }
      const adjusted=calculateWithBrandMargin(source,margin);
      if(adjusted){
        price.value=adjusted.final.toFixed(2);source.brand_margin=margin;source.adjusted_base_myr=adjusted.adjustedBase;source.after_brand_margin_price=adjusted.afterBrand;source.margin_price=adjusted.marginPrice;source.after_normal=adjusted.afterNormal;source.after_rare=adjusted.afterRare;source.with_trimming=adjusted.withTrimming;source.with_transport=adjusted.withTransport;source.after_commission=adjusted.afterCommission;source.after_set_discount=adjusted.afterSetDiscount;source.before_fuel=adjusted.beforeFuel;source.unrounded_price=adjusted.unrounded;source.calculated_price=adjusted.final;row.dataset.pricingSource=JSON.stringify(source);
        if(margin>0){row.dataset.v391MarginApplied=String(margin);row.title=`${byBrandId(bid)?.brand_name||'Brand'} Margin ${(margin*100).toFixed(1)}% applied after Converted MYR.`;}else{delete row.dataset.v391MarginApplied;if(/Margin .*applied/.test(row.title||''))row.title='';}
      }
      const keepSource=row.dataset.pricingSource||'';price.dispatchEvent(new Event('input',{bubbles:true}));if(keepSource)row.dataset.pricingSource=keepSource;
    }finally{state.applyingMargin=false;}
  }
  function applyAllRows({resetBase=false}={}){
    document.querySelectorAll('#quoteItems .quote-item').forEach(row=>{
      const existing=rowBrandId(row); if(existing){mapRowIdentity(row);applyBrandMargin(row,{resetBase});}
    });
  }

  function wrapPricing(){
    if(state.pricingWrapped||!window.KeySuitePricing)return; state.pricingWrapped=true;
    const originalInit=window.KeySuitePricing.init?.bind(window.KeySuitePricing),originalSync=window.KeySuitePricing.syncPriceListSettings?.bind(window.KeySuitePricing),originalRefresh=window.KeySuitePricing.refreshQuotePrices?.bind(window.KeySuitePricing);
    const originalFormula=window.KeySuitePricing.formula?.bind(window.KeySuitePricing);
    if(originalFormula)window.KeySuitePricing.formula=(...args)=>{const text=String(originalFormula(...args)||'');return text.includes('Brand Margin')?text:text.replace(/(=\s*[^→]+)(\s*→)/,'$1 → ÷ (1 − Brand Margin)$2');};
    if(originalInit)window.KeySuitePricing.init=(data={},access)=>{
      let next=data||{}; if(next.productMultipliers){state.baseMultipliers=clone(next.productMultipliers);state.effectiveMultipliers=buildEffectiveMultipliers();next={...next,productMultipliers:clone(state.effectiveMultipliers)};}
      next={...next,fuel_price:state.general.fuelPrice,fuel_base_price:state.general.fuelBasePrice}; const r=originalInit(next,access); setTimeout(()=>{applyEffectiveRates();applyAllRows({resetBase:true});hideOldFuel();},0);return r;
    };
    if(originalSync)window.KeySuitePricing.syncPriceListSettings=(next={})=>{
      if(state.applyingRates)return originalSync(next); if(next.productMultipliers){state.baseMultipliers=clone(next.productMultipliers);state.effectiveMultipliers=buildEffectiveMultipliers();next={...next,productMultipliers:clone(state.effectiveMultipliers)};}
      next={...next,fuel_price:state.general.fuelPrice,fuel_base_price:state.general.fuelBasePrice,fuel_efficiency:state.general.fuelEfficiency,return_journey:state.general.returnJourney}; const r=originalSync(next);setTimeout(()=>{decorateProductRates();applyAllRows({resetBase:true});},0);return r;
    };
    if(originalRefresh)window.KeySuitePricing.refreshQuotePrices=(...args)=>{const r=originalRefresh(...args);setTimeout(()=>applyAllRows({resetBase:true}),0);return r;};
  }
  function wrapApp(){
    if(state.appWrapped||!window.KeySuiteApp)return; state.appWrapped=true;
    const original=window.KeySuiteApp.addExternalQuoteItem?.bind(window.KeySuiteApp);
    if(original)window.KeySuiteApp.addExternalQuoteItem=data=>{data=window.KeySuiteCommercialIdentity?.stamp(data||{})||data;
      const explicitBrand=String(data?.brand??data?.brandName??data?.pumpData?.keysuite_brand_name??data?.pricingSource?.v391_brand_name??'').trim();
      const explicitId=String(data?.brandId??data?.pumpData?.keysuite_brand_id??data?.pricingSource?.v391_brand_id??'').trim();
      const family=String(data?.productFamily||data?.pricingSource?.product_family||state.selectedFamily||'').toUpperCase();
      const selectedProductBrand=family&&baseFamily(family)===baseFamily(state.selectedFamily)&&!data?.manualItem&&!data?.manualBrandOverride&&!data?.brandManuallyEdited&&!data?.descriptionManuallyEdited?byBrandId(state.selectedBrandId):null;
      const selected=byBrandId(explicitId)||state.brands.find(brand=>String(brand.brand_name||'').toLowerCase()===explicitBrand.toLowerCase())||(!data?.commercialIdentity&&family!=='ASSEMBLY'?selectedProductBrand:null);
      const identity=data?.commercialIdentity;
      const chosenBrand=identity?(byBrandId(identity.brandId)?.brand_name?.replace(/^[-–—]$/,'')===identity.brand?byBrandId(identity.brandId):null):(explicitBrand==='-'&&selected?.brand_name!=='-'?null:selected);
      const copy={...(data||{})};if(chosenBrand&&!copy.descriptionManuallyEdited){copy.brand=chosenBrand.brand_name;copy.brandName=chosenBrand.brand_name;copy.brandId=chosenBrand.id}if(copy.pumpData&&chosenBrand)copy.pumpData={...copy.pumpData,keysuite_brand_id:chosenBrand.id,keysuite_brand_name:chosenBrand.brand_name};if(copy.pricingSource)copy.pricingSource={...copy.pricingSource,v391_brand_id:chosenBrand?.id||'',v391_brand_name:chosenBrand?.brand_name||'',v391_brand_logo:chosenBrand?.logo_data||'',v391_brand_country_of_origin:chosenBrand?.country_of_origin||'',v391_product_family:family};
      const row=original(copy);
      if(row){
        if(chosenBrand)stampRowBrand(row,chosenBrand.id,family,{force:true});window.KeySuiteCommercialIdentity?.applyToRow(row);
        window.KeySuiteApp.captureQuotationItemOriginal(row,{replace:true});
        if(typeof calcTotal==='function')calcTotal();
      }
      return row;
    };
  }

  function applyEffectiveRates(){
    if(!window.KeySuitePricing||state.applyingRates)return; if(!Object.keys(state.baseMultipliers).length)state.baseMultipliers=clone(window.KEYSUITE_SECURE_DATA?.productMultipliers||{});
    state.effectiveMultipliers=buildEffectiveMultipliers(); state.applyingRates=true;
    try{
      if(window.KEYSUITE_SECURE_DATA){window.KEYSUITE_SECURE_DATA.productMultipliers=clone(state.effectiveMultipliers);window.KEYSUITE_SECURE_DATA.fuel_price=state.general.fuelPrice;window.KEYSUITE_SECURE_DATA.fuel_base_price=state.general.fuelBasePrice;window.KEYSUITE_SECURE_DATA.fuel_efficiency=state.general.fuelEfficiency;window.KEYSUITE_SECURE_DATA.return_journey=state.general.returnJourney;}
      window.KeySuitePricing.syncPriceListSettings?.({productMultipliers:clone(state.effectiveMultipliers),fuel_price:state.general.fuelPrice,fuel_base_price:state.general.fuelBasePrice,fuel_efficiency:state.general.fuelEfficiency,return_journey:state.general.returnJourney});
    }finally{state.applyingRates=false;}
    renderEffectiveRates();decorateProductRates();
  }
  function decorateProductRates(){
    const chcFamily=String($('chcPriceGeneration')?.value||'G2').toUpperCase()==='G1'?'CHC_G1':'CHC_G2';
    const map={[chcFamily]:['chcUsdMultiplier','chcRmbMultiplier'],ES:['esUsdMultiplier','esRmbMultiplier'],GWS:['gwsUsdMultiplier','gwsRmbMultiplier'],KEYPLC:['keyplcUsdMultiplier','keyplcRmbMultiplier'],MANIFOLD:['manifoldUsdMultiplier','manifoldRmbMultiplier'],MOTOR:['motorUsdMultiplier','motorRmbMultiplier'],COUPLING:['couplingUsdMultiplier','couplingRmbMultiplier']};
    Object.entries(map).forEach(([fam,ids])=>ids.forEach((id,i)=>{const input=$(id);if(!input)return;let note=$(`v391Effective_${id}`);if(!note){note=document.createElement('div');note.id=`v391Effective_${id}`;note.className='v391-effective-note';input.closest('div')?.appendChild(note);}const cur=i?'RMB':'USD',digits=cur==='USD'?2:3,base=num(state.baseMultipliers?.[fam]?.[cur],num(input.value)),eff=effectiveRate(base,cur);note.innerHTML=`Base ${base.toFixed(digits)} → <b>Effective ${eff.toFixed(digits)}</b>`;}));
  }

  function injectStyle(){
    if($('v391Style'))return; const s=document.createElement('style');s.id='v391Style';s.textContent=`
      .v391-card{background:#fff;border:1px solid #dce4ec;border-radius:14px;padding:18px}.v391-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}.v391-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}.v391-field label{display:block;font-weight:700;margin:0 0 6px}.v391-field input,.v391-field select{width:100%;box-sizing:border-box}.v391-table input,.v391-table select{min-width:88px}.v40401-sort{border:0;background:transparent;padding:0;font:inherit;font-weight:800;color:inherit;cursor:pointer;white-space:nowrap}.v40401-sort.active{color:#0f4c81}.v40401-map-delete.holding{background:#fee2e2!important;border-color:#dc2626!important;color:#991b1b!important}.v391-compact{display:grid;gap:9px;margin-top:10px}.v391-compact-head,.v391-compact-row{display:grid;grid-template-columns:110px minmax(115px,170px) minmax(115px,170px);gap:10px;align-items:center}.v391-compact-row>label{margin:0;font-weight:800}.v391-compact input{width:100%;box-sizing:border-box}.v391-fuel-compact .v391-compact-row{grid-template-columns:110px minmax(115px,170px)}.v391-note{font-size:12px;color:#64748b;margin-top:6px;line-height:1.4}.v391-chip{display:inline-flex;padding:4px 9px;border-radius:999px;background:#eaf4ff;border:1px solid #bfdbfe;font-size:12px;font-weight:800}.v391-general-locked input{background:#f3f4f6!important;color:#6b7280!important;cursor:not-allowed}.v391-row-brand-chip{display:inline-flex;margin:5px 0 0 8px;padding:2px 7px;border-radius:999px;background:#eef6ff;border:1px solid #bfdcff;color:#1e4f7a;font-size:10px;font-weight:800;vertical-align:middle}.v391-logo-preview{width:100%;height:120px;object-fit:contain;border:1px solid #dbe4ec;border-radius:10px;background:#fff;padding:12px}.v391-brand-logo-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.v392-logo-panel{display:grid;grid-template-columns:minmax(220px,320px) minmax(280px,1fr);gap:18px;align-items:start}.v392-logo-preview-box{border:1px solid #dbe4ec;border-radius:12px;background:#f8fafc;padding:12px}.v392-logo-help{font-size:12px;color:#64748b;line-height:1.5;margin-top:8px}@media(max-width:760px){.v392-logo-panel{grid-template-columns:1fr}}.v391-brand-tree{display:grid;gap:4px;padding:3px 0 4px}.v391-brand-tree details{border-radius:7px;overflow:hidden}.v391-brand-tree summary{list-style:none;cursor:pointer;padding:8px 11px;font:inherit;font-weight:400;color:#dbeafe;display:flex;align-items:center;gap:7px}.v391-brand-tree .v391-brand-root[open]>summary,.v391-brand-tree .v391-direct-brand-root[open]>summary{background:#5891D6;color:#fff}.v391-brand-tree .v391-brand-list>details>summary{font:inherit;font-weight:400;color:#fff}.v391-brand-tree summary::-webkit-details-marker{display:none}.v391-brand-tree summary:before{content:'▶';font-size:9px;opacity:.8}.v391-brand-tree details[open]>summary:before{content:'▼'}.v391-brand-tree .v391-brand-list>details>summary{padding-left:20px}.v391-brand-tree .v391-brand-root>summary,.v391-brand-tree .v391-direct-brand-root>summary{color:#fff}.v391-brand-tree .v391-family-btn{display:block;width:calc(100% - 18px);margin:1px 9px 3px;padding:7px 11px 7px 24px;text-align:left;border:0;border-radius:6px;background:transparent;color:#cbd5e1;cursor:pointer}.v391-brand-tree .v391-family-btn:hover,.v391-brand-tree .v391-family-btn.active{background:rgba(255,255,255,.12);color:#fff}.v391-brand-tree .v391-direct-product-btn{display:block;width:100%;margin:0;padding:8px 11px;text-align:left;border:0;border-radius:7px;background:transparent;color:#fff;cursor:pointer;font:inherit;font-weight:400}.v391-brand-tree .v391-direct-product-btn:hover,.v391-brand-tree .v391-direct-product-btn.active{background:rgba(255,255,255,.12);color:#fff}.v391-effective-note{font-size:11px;color:#475569;margin-top:4px}.v391-effective-note b{color:#0f766e}.v391-margin-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:12px}.v391-margin-item{border:1px solid #e2e8f0;border-radius:9px;padding:10px;background:#fbfdff}.v391-margin-item label{display:block;font-weight:800;margin-bottom:6px}.v391-margin-input-wrap{display:grid;grid-template-columns:1fr auto;gap:5px;align-items:center}.v391-margin-default{font-size:10px;color:#64748b;margin-top:5px}.fuel-inline-setting{display:none!important}@media(max-width:700px){.v391-pair{grid-template-columns:1fr}}
      #v391MappingTable{table-layout:fixed;width:100%;min-width:1240px}
      #v391MappingTable th,#v391MappingTable td{box-sizing:border-box;overflow:hidden}
      #v391MappingTable th:nth-child(1),#v391MappingTable td:nth-child(1){width:13%}
      #v391MappingTable th:nth-child(2),#v391MappingTable td:nth-child(2){width:13%}
      #v391MappingTable th:nth-child(3),#v391MappingTable td:nth-child(3){width:17%}
      #v391MappingTable th:nth-child(4),#v391MappingTable td:nth-child(4){width:16%}
      #v391MappingTable th:nth-child(5),#v391MappingTable td:nth-child(5){width:16%}
      #v391MappingTable th:nth-child(6),#v391MappingTable td:nth-child(6){width:6%}
      #v391MappingTable th:nth-child(7),#v391MappingTable td:nth-child(7){width:19%}
      #v391MappingTable input,#v391MappingTable select{width:100%;min-width:0;box-sizing:border-box;text-overflow:ellipsis}
      #v391MappingTable .v391-map-active{width:18px}
      #v391MappingTable td:last-child>div{display:flex;gap:6px}
      #v391MappingTable td:last-child .btn{min-width:0}
      #v391MappingFilter{min-width:190px;max-width:300px}
    `;document.head.appendChild(s);
  }
  function hideOldFuel(){document.querySelectorAll('.fuel-inline-setting').forEach(n=>n.style.setProperty('display','none','important'));const card=document.querySelector('.key-module-card[data-go="companyPricing"] p');if(card)card.textContent='Assign customer pricing categories and view protected product selling prices.';}

  function addDashboardCards(){
    const pg=document.querySelector('#priceListDashboard .pricelist-dashboard-grid'); if(pg&&!$('v391GeneralCard')){const b=document.createElement('button');b.id='v391GeneralCard';b.type='button';b.className='key-module-card';b.innerHTML='<span class="module-icon">GEN</span><h2>General Pricelist</h2><p>Currency Actual/Based, global Fuel Price and default Brand Margin.</p><span class="module-order">GLOBAL</span>';b.onclick=()=>showPage('generalPriceList');pg.prepend(b);}
    const kg=document.querySelector('#keyDashboard .key-dashboard-grid'); if(kg&&!$('v391BrandsCard')){const b=document.createElement('button');b.id='v391BrandsCard';b.type='button';b.className='key-module-card';b.innerHTML='<span class="module-icon">BR</span><h2>Brands</h2><p>Brand identity, logo, OEM family mapping and quotation template.</p><span class="module-order">MULTI-BRAND</span>';kg.appendChild(b);}const brandCard=$('v391BrandsCard');if(brandCard){brandCard.dataset.go='brandManagement';brandCard.onclick=()=>showPage('brandManagement');}
  }
  function addPages(){
    const main=document.querySelector('main'); if(!main)return;
    $('generalPriceList')?.remove(); $('brandManagement')?.remove();
    const general=document.createElement('section');general.id='generalPriceList';general.className='page';general.innerHTML=`
      <div class="key-back-row"><button class="btn secondary" id="v391BackPrice">← Price List</button></div>
      <div class="page-title-row"><div><h1>General Pricelist</h1><div class="muted">Global reference values used by all product pricelists.</div></div><div style="display:flex;gap:8px;align-items:center"><span class="v391-chip">V3.9.3</span><button class="btn secondary" id="v391UnlockGeneral">Hold 3s to Edit</button></div></div>
      <div id="v391GeneralMessage" class="auth-message"></div>
      <div id="v391GeneralEditor" class="v391-general-locked">
        <div class="v391-grid">
          <div class="v391-card"><h2>Currency Exchange</h2><div class="v391-compact"><div class="v391-compact-head"><span></span><b>Actual</b><b>Based</b></div><div class="v391-compact-row"><label>USD 1 = MYR</label><input id="v391UsdActual" type="number" min="0.000001" step="0.0001"><input id="v391UsdBased" type="number" min="0.000001" step="0.0001"></div><div class="v391-compact-row"><label>RMB 1 = MYR</label><input id="v391RmbActual" type="number" min="0.000001" step="0.0001"><input id="v391RmbBased" type="number" min="0.000001" step="0.0001"></div></div><div class="v391-note">Effective Product Rate = Base × (Actual ÷ Based). Rates retain full precision for calculation and display to 3 decimals. Base product rates are never overwritten.</div></div>
          <div class="v391-card"><h2>Fuel Settings</h2><div class="v391-compact v391-fuel-compact"><div class="v391-compact-row"><label>Actual (RM/L)</label><input id="v391FuelActual" type="number" min="0" step="0.01"></div><div class="v391-compact-row"><label>Based (RM/L)</label><input id="v391FuelBased" type="number" min="0" step="0.01"></div><div class="v391-compact-row"><label>Efficiency</label><input id="v391FuelEfficiency" type="number" min="0.01" step="0.01" aria-label="Fuel Efficiency in kilometres per litre"></div><div class="v391-compact-row"><label>Return Journey</label><select id="v391ReturnJourney"><option value="yes">Yes</option><option value="no">No</option></select></div></div><div class="v391-note">Fuel Efficiency is measured in km/L. Return Journey uses a roundtrip multiplier; No uses one-way distance.</div></div>
        </div>
        <div class="v391-card" style="margin-top:16px"><div class="page-title-row"><div><h2 style="margin:0">Effective Product Exchange Rates</h2><div class="muted">Base rates remain editable in their own product pricelist.</div></div></div><div class="table-wrap"><table class="v391-table"><thead><tr><th>Pricelist</th><th>USD Base</th><th>USD Effective</th><th>RMB Base</th><th>RMB Effective</th></tr></thead><tbody id="v391EffectiveRates"></tbody></table></div></div>
        <div class="v391-card" style="margin-top:16px"><div class="page-title-row"><div><h2 style="margin:0">Default Brand Margin</h2><div class="muted">New/no-override customer margins fall back to these values.</div></div></div><div class="table-wrap"><table class="v391-table"><thead><tr><th>Brand</th><th>Default Margin %</th></tr></thead><tbody id="v391DefaultMarginRows"></tbody></table></div></div>
        <div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="v391SaveGeneral">Save General Pricelist</button></div>
      </div>`;main.appendChild(general);
    const brands=document.createElement('section');brands.id='brandManagement';brands.className='page';brands.innerHTML=`
      <div class="key-back-row"><button class="btn secondary" id="v391BackKey">← Key Dashboard</button></div>
      <div class="page-title-row"><div><h1>Brands</h1><div class="muted">Selected product brand controls quotation identity and curve/technical PDF logo.</div></div><button class="btn" id="v391AddBrand">+ Add Brand</button></div>
      <div id="v391BrandMessage" class="auth-message"></div>
      <div class="v391-card"><div class="table-wrap"><table class="v391-table"><thead><tr><th>Brand</th><th>Code</th><th>Type</th><th>Country of Origin</th><th>Quotation Template</th><th>Active</th><th></th></tr></thead><tbody id="v391BrandRows"></tbody></table></div><div class="v391-note">Country of Origin is brand-specific and is used in customer-facing technical/curve PDFs where that field is displayed.</div></div>
      <div class="v391-card" style="margin-top:16px"><div class="page-title-row"><div><h2 style="margin:0">Brand Logo</h2><div class="muted">Logo used by that brand's pump curve and technical PDFs.</div></div></div><div class="v392-logo-panel"><div><label>Select Brand</label><select id="v392LogoBrandSelect"></select><div class="v392-logo-help"><b>Brand Logo:</b> 900 × 200 px, transparent PNG preferred, JPG/WebP accepted, maximum 2 MB. Uploaded images are fitted proportionally into a 900 × 200 px canvas without stretching or cropping.</div></div><div class="v392-logo-preview-box"><img id="v392BrandLogoPreview" class="v391-logo-preview" alt="Brand logo preview"><div id="v393BrandLogoStatus" class="v392-logo-help"></div><input id="v392BrandLogoFile" type="file" accept="image/png,image/jpeg,image/webp" hidden><div class="v391-brand-logo-actions" style="margin-top:10px"><button class="btn secondary" id="v392UploadLogo" type="button">Upload / Replace</button><button class="btn secondary" id="v392RemoveLogo" type="button">Remove</button><button class="btn" id="v392SaveLogo" type="button">Save Logo</button></div></div></div></div>
      <div class="v391-card" style="margin-top:16px"><div class="page-title-row"><div><h2 style="margin:0">OEM Series Mapping</h2><div class="muted">Brand → Main Series → Sub Series → Model. Engineering names remain internal.</div></div><button class="btn" id="v391AddMapping">+ Add Mapping</button></div><label for="v391MappingFilter" style="display:block;font-weight:700;margin:12px 0 5px">Filter by Brand</label><select id="v391MappingFilter" aria-label="Filter by Brand"><option value="all">All Brands</option></select><div class="table-wrap"><table class="v391-table" id="v391MappingTable"><thead><tr><th><button class="v40401-sort active" type="button" data-map-sort="brand">Brand ↑</button></th><th><button class="v40401-sort" type="button" data-map-sort="family">Price Group</button></th><th><button class="v40401-sort" type="button" data-map-sort="series">Brand Series</button></th><th>Base Sub Series</th><th>Selling Sub Series</th><th>Active</th><th></th></tr></thead><tbody id="v391MappingRows"></tbody></table></div></div>`;main.appendChild(brands);
    $('v391BackPrice').onclick=()=>window.KeySuiteApp?.showPage?.('priceListDashboard'); $('v391BackKey').onclick=()=>window.KeySuiteApp?.showPage?.('keyDashboard');
    $('v392LogoBrandSelect').addEventListener('change',renderBrandLogoPanel);
    $('v392UploadLogo').onclick=()=>$('v392BrandLogoFile').click();
    $('v392BrandLogoFile').onchange=async()=>{const f=$('v392BrandLogoFile').files?.[0];if(!f)return;try{const data=await optimizeLogo(f);$('v392BrandLogoPreview').src=data;$('v392BrandLogoPreview').dataset.pending=data;msg('v391BrandMessage','Logo ready. Press Save Logo to store it.','info');}catch(e){msg('v391BrandMessage',e.message||String(e),'error')}};
    $('v392RemoveLogo').onclick=()=>{$('v392BrandLogoPreview').removeAttribute('src');$('v392BrandLogoPreview').dataset.pending='';$('v392BrandLogoPreview').dataset.remove='1';};
    $('v392SaveLogo').onclick=saveBrandLogoPanel;
    $('v391UnlockGeneral').addEventListener('pointerdown',startGeneralHold);['pointerup','pointerleave','pointercancel'].forEach(n=>$('v391UnlockGeneral').addEventListener(n,stopGeneralHold));$('v391UnlockGeneral').oncontextmenu=e=>e.preventDefault();
    $('v391SaveGeneral').onclick=saveGeneral; $('v391AddBrand').onclick=()=>addBrandRow(); $('v391AddMapping').onclick=()=>addMappingRow(); $('v391MappingFilter').onchange=e=>{state.mappingBrandFilter=e.target.value;renderMappings()}; document.querySelectorAll('[data-map-sort]').forEach(b=>b.onclick=()=>setMappingSort(b.dataset.mapSort));
  }
  function showPage(id){window.KeySuiteApp?.showPage?.(id);if(id==='generalPriceList')renderGeneral();if(id==='brandManagement')renderBrands();}

  function stopGeneralHold(reset=true){
    if(state.generalHoldTimer)clearTimeout(state.generalHoldTimer);if(state.generalHoldTick)clearInterval(state.generalHoldTick);state.generalHoldTimer=state.generalHoldTick=null;
    const b=$('v391UnlockGeneral');if(b&&reset&&!state.generalEditing)b.textContent='Hold 3s to Edit';
  }
  function startGeneralHold(e){
    if(!canManagePrice()||state.generalEditing)return;if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();stopGeneralHold(false);state.generalHoldStarted=Date.now();
    const b=$('v391UnlockGeneral'),tick=()=>{const left=Math.max(0,3000-(Date.now()-state.generalHoldStarted));if(b)b.textContent=`Edit in ${(left/1000).toFixed(1)}s`;};tick();state.generalHoldTick=setInterval(tick,100);state.generalHoldTimer=setTimeout(()=>{stopGeneralHold(false);state.generalEditing=true;renderGeneral();msg('v391GeneralMessage','Editing enabled. Save when finished.','info');},3000);
  }
  function renderGeneral(){
    if(!$('v391UsdActual'))return; $('v391UsdActual').value=num(state.general.usdActual,4.5).toFixed(4);$('v391UsdBased').value=num(state.general.usdBased,4.5).toFixed(4);$('v391RmbActual').value=num(state.general.rmbActual,.65).toFixed(4);$('v391RmbBased').value=num(state.general.rmbBased,.65).toFixed(4);$('v391FuelActual').value=num(state.general.fuelPrice,2).toFixed(2);$('v391FuelBased').value=num(state.general.fuelBasePrice,2).toFixed(2);$('v391FuelEfficiency').value=num(state.general.fuelEfficiency,6.3).toFixed(2);$('v391ReturnJourney').value=state.general.returnJourney===false?'no':'yes';
    const editable=canManagePrice()&&state.generalEditing;['v391UsdActual','v391UsdBased','v391RmbActual','v391RmbBased','v391FuelActual','v391FuelBased','v391FuelEfficiency'].forEach(id=>{$(id).readOnly=!editable;$(id).disabled=!canManagePrice();});$('v391ReturnJourney').disabled=!editable;$('v391GeneralEditor').classList.toggle('v391-general-locked',!editable);$('v391SaveGeneral').disabled=!editable;$('v391UnlockGeneral').disabled=!canManagePrice();$('v391UnlockGeneral').textContent=editable?'Editing Enabled':'Hold 3s to Edit';
    renderEffectiveRates();renderDefaultMargins(editable);
  }
  function renderEffectiveRates(){
    const body=$('v391EffectiveRates');if(!body)return;const labels={CHC_G1:'CHC G1',CHC_G2:'CHC G2',CR:'CR',BFI:'BFI',ES:'ES',GWS:'GWS',KEYPLC:'KeyPLC',MANIFOLD:'Manifold',MOTOR:'Motor',COUPLING:'Coupling'};
    body.innerHTML=Object.keys(labels).map(f=>{const r=state.baseMultipliers?.[f]||{};return `<tr><td><b>${labels[f]}</b></td><td>${num(r.USD).toFixed(2)}</td><td><b>${effectiveRate(r.USD,'USD').toFixed(2)}</b></td><td>${num(r.RMB).toFixed(3)}</td><td><b>${effectiveRate(r.RMB,'RMB').toFixed(3)}</b></td></tr>`}).join('');
  }
  function renderDefaultMargins(editable=state.generalEditing){
    const body=$('v391DefaultMarginRows');if(!body)return;body.innerHTML=commercialBrands().map(b=>`<tr data-brand-id="${esc(b.id)}"><td><b>${esc(b.brand_name)}</b></td><td><input class="v391-default-margin" type="number" min="0" max="99.99" step="0.1" value="${(num(b.brand_premium)*100).toFixed(1)}" ${editable?'':'readonly'}></td></tr>`).join('');
  }
  async function saveGeneral(){
    if(!canManagePrice()||!state.generalEditing)return; const vals={usdA:num($('v391UsdActual').value,NaN),usdB:num($('v391UsdBased').value,NaN),rmbA:num($('v391RmbActual').value,NaN),rmbB:num($('v391RmbBased').value,NaN),fuelA:num($('v391FuelActual').value,NaN),fuelB:num($('v391FuelBased').value,NaN),fuelEfficiency:num($('v391FuelEfficiency').value,NaN),returnJourney:$('v391ReturnJourney').value!=='no'};
    if(![vals.usdA,vals.usdB,vals.rmbA,vals.rmbB,vals.fuelEfficiency].every(v=>v>0)||![vals.fuelA,vals.fuelB].every(v=>v>=0))return msg('v391GeneralMessage','Check Actual/Based values. Currency and Fuel Efficiency must be > 0; Fuel Price cannot be negative.','error');
    const c=client();if(!c)return msg('v391GeneralMessage','Supabase is not connected.','error'); const btn=$('v391SaveGeneral');btn.disabled=true;btn.textContent='Saving…';
    try{
      const {data,error}=await c.rpc('keysuite_save_general_pricing_v391',{p_usd_actual:vals.usdA,p_usd_based:vals.usdB,p_rmb_actual:vals.rmbA,p_rmb_based:vals.rmbB,p_fuel_price:vals.fuelA,p_fuel_base_price:vals.fuelB});if(error)throw error;
      const {data:fuelData,error:fuelError}=await c.rpc('keysuite_save_fuel_settings_v42906',{p_fuel_price:vals.fuelA,p_fuel_efficiency:vals.fuelEfficiency,p_return_journey:vals.returnJourney});if(fuelError)throw fuelError;
      const rows=[...document.querySelectorAll('#v391DefaultMarginRows tr')];for(const row of rows){const id=row.dataset.brandId,margin=num(row.querySelector('.v391-default-margin')?.value,0)/100;if(!(margin>=0&&margin<1))throw new Error('Brand Margin must be from 0% to below 100%.');const {error:e}=await c.from('ks_oem_brands').update({brand_premium:margin,updated_at:new Date().toISOString()}).eq('id',id).eq('company_id',companyId());if(e)throw e;const b=byBrandId(id);if(b)b.brand_premium=margin;}
      const saved=Array.isArray(data)?data[0]:data||{},fuelSaved=Array.isArray(fuelData)?fuelData[0]:fuelData||{};state.general={usdActual:num(saved.general_usd_actual,vals.usdA),usdBased:num(saved.general_usd_based,vals.usdB),rmbActual:num(saved.general_rmb_actual,vals.rmbA),rmbBased:num(saved.general_rmb_based,vals.rmbB),fuelPrice:num(fuelSaved.fuel_price,saved.fuel_price??vals.fuelA),fuelBasePrice:num(saved.fuel_base_price,vals.fuelB),fuelEfficiency:num(fuelSaved.fuel_efficiency,vals.fuelEfficiency),returnJourney:fuelSaved.return_journey??vals.returnJourney};state.generalEditing=false;applyEffectiveRates();applyAllRows({resetBase:true});renderGeneral();renderCustomerMargins();msg('v391GeneralMessage','General Pricelist saved globally. Editing is locked again.','info');
    }catch(error){console.error(error);msg('v391GeneralMessage',multibrandDbError(error),'error');}
    finally{btn.textContent='Save General Pricelist';btn.disabled=!state.generalEditing;}
  }

  function templateOptions(selected=''){const t=window.KeySuiteTemplates?.getTemplates?.()||[];return '<option value="">Use customer/default template</option>'+t.filter(x=>x.status!=='disabled').map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(selected)?'selected':''}>${esc(x.template_name||x.name||x.id)}</option>`).join('')}
  function renderBrands(){const body=$('v391BrandRows');if(!body)return;body.innerHTML='';state.brands.slice().sort((a,b)=>String(a.brand_name).localeCompare(String(b.brand_name))).forEach(b=>addBrandRow(b));renderMappings();renderBrandLogoPanel();}
  function addBrandRow(b={}){
    const body=$('v391BrandRows');if(!body)return;const tr=document.createElement('tr');tr.dataset.brandId=b.id||'';tr.innerHTML=`<td><input class="v391-brand-name" value="${esc(b.brand_name||'')}"></td><td><input class="v391-brand-code" value="${esc(b.brand_code||'')}"></td><td><select class="v391-brand-type"><option value="master" ${b.brand_type==='master'?'selected':''}>Master</option><option value="oem" ${b.brand_type!=='master'?'selected':''}>OEM / Selling</option></select></td><td><input class="v391-brand-origin" value="${esc(b.country_of_origin||'')}" placeholder="e.g. China"></td><td><select class="v391-brand-template">${templateOptions(b.quotation_template_id||'')}</select></td><td><input class="v391-brand-active" type="checkbox" ${b.active!==false?'checked':''}></td><td><div style="display:flex;gap:6px"><button class="btn v391-save-brand">Save</button><button class="btn secondary v391-delete-brand">Delete</button></div></td>`;body.appendChild(tr);
    if(b.brand_key==='dp'){
      const type=tr.querySelector('.v391-brand-type');
      type.options[type.selectedIndex].textContent='Independent';
      type.disabled=true;
      for(const label of ['.v391-brand-name','.v391-brand-code','.v391-delete-brand'])tr.querySelector(label).disabled=true;
    }
    tr.querySelector('.v391-save-brand').onclick=()=>saveBrandRow(tr);tr.querySelector('.v391-delete-brand').onclick=()=>deleteBrandRow(tr); if(!canManagePrice())tr.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
  }
  async function optimizeLogo(file){
    if(file.size>2*1024*1024)throw new Error('Logo file must be 2 MB or smaller.');const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error('Unable to read logo.'));r.readAsDataURL(file)});const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('Unable to open logo image.'));i.src=url});const canvas=document.createElement('canvas');canvas.width=900;canvas.height=200;const ctx=canvas.getContext('2d');if(file.type!=='image/png'){ctx.fillStyle='#fff';ctx.fillRect(0,0,900,200)}else{ctx.clearRect(0,0,900,200)}const scale=Math.min(900/img.width,200/img.height),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale)),x=Math.round((900-w)/2),y=Math.round((200-h)/2);ctx.drawImage(img,x,y,w,h);return canvas.toDataURL(file.type==='image/png'?'image/png':'image/jpeg',.9);
  }
  function isSystemBrand(brand){return String(brand?.brand_key||'').toLowerCase()==='b.g.reich';}
  function currentSystemBrandLogo(){
    try{const saved=String(window.KeySuiteSelectorBrand?.getDefaultLogo?.()||'');if(saved)return saved;}catch(_){}
    for(const id of ['selectorFrame','selectorBfiFrame','selectorEsFrame','productSelectorFrame','productCrSelectorFrame','productBfiSelectorFrame','productEsSelectorFrame']){
      try{const doc=$(id)?.contentDocument;if(!doc)continue;const imgs=[...doc.querySelectorAll('header img,.brand-wrap img,.brand img,img.brand-logo,img.tds-logo')];const img=imgs.find(x=>/reich|brand|logo/i.test(`${x.alt||''} ${x.getAttribute('src')||''}`))||imgs[0];if(img?.src)return img.src;}catch(_){}
    }
    return '';
  }
  function renderBrandLogoPanel(){
    const select=$('v392LogoBrandSelect'),preview=$('v392BrandLogoPreview'),status=$('v393BrandLogoStatus');if(!select||!preview)return;
    const current=select.value||commercialBrands()[0]?.id||activeBrands()[0]?.id||'';
    select.innerHTML=activeBrands().map(b=>`<option value="${esc(b.id)}" ${String(b.id)===String(current)?'selected':''}>${esc(b.brand_name)}</option>`).join('');
    if(current&&[...select.options].some(o=>o.value===String(current)))select.value=current;
    const brand=byBrandId(select.value),system=isSystemBrand(brand);preview.dataset.pending='';preview.dataset.remove='';
    if(system){
      const src=currentSystemBrandLogo();if(src)preview.src=src;else preview.removeAttribute('src');
      if(status)status.innerHTML='<b>Existing System Logo</b> — B.G.Reich reuses the exact logo already produced by the current CHC/ES PDF. Upload is disabled so the existing PDF output is not changed.';
    }else{
      if(brand?.logo_data)preview.src=brand.logo_data;else preview.removeAttribute('src');
      if(status)status.textContent=brand?.logo_data?'Uploaded brand logo. This logo is used only as the presentation layer; it never affects curve generation.':'No logo uploaded. PDF will fall back to the existing system logo without blocking curve generation.';
    }
    const disabled=!canManagePrice()||!brand||system;
    [$('v392UploadLogo'),$('v392RemoveLogo'),$('v392SaveLogo')].forEach(el=>{if(el)el.disabled=disabled});
    select.disabled=!canManagePrice()||!brand;
  }
  async function saveBrandLogoPanel(){
    const bid=$('v392LogoBrandSelect')?.value,brand=byBrandId(bid),c=client();if(!bid||!brand||!c||!canManagePrice())return;
    if(isSystemBrand(brand))return msg('v391BrandMessage','B.G.Reich uses the existing system CHC/ES PDF logo. No upload is required or allowed.','info');
    const preview=$('v392BrandLogoPreview');const remove=preview?.dataset.remove==='1';const logo=remove?'':(preview?.dataset.pending||brand.logo_data||'');const {error}=await c.from('ks_oem_brands').update({logo_data:logo,updated_at:new Date().toISOString()}).eq('id',bid).eq('company_id',companyId());if(error)return msg('v391BrandMessage',multibrandDbError(error),'error');msg('v391BrandMessage',`${brand.brand_name} logo saved.`,'info');await loadData();
  }
  async function saveBrandRow(tr){
    const c=client(),name=tr.querySelector('.v391-brand-name').value.trim();if(!c||!name)return;
    const existingId=tr.dataset.brandId||'',id=existingId||crypto.randomUUID(),existing=byBrandId(existingId||id);
    const payload={id,brand_name:name,brand_code:tr.querySelector('.v391-brand-code').value.trim(),brand_type:tr.querySelector('.v391-brand-type').value,country_of_origin:tr.querySelector('.v391-brand-origin')?.value.trim()||'',brand_premium:num(existing?.brand_premium,0),quotation_template_id:tr.querySelector('.v391-brand-template').value||'',logo_data:existing?.logo_data||'',active:tr.querySelector('.v391-brand-active').checked};
    const {data,error}=await c.rpc('keysuite_save_oem_brand_v40404',{p_brand:payload});
    if(error)return msg('v391BrandMessage',multibrandDbError(error),'error');
    tr.dataset.brandId=String(data?.id||id);msg('v391BrandMessage',`${name} saved.`,'info');await loadData({force:true});
  }
  async function deleteBrandRow(tr){const id=tr.dataset.brandId;if(!id){tr.remove();return}if(!confirm('Delete this brand and its OEM mappings?'))return;const {error}=await client().from('ks_oem_brands').delete().eq('id',id).eq('company_id',companyId());if(error)return msg('v391BrandMessage',multibrandDbError(error),'error');await loadData();}
  function mappingSortValue(m,key){const brand=byBrandId(m.brand_id),group=normalizeProductGroup(m.master_family);if(key==='brand')return String(brand?.brand_name||'');if(key==='family')return priceGroupAdminLabel(group);if(key==='series')return brandSeriesFor(brand,group);return ''}
  function setMappingSort(key){if(state.mappingSort.key===key)state.mappingSort.dir*=-1;else state.mappingSort={key,dir:1};renderMappings()}
  function renderMappingSortHeaders(){document.querySelectorAll('[data-map-sort]').forEach(b=>{const active=b.dataset.mapSort===state.mappingSort.key,label=b.dataset.mapSort==='brand'?'Brand':b.dataset.mapSort==='family'?'Price Group':'Brand Series';b.classList.toggle('active',active);b.textContent=label+(active?(state.mappingSort.dir>0?' ↑':' ↓'):'')})}
  function renderMappings(){const body=$('v391MappingRows'),filter=$('v391MappingFilter');if(!body||!filter)return;body.innerHTML='';const choices=new Map();state.mappings.forEach(m=>{const id=String(m.brand_id||''),name=byBrandId(id)?.brand_name||'Unassigned';choices.set(id||'unassigned',name)});filter.innerHTML='<option value="all">All Brands</option>'+[...choices].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>`<option value="${esc(id)}">${esc(name)}</option>`).join('');if(state.mappingBrandFilter!=='all'&&!choices.has(state.mappingBrandFilter))state.mappingBrandFilter='all';filter.value=state.mappingBrandFilter;const {key,dir}=state.mappingSort;state.mappings.filter(m=>state.mappingBrandFilter==='all'||String(m.brand_id||'unassigned')===state.mappingBrandFilter).sort((a,b)=>mappingSortValue(a,key).localeCompare(mappingSortValue(b,key),undefined,{numeric:true,sensitivity:'base'})*dir||String(a.master_series||'').localeCompare(String(b.master_series||''),undefined,{numeric:true})).forEach(m=>addMappingRow(m));renderMappingSortHeaders();}
  function brandOptions(selected=''){return commercialBrands().filter(b=>b.brand_key!=='dp').map(b=>`<option value="${esc(b.id)}" ${String(b.id)===String(selected)?'selected':''}>${esc(b.brand_name)}</option>`).join('')}
  function customerBrandOptions(selected=''){
    const list=customerAssignableBrands(),current=byBrandId(selected);
    let html=list.map(b=>`<option value="${esc(b.id)}" ${String(b.id)===String(selected)?'selected':''}>${esc(b.brand_name)}</option>`).join('');
    // Preserve an old assignment if its Brand has since been disabled. It is shown
    // for history only; new selections still come from active Brand Management rows.
    if(selected&&current&&!list.some(b=>String(b.id)===String(selected))){
      html+=`<option value="${esc(current.id)}" selected>${esc(current.brand_name)} (Inactive)</option>`;
    }
    return html;
  }
  function priceGroupOptions(selected=''){
    const stored=normalizeProductGroup(selected||'');
    const current=stored==='CHC'?'CHC_G2':stored;
    const options=priceGroupRegistry().filter(entry=>!window.KeySuiteDP?.isFamily(entry.value));
    if(current&&!options.some(x=>x.value===current))options.push({value:current,label:priceGroupAdminLabel(current)});
    const placeholder=current?'':'<option value="" selected disabled>Select Price Group</option>';
    return placeholder+options.map(x=>`<option value="${esc(x.value)}" ${current===x.value?'selected':''}>${esc(x.label)}</option>`).join('');
  }
  function bindMappingDeleteHold(btn,tr){let timer=null,tick=null,start=0,completed=false;const reset=()=>{clearTimeout(timer);clearInterval(tick);timer=tick=null;btn.classList.remove('holding');if(!completed)btn.textContent='Hold 5s to Delete'};btn.addEventListener('pointerdown',e=>{if(btn.disabled||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();completed=false;start=Date.now();btn.classList.add('holding');const update=()=>{const left=Math.max(0,5000-(Date.now()-start));btn.textContent=`Delete in ${(left/1000).toFixed(1)}s`};update();tick=setInterval(update,100);timer=setTimeout(()=>{completed=true;clearInterval(tick);tick=null;btn.classList.remove('holding');deleteMapping(tr)},5000)});['pointerup','pointerleave','pointercancel'].forEach(n=>btn.addEventListener(n,reset));btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});btn.addEventListener('contextmenu',e=>e.preventDefault())}
  function addMappingRow(m={}){
    const body=$('v391MappingRows');if(!body)return;
    const tr=document.createElement('tr');
    tr.dataset.mappingId=m.id||'';
    tr.dataset.originalBrandId=m.brand_id||'';
    const storedGroup=normalizeProductGroup(m.master_family||'');
    tr.dataset.originalFamily=storedGroup;
    const brand=byBrandId(m.brand_id),group=storedGroup==='CHC'?'CHC_G2':storedGroup,main=group?brandSeriesFor(brand,group):'';
    tr.innerHTML=`<td><select class="v391-map-brand">${brandOptions(m.brand_id)}</select></td>
      <td><select class="v391-map-family">${priceGroupOptions(group)}</select></td>
      <td><input class="v391-map-brand-series" value="${esc(main)}" placeholder="e.g. SVM"></td>
      <td><input class="v391-map-master" value="${esc(m.master_series||'')}" placeholder="e.g. CHC"></td>
      <td><input class="v391-map-selling" value="${esc(m.selling_series||'')}" placeholder="e.g. SVMT"></td>
      <td><input class="v391-map-active" type="checkbox" ${m.active!==false?'checked':''}></td>
      <td><div style="display:flex;gap:6px"><button class="btn v391-save-map">Save</button><button class="btn secondary v391-delete-map v40401-map-delete">Hold 5s to Delete</button></div></td>`;
    body.appendChild(tr);
    const syncMain=()=>{
      const b=byBrandId(tr.querySelector('.v391-map-brand').value),group=tr.querySelector('.v391-map-family').value;
      tr.querySelector('.v391-map-brand-series').value=group?brandSeriesFor(b,group):'';
    };
    tr.querySelector('.v391-map-brand').addEventListener('change',syncMain);
    tr.querySelector('.v391-map-family').addEventListener('change',syncMain);
    tr.querySelector('.v391-save-map').onclick=()=>saveMapping(tr);
    bindMappingDeleteHold(tr.querySelector('.v391-delete-map'),tr);
    if(!canManagePrice())tr.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
  }

  async function cleanupBrandSeriesIfUnused(brandId,family){if(!brandId||!family)return;const c=client();if(!c)return;const {data,error}=await c.from('ks_oem_brand_family_map').select('id').eq('company_id',companyId()).eq('brand_id',brandId).eq('master_family',family).eq('active',true).limit(1);if(error)return;if(!(data||[]).length)await c.from('ks_oem_brand_series').delete().eq('company_id',companyId()).eq('brand_id',brandId).eq('product_group',family)}
  async function saveMapping(tr){
    const c=client(),existingId=tr.dataset.mappingId||'',id=existingId||crypto.randomUUID(),oldBrand=tr.dataset.originalBrandId||'',oldFamily=tr.dataset.originalFamily||'';
    const productGroup=normalizeProductGroup(tr.querySelector('.v391-map-family').value);
    const payload={id,brand_id:tr.querySelector('.v391-map-brand').value,master_family:productGroup,product_group_code:productGroup,base_family:baseFamily(productGroup),generation_code:generationForGroup(productGroup)||null,price_group_code:priceGroupFor(productGroup),brand_series:tr.querySelector('.v391-map-brand-series').value.trim(),master_series:tr.querySelector('.v391-map-master').value.trim(),selling_series:tr.querySelector('.v391-map-selling').value.trim(),active:tr.querySelector('.v391-map-active').checked,old_brand_id:oldBrand||null,old_master_family:oldFamily||null};
    if(!c)return msg('v391BrandMessage','Supabase is not available.','error');
    if(!productGroup)return msg('v391BrandMessage','Price Group is required.','error');
    if(!payload.brand_series)return msg('v391BrandMessage','Brand Series is required.','error');
    if(!payload.master_series)return msg('v391BrandMessage','Base Sub Series is required.','error');
    if(!payload.selling_series)return msg('v391BrandMessage','Selling Sub Series is required.','error');
    const {data,error}=await c.rpc('keysuite_save_oem_series_mapping_v41503',{p_mapping:payload});
    if(error)return msg('v391BrandMessage',multibrandDbError(error),'error');
    tr.dataset.mappingId=String(data?.id||id);tr.dataset.originalBrandId=payload.brand_id;tr.dataset.originalFamily=productGroup;
    await loadData({force:true});msg('v391BrandMessage',`${priceGroupAdminLabel(productGroup)} Price Group mapping saved.`,'info');
  }
  async function deleteMapping(tr){if(!tr.dataset.mappingId){tr.remove();return}const c=client(),brandId=tr.querySelector('.v391-map-brand')?.value||tr.dataset.originalBrandId,family=tr.querySelector('.v391-map-family')?.value||tr.dataset.originalFamily;const {error}=await c.from('ks_oem_brand_family_map').delete().eq('id',tr.dataset.mappingId).eq('company_id',companyId());if(error)return msg('v391BrandMessage',multibrandDbError(error),'error');await cleanupBrandSeriesIfUnused(brandId,family);await loadData({force:true});msg('v391BrandMessage','OEM mapping deleted. Product > Brand availability refreshed.','info');}

  function addCustomerBrandSection(){
    const editor=$('companyPricingEditor');if(!editor)return; let section=$('v391CustomerBrandPricing');
    if(!section){
      section=document.createElement('div');section.id='v391CustomerBrandPricing';
      section.innerHTML='<hr style="border:0;border-top:1px solid #e2e8f0;margin:16px 0"><h3 style="margin:0">Brand Margin</h3><div class="muted">One margin for every active database Brand. Customer Brand availability is controlled by Brand / Series Price Preference below.</div><div id="v391CustomerMarginGrid" class="v391-margin-grid"></div>';
      const actions=editor.querySelector('.actions');editor.insertBefore(section,actions||null);
    }
    renderCustomerMargins();observeCustomerEditor();
  }
  function renderCustomerMargins(){
    const grid=$('v391CustomerMarginGrid');if(!grid)return;const cid=String($('companySettingsCompanySelect')?.value||'');const locked=$('companyPricingEditor')?.classList.contains('company-pricing-locked')!==false;
    const marginBrands=customerMarginBrands(),marginEditable=canManageCustomerBrand()&&!locked;
    grid.innerHTML=marginBrands.map(b=>{const key=marginKey(cid,b.id),has=state.customerMargins.has(key),value=(has?num(state.customerMargins.get(key)):0)*100;return `<div class="v391-margin-item"><label>${esc(b.brand_name)} Margin</label><div class="v391-margin-input-wrap"><input class="v391-customer-margin" data-brand-id="${esc(b.id)}" type="number" min="0" max="99.99" step="0.1" value="${value.toFixed(1)}" ${marginEditable?'':'readonly'}><span>%</span></div><div class="v391-margin-default">${has?'Saved for this Customer':'0% for this Customer'}</div></div>`}).join('');
  }
  function customerMarginSnapshot(){
    const cid=String($('companySettingsCompanySelect')?.value||'');
    return [...document.querySelectorAll('.v391-customer-margin')].map(input=>({cid,bid:String(input.dataset.brandId||''),margin:num(input.value,NaN)/100}));
  }
  function observeCustomerEditor(){
    const editor=$('companyPricingEditor');if(!editor||editor.dataset.v39443CustomerEvents)return;editor.dataset.v39443CustomerEvents='1';
    $('companySettingsCompanySelect')?.addEventListener('change',()=>{state.lastCompanyCustomer=String($('companySettingsCompanySelect')?.value||'');renderCustomerMargins();});
    $('saveCompanyPricing')?.addEventListener('click',()=>{
      const customer=window.KeySuiteApp?.getCustomerById?.($('companySettingsCompanySelect')?.value);
      if(!customer?.staffProfileId)saveCustomerMargins(customerMarginSnapshot());
    },true);
    if(window.MutationObserver){const ob=new MutationObserver(()=>renderCustomerMargins());ob.observe(editor,{attributes:true,attributeFilter:['class']});editor.__keysuiteCustomerBrandMarginObserver=ob;}
  }
  async function saveCustomerMargins(snapshot=null){
    const rows=Array.isArray(snapshot)?snapshot:customerMarginSnapshot(),cid=String(rows[0]?.cid||$('companySettingsCompanySelect')?.value||'');if(!cid||!canManageCustomerBrand()||!rows.length)return;const c=client();
    try{for(const row of rows){const margin=Number(row.margin);if(!(margin>=0&&margin<1))throw new Error('Brand Margin must be from 0% to below 100%.');const bid=row.bid,payload={company_id:companyId(),customer_id:cid,brand_id:bid,margin,updated_at:new Date().toISOString()};const {error}=await c.from('ks_customer_brand_margins').upsert(payload,{onConflict:'company_id,customer_id,brand_id'});if(error)throw error;state.customerMargins.set(marginKey(cid,bid),margin);}setTimeout(()=>{renderCustomerMargins();applyAllRows({resetBase:true});},60);}catch(e){console.error('V4.01 Brand Margin save:',e);msg('companySettingsMessage',e.message||String(e),'error');}
  }

  function displayModelAlias(text,ctx=brandContext()){
    let out=String(text??'');if(!ctx)return out;
    if(window.KeySuiteCommercialIdentity)return window.KeySuiteCommercialIdentity.alias(out,commercialModelContext(ctx,out));
    const family=String(ctx.family||'').toUpperCase(),target=String(ctx.sellingSeries||ctx.masterSeries||'').trim();
    if(family==='CHC'&&target)return out.replace(/\b(?:CHCS|CHCN|CHC)\b/g,target);
    const master=String(ctx.masterSeries||'').trim();if(master&&target&&master.toUpperCase()!==target.toUpperCase()){const re=master.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');out=out.replace(new RegExp(`\\b${re}\\b`,'g'),target);}return out;
  }
  function decorateProductDisplay(materialOverride=''){
    const ctx=brandContext(state.selectedBrandId,state.selectedFamily,materialOverride);if(!ctx)return;
    // Display alias only. All data-* values and messages sent to selector keep the original master CHC model.
    document.querySelectorAll('#productSeriesList [data-product-series]').forEach(btn=>{const master=btn.dataset.productSeries||btn.textContent||'',next=displayModelAlias(master,ctx);if(btn.textContent!==next)btn.textContent=next;});
    document.querySelectorAll('#productModelGrid .product-model-row').forEach(row=>{const master=row.querySelector('[data-product-view]')?.dataset.productView||row.querySelector('[data-product-g1-view]')?.dataset.productG1View||row.querySelector('[data-product-add]')?.dataset.productAdd||row.querySelector('[data-product-g1-add]')?.dataset.productG1Add||row.querySelector('h3')?.textContent||'';const h=row.querySelector('h3'),next=displayModelAlias(master,ctx);if(h&&h.textContent!==next)h.textContent=next;});
    const title=$('productSeriesTitle');if(title){const active=document.querySelector('#productSeriesList [data-product-series].active');const master=active?.dataset.productSeries||title.dataset.v393MasterText||title.textContent||'';title.dataset.v393MasterText=master;const next=displayModelAlias(master,ctx);if(title.textContent!==next)title.textContent=next;}
    const curveTitle=$('productCurveTitle');if(curveTitle){const dlg=$('productCurveDialog'),selectorTitle=dlg?.dataset?.ksSelectionBfiInline==='1'?'Selector · BFI':dlg?.dataset?.ksSelectionEsInline==='1'?'Selector · ES':'';if(selectorTitle){curveTitle.dataset.v393MasterText=selectorTitle;if(curveTitle.textContent!==selectorTitle)curveTitle.textContent=selectorTitle}else{if(!curveTitle.dataset.v393MasterText||/^(CHC|CHCS|CHCN|ES)\b/i.test(curveTitle.textContent||''))curveTitle.dataset.v393MasterText=curveTitle.textContent||'';const next=window.KeySuiteCommercialIdentity?.curveTitle(dlg)||displayModelAlias(curveTitle.dataset.v393MasterText,ctx);if(curveTitle.textContent!==next)curveTitle.textContent=next;}}
    {const fam=String(ctx.family||'').toUpperCase();if(['CHC','ES'].includes(fam)){const main=String(ctx.brandSeries||brandSeriesFor(currentBrand(),fam)||fam).trim(),root=fam==='CHC'?'#productChc':'#productEs',h1=document.querySelector(`${root} h1`);if(h1)h1.textContent=`Product · ${main}`;if(fam==='CHC'){const c4=productChcGeneration()==='G1',help=document.querySelector(`${root} .page-title-row .muted`),seriesHeading=document.querySelector(`${root} .product-layout > .card:first-child h2`);if(help)help.textContent=c4?`${main} hydraulic/product range. Curve, duty points, PDF, Quote and Assembly use the C4 hydraulic master data and IE2 motors.`:`${main} current product range. Curve uses the C6 Product curve path.`;if(seriesHeading)seriesHeading.textContent=`${main} Series`;}else{document.querySelectorAll(`${root} h2,${root} h3`).forEach(h=>{if(/\b(?:SVMT|SVM|ES)\s+Series\b/i.test(h.textContent||''))h.textContent=`${main} Series`;});}}}
  }

  function decorateProductDisplaySoon(materialOverride=''){
    // Bounded/event-driven only: Product's native renderer may finish one frame after navigation.
    decorateProductDisplay(materialOverride);
    requestAnimationFrame(()=>decorateProductDisplay(materialOverride));
    setTimeout(()=>decorateProductDisplay(materialOverride),120);
    setTimeout(()=>decorateProductDisplay(materialOverride),320);
    setTimeout(()=>decorateProductDisplay(materialOverride),700);
  }
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{if(event.detail?.page==='productChc')decorateProductDisplaySoon($('productMaterial')?.value||'')});
  function observeProductDisplay(){
    // No always-on Product DOM observer. Known Product actions get a short bounded re-apply only.
    if(state.productDisplayEventsBound)return;state.productDisplayEventsBound=true;
    document.addEventListener('click',event=>{const target=event.target?.closest?.('[data-product-series],[data-product-view],[data-product-g1-view],[data-product-add],[data-product-g1-add],.v391-family-btn');if(!target)return;setTimeout(decorateProductDisplaySoon,0);},true);
  }

  const BUILTIN_FAMILIES={
    'b.g.reich':[
      {label:'B',family:'B',productGroup:'B',page:'productB'},
      {label:'BCP',family:'BCP',productGroup:'BCP',page:'productBCP'},
      {label:'CHC C4',family:'CHC',productGroup:'CHC_G1',page:'productChc',generation:'G1'},
      {label:'CHC C6',family:'CHC',productGroup:'CHC_G2',page:'productChc',generation:'G2'},
      {label:'CR',family:'CR',productGroup:'CR',page:'productCr'},
      {label:'KV',family:'KV',productGroup:'KV',page:'productKv'},
      {label:'BDX',family:'BDX',productGroup:'BDX',page:'productBdx'},
      {label:'BGH',family:'BGH',productGroup:'BGH',page:'productBgh'},
      {label:'BGCH',family:'BGCH',productGroup:'BGCH',page:'productBgch'},
      {label:'BSW-G',family:'BSW-G',productGroup:'BSW-G',page:'productBswg'},
      {label:'BWO',family:'BWO',productGroup:'BWO',page:'productBwo'},
      {label:'Divertron',family:'DIVERTRON',productGroup:'DIVERTRON',page:'productDivertron'},
      {label:'SLJ',family:'SLJ',productGroup:'SLJ',page:'productSlj'},
      {label:'SLK',family:'SLK',productGroup:'SLK',page:'productSlk'},
      {label:'BKP-A',family:'BKP-A',productGroup:'BKP-A',page:'productBkpa'},
      {label:'BPF',family:'BPF',productGroup:'BPF',page:'productBpf'},
      {label:'BSS',family:'BSS',productGroup:'BSS',page:'productBss'},
      {label:'JET',family:'JET',productGroup:'JET',page:'productJet'},
      {label:'BWD',family:'BWD',productGroup:'BWD',page:'productBwd'},
      {label:'BMB',family:'BMB',productGroup:'BMB',page:'productBmb'},
      {label:'BPT',family:'BPT',productGroup:'BPT',page:'productBpt'},
      {label:'Pool',family:'POOL',productGroup:'POOL',page:'productPool'},
      {label:'PM',family:'PM',productGroup:'PM',page:'productPm'},
      {label:'CHCA',family:'CHCA',productGroup:'CHCA',page:'productChca'},
      {label:'Movitek',family:'MOVITEK',productGroup:'MOVITEK',page:'productMovitek'},
      {label:'Drainage',family:'DRAINAGE',productGroup:'DRAINAGE',page:'productDrainage'},
      {label:'BFI',family:'BFI',productGroup:'BFI',page:'productBfi'},
      {label:'BFI-A',family:'BFI-A',productGroup:'BFI-A',page:'productBfia'},
      {label:'BGF',family:'BGF',productGroup:'BGF',page:'productBgf'},
      {label:'BHI',family:'BHI',productGroup:'BHI',page:'productBhi'},
      {label:'BGJ',family:'BGJ',productGroup:'BGJ',page:'productBGJ'},
      {label:'BRH',family:'BRH',productGroup:'BRH',page:'productBrh'},
      {label:'BSI',family:'BSI',productGroup:'BSI',page:'productBsi'},
      {label:'BSV',family:'BSV',productGroup:'BSV',page:'productBsv'},
      {label:'BSW',family:'BSW',productGroup:'BSW',page:'productBsw'},
      {label:'ES',family:'ES',page:'productEs'},
      {label:'Engine',family:'ENGINE',page:'productEngine'},
      {label:'G',family:'G',productGroup:'G',page:'productG'},
      {label:'HSC',family:'HSC',productGroup:'HSC',page:'productHSC'},
      {label:'ISO',family:'ISO',page:'productIso'},
      {label:'SO',family:'SO',page:'productSo'},
      {label:'Motor',family:'MOTOR',page:'productMotor'}
    ],
    'dp':[
      {label:'DPV A',family:'DPV_A',productGroup:'DPV_A',page:'productDpva'},
      {label:'DPV B',family:'DPV_B',productGroup:'DPV_B',page:'productDpvb'},
      {label:'DPHM',family:'DPHM',productGroup:'DPHM',page:'productDphm'},
      {label:'DRV',family:'DRV',productGroup:'DRV',page:'productDrv'},
      {label:'HU2',family:'HU2',productGroup:'HU2',page:'productHu2'}
    ],
    'keylargo':[{label:'Baseplate',family:'BASEPLATE',page:'productBaseplate'},{label:'Coupling',family:'COUPLING',page:'productCoupling'},{label:'KeyPLC Panel',family:'KEYPLC',page:'productKeyplc'},{label:'Manifold',family:'MANIFOLD',page:'productManifold'}]
  };
  const productChcGeneration=()=>window.KeySuiteProduct?.getChcGeneration?.()||(()=>{try{return sessionStorage.getItem('keysuite-v41412-product-chc-generation')==='G1'?'G1':'G2'}catch(_){return 'G2'}})();
  function activateChcGeneration(generation){
    if(!generation)return;
    const code=String(generation).toUpperCase()==='G1'?'G1':'G2';
    try{sessionStorage.setItem('keysuite-v41412-product-chc-generation',code)}catch(_){}
    window.KeySuiteProduct?.setChcGeneration?.(code);
  }
  function familyPage(fam){return ({HSC:'productHSC',ENGINE:'productEngine',B:'productB',BCP:'productBCP',CHC:'productChc',CR:'productCr',KV:'productKv',BDX:'productBdx',BGH:'productBgh','BGCH':'productBgch','BSW-G':'productBswg','BWO':'productBwo','DIVERTRON':'productDivertron','SLJ':'productSlj','SLK':'productSlk','BKP-A':'productBkpa','BPF':'productBpf','BSS':'productBss','JET':'productJet','BWD':'productBwd',BMB:'productBmb',BPT:'productBpt',POOL:'productPool',PM:'productPm',CHCA:'productChca',MOVITEK:'productMovitek','DRAINAGE':'productDrainage',BFI:'productBfi','BFI-A':'productBfia',BGF:'productBgf',BGJ:'productBGJ',BRH:'productBrh',BSI:'productBsi',BHI:'productBhi',BSV:'productBsv',BSW:'productBsw',ISO:'productIso',SO:'productSo',ES:'productEs',MOTOR:'productMotor',GWS:'productGws',KEYPLC:'productKeyplc',MANIFOLD:'productManifold',COUPLING:'productCoupling',BASEPLATE:'productBaseplate'})[baseFamily(fam)]||''}
  function brandFamilies(brand){
    const key=String(brand.brand_key||'').toLowerCase(),built=isMasterBrand(brand)?BUILTIN_FAMILIES['b.g.reich']:BUILTIN_FAMILIES[key];
    if(built)return built.filter(f=>!['BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(f.family)||/^b\.g\.reich$/i.test(brand.brand_name?.trim())).map(f=>{
      const group=f.productGroup||f.family;
      // V4.15.14: visible Left Panel name follows the saved Brand Series.
      // Engineering family / Price Group remains the routing source of truth.
      const savedLabel=isMasterBrand(brand)?f.label:brandSeriesFor(brand,group);
      return {...f,label:String(savedLabel||f.label||productGroupLabel(group)).trim()};
    }).sort((a,b)=>key==='dp'?built.findIndex(f=>f.family===a.family)-built.findIndex(f=>f.family===b.family):a.label.localeCompare(b.label,'en',{numeric:true}));
    // Price Group is now the commercial identity; base family only controls
    // which Product engine/page is used.
    const groups=new Set();state.mappings.filter(m=>m.active!==false&&String(m.brand_id)===String(brand.id)).forEach(m=>groups.add(normalizeProductGroup(m.master_family)));
    const out=[];groups.forEach(group=>{
      const family=baseFamily(group),page=familyPage(family);if(!page)return;
      out.push({label:brandSeriesFor(brand,group)||productGroupLabel(group),family,productGroup:group,generation:generationForGroup(group),page});
    });
    return out.sort((a,b)=>{
      const order=g=>({CHC_G1:0,CHC_G2:1,CHC:2,CR:3,KV:4,BFI:5,BGF:6,BSW:7,ES:8,MOTOR:9}[normalizeProductGroup(g)]??10);
      return order(a.productGroup)-order(b.productGroup)||String(a.label).localeCompare(String(b.label),undefined,{numeric:true});
    });
  }
  function visibleFamilyLabel(item,peers=[]){
    const label=String(item?.label||productGroupLabel(item?.productGroup||item?.family)||'').trim();
    if(isMasterBrand(item?.brand))return label;
    if(baseFamily(item?.productGroup||item?.family)!=='CHC')return label;
    const chcCount=(Array.isArray(peers)?peers:[]).filter(x=>baseFamily(x?.productGroup||x?.family)==='CHC').length;
    return chcCount===1?label.replace(/\s+C(?:4|6)$/i,'').trim():label;
  }
  function renderProductTree(){
    const submenu=document.querySelector('.nav-group[data-nav-group="productMenu"] .nav-submenu');if(!submenu)return;
    if(!canUseProduct()){submenu.innerHTML='';return}
    if(brandSeriesLocked()){
      const allowed=[];navigationCommercialBrands().forEach(b=>brandFamilies(b).forEach(f=>{if(authority()?.isBrandSeriesAllowed?.(b.id,f.productGroup||f.family)&&customerAllowsProduct(b.id,f.productGroup||f.family,f.family))allowed.push({brand:b,...f})}));
      const keylargo=keylargoContextBrand();
      const keyAllowed=navigationAllowsKeylargo()
        ?BUILTIN_FAMILIES.keylargo.filter(f=>authority()?.isBrandSeriesAllowed?.(KEYLARGO_SCOPE_ID,f.productGroup||f.family)&&customerAllowsProduct(KEYLARGO_SCOPE_ID,f.productGroup||f.family,f.family))
        :[];
      const gwsAllowed=navigationAllowsGws()&&authority()?.isBrandSeriesAllowed?.(GWS_SCOPE_ID,'TANK')&&customerAllowsProduct(GWS_SCOPE_ID,'GWS','TANK');
      submenu.innerHTML='<div class="v391-brand-tree"><details class="v391-keylargo-root"><summary>Keylargo</summary><div id="v41702KeylargoAssignedProducts"></div></details><details class="v391-gws-root"><summary>GWS</summary><div id="v41708GwsAssignedProducts"></div></details><div id="v40407AssignedProductTree"></div></div>';
      const keyRoot=submenu.querySelector('.v391-keylargo-root'),gwsRoot=submenu.querySelector('.v391-gws-root'),keyHost=$('v41702KeylargoAssignedProducts'),gwsHost=$('v41708GwsAssignedProducts'),host=$('v40407AssignedProductTree');if(!keyHost||!gwsHost||!host)return;

      // V4.17.02: restricted users only see the Keylargo Product families
      // explicitly assigned under Key → Role → Brand Assigned → Keylargo.
      if(keyAllowed.length){
        catalogueSeriesOrder(keyAllowed.slice().sort((a,b)=>String(a.label||'').localeCompare(String(b.label||''),undefined,{numeric:true,sensitivity:'base'}))).forEach(f=>{
          const btn=document.createElement('button');btn.type='button';btn.className='v391-family-btn';btn.textContent=f.label;btn.dataset.brandId=KEYLARGO_SCOPE_ID;btn.dataset.family=f.family;btn.dataset.page=f.page;
          if(String(state.selectedFamily)===String(f.family))btn.classList.add('active');
          btn.onclick=()=>{state.selectedBrandId=KEYLARGO_SCOPE_ID;state.selectedFamily=f.family;state.selectedProductGroup=f.productGroup||f.family;document.querySelectorAll('.v391-family-btn').forEach(x=>x.classList.remove('active'));btn.classList.add('active');window.KeySuiteApp?.showPage?.(f.page);};
          keyHost.appendChild(btn);
        });
      }else keyRoot?.remove();

      if(gwsAllowed){
        const btn=document.createElement('button');btn.type='button';btn.className='v391-family-btn';btn.textContent='Tank';btn.dataset.brandId=GWS_SCOPE_ID;btn.dataset.family='TANK';btn.dataset.page='productGws';
        btn.onclick=()=>{state.selectedBrandId=GWS_SCOPE_ID;state.selectedFamily='GWS';state.selectedProductGroup='GWS';document.querySelectorAll('.v391-family-btn').forEach(x=>x.classList.remove('active'));btn.classList.add('active');window.KeySuiteApp?.showPage?.('productGws');};
        gwsHost.appendChild(btn);
      }else gwsRoot?.remove();

      if(!allowed.length){
        if(!keyAllowed.length&&!gwsAllowed)host.innerHTML='<div class="muted" style="padding:8px 10px">No Product Brand / Series is assigned to this user and selected Customer.</div>';
        return;
      }
      const masterHost=document.createElement('details');
      masterHost.className='v391-direct-brand-root v391-bgreich-root';
      masterHost.innerHTML='<summary>B.G.Reich</summary><div class="v391-bgreich-list"></div>';
      if(allowed.some(item=>isMasterBrand(item.brand)))host.appendChild(masterHost);
      const dpHost=document.createElement('details');
      dpHost.className='v391-direct-brand-root v391-dp-root';
      dpHost.innerHTML='<summary>DP</summary><div></div>';
      if(allowed.some(item=>item.brand.brand_key==='dp'))host.appendChild(dpHost);
      catalogueSeriesOrder(allowed).forEach(item=>{const btn=document.createElement('button');btn.type='button';btn.className='v391-family-btn';const peers=allowed.filter(x=>String(x.brand?.id)===String(item.brand?.id));btn.textContent=visibleFamilyLabel(item,peers);btn.dataset.brandId=item.brand.id;btn.dataset.family=item.family;btn.dataset.page=item.page;if(item.generation)btn.dataset.generation=item.generation;const genOk=!item.generation||productChcGeneration()===item.generation;if(String(state.selectedBrandId)===String(item.brand.id)&&String(state.selectedFamily)===item.family&&genOk)btn.classList.add('active');btn.onclick=()=>{if(!setSelectedBrand(item.brand.id,item.family,item.page,item.productGroup||item.family))return;if(item.generation)activateChcGeneration(item.generation);document.querySelectorAll('.v391-family-btn').forEach(x=>x.classList.remove('active'));btn.classList.add('active');window.KeySuiteApp?.showPage?.(item.page);postBrandContext(item.page);decorateProductDisplaySoon()};(isMasterBrand(item.brand)?masterHost.lastElementChild:item.brand.brand_key==='dp'?dpHost.lastElementChild:host).appendChild(btn)});
      sortMasterSidebar(masterHost.lastElementChild);
      return;
    }
    // V4.04.21 Product hierarchy: Keylargo, B.G.Reich and TESK are first-class top-level groups.
    // Only other OEM/assigned selling brands remain under the generic Brand group.
    submenu.innerHTML='<div id="v391ProductBrandTree" class="v391-brand-tree"><details class="v391-keylargo-root"><summary>Keylargo</summary><div class="v391-keylargo-list"></div></details><details class="v391-direct-brand-root v391-bgreich-root"><summary>B.G.Reich</summary><div class="v391-bgreich-list"></div></details><details class="v391-direct-brand-root v391-tesk-root"><summary>TESK</summary><div class="v391-tesk-list"></div></details><details class="v391-direct-brand-root v391-gws-root"><summary>GWS</summary><div class="v391-gws-list"></div></details><details class="v391-brand-root"><summary>Brand</summary><div class="v391-brand-list"></div></details></div>';
    const tree=$('v391ProductBrandTree'),brandHost=tree?.querySelector('.v391-brand-list'),keyHost=tree?.querySelector('.v391-keylargo-list'),bgHost=tree?.querySelector('.v391-bgreich-list'),teskHost=tree?.querySelector('.v391-tesk-list'),gwsHost=tree?.querySelector('.v391-gws-list');if(!brandHost||!keyHost||!bgHost||!teskHost||!gwsHost)return;
    const navBrands=navigationCommercialBrands();
    const bg=navBrands.find(b=>String(b.brand_key||'').toLowerCase()==='b.g.reich'||String(b.brand_name||'').toLowerCase()==='b.g.reich')||null;
    const tesk=navBrands.find(b=>String(b.brand_key||'').toLowerCase()==='tesk'||String(b.brand_name||'').toLowerCase()==='tesk')||null;
    const addFamilyButtons=(host,b,families)=>{if(!host||!b)return;const eligible=families.filter(f=>authority()?.isBrandSeriesAllowed?.(b.id,f.productGroup||f.family)&&customerAllowsProduct(b.id,f.productGroup||f.family,f.family));catalogueSeriesOrder(eligible).forEach(f=>{const btn=document.createElement('button');btn.type='button';btn.className='v391-family-btn';btn.textContent=visibleFamilyLabel({...f,brand:b},eligible);btn.dataset.brandId=b.id;btn.dataset.family=f.family;btn.dataset.page=f.page;if(f.generation)btn.dataset.generation=f.generation;const genOk=!f.generation||productChcGeneration()===f.generation;if(String(state.selectedBrandId)===String(b.id)&&String(state.selectedFamily)===f.family&&genOk)btn.classList.add('active');btn.onclick=()=>{setSelectedBrand(b.id,f.family,f.page,f.productGroup||f.family);if(f.generation)activateChcGeneration(f.generation);document.querySelectorAll('.v391-family-btn').forEach(x=>x.classList.remove('active'));btn.classList.add('active');window.KeySuiteApp?.showPage?.(f.page);postBrandContext(f.page);decorateProductDisplaySoon();};host.appendChild(btn)});};
    if(bg){addFamilyButtons(bgHost,bg,brandFamilies(bg));sortMasterSidebar(bgHost);}else tree.querySelector('.v391-bgreich-root')?.remove();
    if(tesk&&brandFamilies(tesk).length)addFamilyButtons(teskHost,tesk,brandFamilies(tesk));else tree.querySelector('.v391-tesk-root')?.remove();
    // V4.13: GWS is a first-class expandable left-panel group below TESK.
    // Tank remains the existing Keylargo house GWS product internally; this changes navigation only.
    const keylargo=brandByKey('keylargo');
    if(!navigationAllowsKeylargo())tree.querySelector('.v391-keylargo-root')?.remove();
    if(!navigationAllowsGws())tree.querySelector('.v391-gws-root')?.remove();
    if(navigationAllowsGws()){
      const gwsTank=document.createElement('button');gwsTank.type='button';gwsTank.className='v391-family-btn';gwsTank.textContent='Tank';gwsTank.dataset.brandId=GWS_SCOPE_ID;gwsTank.dataset.family='TANK';gwsTank.dataset.page='productGws';
      if(String(state.selectedFamily)==='GWS')gwsTank.classList.add('active');
      gwsTank.onclick=()=>{state.selectedBrandId=GWS_SCOPE_ID;state.selectedFamily='GWS';state.selectedProductGroup='GWS';document.querySelectorAll('.v391-family-btn,.v391-direct-product-btn').forEach(x=>x.classList.remove('active'));gwsTank.classList.add('active');window.KeySuiteApp?.showPage?.('productGws');};
      gwsHost.appendChild(gwsTank);
    }
    const dp=navBrands.find(b=>b.brand_key==='dp');
    if(dp){
      const dpRoot=document.createElement('details');
      dpRoot.className='v391-direct-brand-root v391-dp-root';
      dpRoot.innerHTML='<summary>DP</summary><div></div>';
      tree.querySelector('.v391-brand-root').before(dpRoot);
      addFamilyButtons(dpRoot.lastElementChild,dp,brandFamilies(dp));
    }
    const otherBrands=navBrands.filter(b=>{const k=String(b.brand_key||'').toLowerCase(),n=String(b.brand_name||'').toLowerCase();return k!=='b.g.reich'&&n!=='b.g.reich'&&k!=='tesk'&&n!=='tesk'&&k!=='dp'});
    if(!navBrands.length){
      brandHost.innerHTML=`<div class="v39444-brand-recovery"><div><b>${state.loading?'Loading Brand data…':'Brand data unavailable'}</b></div><div class="muted">${esc(state.coreError||'Brand data has not loaded yet.')}</div><button class="btn secondary" type="button" id="v39444RetryBrands">Retry</button></div>`;
      $('v39444RetryBrands')?.addEventListener('click',()=>loadData({force:true}));
    }else{
      otherBrands.forEach(b=>{const families=brandFamilies(b);if(!families.length)return;const d=document.createElement('details');d.innerHTML=`<summary>${esc(b.brand_name)}</summary><div></div>`;const inner=d.lastElementChild;addFamilyButtons(inner,b,families);brandHost.appendChild(d);});
      if(!brandHost.children.length)tree.querySelector('.v391-brand-root')?.remove();
    }
    if(navigationAllowsKeylargo())catalogueSeriesOrder(BUILTIN_FAMILIES.keylargo.slice().filter(f=>authority()?.isBrandSeriesAllowed?.(KEYLARGO_SCOPE_ID,f.productGroup||f.family)&&customerAllowsProduct(KEYLARGO_SCOPE_ID,f.productGroup||f.family,f.family)) .sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true,sensitivity:'base'}))).forEach(f=>{const btn=document.createElement('button');btn.type='button';btn.className='v391-family-btn';btn.textContent=f.label;btn.dataset.brandId=KEYLARGO_SCOPE_ID;btn.dataset.family=f.family;btn.dataset.page=f.page;if(String(state.selectedBrandId)===KEYLARGO_SCOPE_ID&&String(state.selectedFamily)===f.family)btn.classList.add('active');btn.onclick=()=>{state.selectedBrandId=KEYLARGO_SCOPE_ID;state.selectedFamily=f.family;state.selectedProductGroup=f.productGroup||f.family;document.querySelectorAll('.v391-family-btn').forEach(x=>x.classList.remove('active'));btn.classList.add('active');window.KeySuiteApp?.showPage?.(f.page);};keyHost.appendChild(btn);});
  }
  window.KeySuiteCatalogueOrder?.subscribe(()=>{renderProductTree();renderSelectorTree();});


  function bindMaterialContext(){
    if(state.materialContextBound)return;state.materialContextBound=true;
    const applyMaterial=event=>{const el=event.target;if(!el||!['ksDashMaterial','productMaterial','pumpMaterial'].includes(el.id))return;const value=String(el.value||'').trim();if(value)sessionStorage.setItem('keysuite-v3944-chc-material',value);const page=el.id==='productMaterial'?'productChc':el.id==='pumpMaterial'?'selector':null;postBrandContext(page,value);decorateProductDisplaySoon(value);renderProductTree();try{window.dispatchEvent(new CustomEvent('KEYSUITE_CHC_MATERIAL_CONTEXT_CHANGED',{detail:{material:value,page:page||'',masterSeries:chcMasterSeriesFromMaterial(value),brandId:state.selectedBrandId}}));}catch(_){} };
    document.addEventListener('change',applyMaterial,true);
    document.addEventListener('input',event=>{if(event.target?.tagName==='SELECT')applyMaterial(event)},true);
  }

  function selectorFrameForPage(page){return $(page==='selectorHsc'?'selectorHscFrame':page==='selectorIso'?'selectorIsoFrame':page==='selectorEs'?'selectorEsFrame':page==='selectorBgf'?'selectorBgfFrame':page==='selectorBfi'?'selectorBfiFrame':page==='selectorKv'?'selectorKvFrame':page==='selectorCr'?'selectorCrFrame':'selectorFrame')}
  function clearSelectorPresentationContext(page='selector'){
    const frame=selectorFrameForPage(page);
    try{if(frame?.contentWindow){delete frame.contentWindow.__KEYSUITE_MODEL_PRESENTATION_CONTEXT;delete frame.contentWindow.__KEYSUITE_HIDE_INNER_ACTIONS;}}catch(_){}
    try{window.KeySuiteSelectorBrand?.clearPinnedContext?.(frame)}catch(_){}
  }
  function consumePreservedSelectorBrand(page,family){
    const guard=window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__;
    if(!guard)return false;
    const samePage=String(guard.page||'')===String(page),sameFamily=String(guard.family||'').toUpperCase()===String(family||'').toUpperCase();
    if(!samePage||!sameFamily)return false;
    try{delete window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__}catch(_){window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__=null}
    const brand=byBrandId(guard.brandId)||currentBrand();
    if(brand)setSelectedBrand(brand.id,family,page);else postBrandContext(page);
    return true;
  }
  function selectorFallbackButtons(submenu){
    if(!submenu)return {};
    let chc=submenu.querySelector('button[data-v41222-selector-fallback="CHC"]')||submenu.querySelector(':scope > button[data-page="selector"]');
    let cr=submenu.querySelector('button[data-v41222-selector-fallback="CR"]')||submenu.querySelector(':scope > button[data-page="selectorCr"]');
    let kv=submenu.querySelector('button[data-v41222-selector-fallback="KV"]')||submenu.querySelector(':scope > button[data-page="selectorKv"]');
    let bfi=submenu.querySelector('button[data-v41222-selector-fallback="BFI"]')||submenu.querySelector(':scope > button[data-page="selectorBfi"]');
    let bgf=submenu.querySelector('button[data-v41222-selector-fallback="BGF"]')||submenu.querySelector(':scope > button[data-page="selectorBgf"]');
    let bsw=submenu.querySelector('button[data-v41222-selector-fallback="BSW"]')||submenu.querySelector(':scope > button[data-page="selectorBsw"]');
    let es=submenu.querySelector('button[data-v41222-selector-fallback="ES"]')||submenu.querySelector(':scope > button[data-page="selectorEs"]');
    let iso=submenu.querySelector('button[data-v41222-selector-fallback="ISO"]')||submenu.querySelector(':scope > button[data-page="selectorIso"]');
    const create=(page,family,label)=>{
      const b=document.createElement('button');b.type='button';b.dataset.page=page;b.dataset.v41222SelectorFallback=family;b.textContent=label;if(family==='CHC')b.dataset.generation='G2';
      b.addEventListener('click',()=>{
        if(family==='CHC')window.KeySuiteCHCSelection?.setGeneration?.('G2');
        if(!window.KeySuiteApp?.showPage)return;
        clearSelectorPresentationContext(page);
        if(state.coreReady){
          if(scopeEnforced()){
            const target=resolveAuthorityTarget('',family),brand=target?byBrandId(target.brandId):null;
            if(brand)setSelectedBrand(brand.id,target.family,page);
          }else{
            const brand=masterBrand();if(brand)setSelectedBrand(brand.id,family,page);
          }
        }
        window.KeySuiteApp.showPage(page);
        setTimeout(()=>{postBrandContext(page);decorateProductDisplaySoon()},100);
      });
      submenu.insertBefore(b,submenu.firstChild);return b;
    };
    if(!chc)chc=create('selector','CHC','CHC C6');
    if(!cr)cr=create('selectorCr','CR','CR');
    if(!kv)kv=create('selectorKv','KV','KV');
    if(!bfi)bfi=create('selectorBfi','BFI','BFI');
    if(!bgf)bgf=create('selectorBgf','BGF','BGF');
    if(!bsw)bsw=create('selectorBsw','BSW','BSW');
    if(!es)es=create('selectorEs','ES','ES');
    if(!iso)iso=create('selectorIso','ISO','ISO');
    const master=masterBrand();
    if(chc){chc.dataset.v41222SelectorFallback='CHC';chc.dataset.generation='G2';chc.textContent=master?(brandSeriesFor(master,'CHC_G2')||'CHC C6'):'CHC C6';}
    if(cr){cr.dataset.v41222SelectorFallback='CR';cr.textContent=master?(brandSeriesFor(master,'CR')||'CR'):'CR';}
    if(kv){kv.dataset.v41222SelectorFallback='KV';kv.textContent=master?(brandSeriesFor(master,'KV')||'KV'):'KV';}
    if(bfi){bfi.dataset.v41222SelectorFallback='BFI';bfi.textContent=master?(brandSeriesFor(master,'BFI')||'BFI'):'BFI';}
    if(bgf){bgf.dataset.v41222SelectorFallback='BGF';bgf.textContent=master?(brandSeriesFor(master,'BGF')||'BGF'):'BGF';}
    if(bsw){bsw.dataset.v41222SelectorFallback='BSW';bsw.textContent=master?(brandSeriesFor(master,'BSW')||'BSW'):'BSW';}
    if(es){es.dataset.v41222SelectorFallback='ES';es.textContent=master?(brandSeriesFor(master,'ES')||'ES'):'ES';}
    if(iso){iso.dataset.v41222SelectorFallback='ISO';iso.textContent=master?(brandSeriesFor(master,'ISO')||'ISO'):'ISO';}
    return {chc,cr,kv,bfi,bgf,bsw,es,iso};
  }
  function openSelectorRoute(page){
    if(window.KeySuiteApp?.showPage){window.KeySuiteApp.showPage(page);return true}
    const fallback=document.querySelector(`.nav-group[data-nav-group="selectorMenu"] .nav-submenu button[data-v41222-selector-fallback][data-page="${page}"]`);
    if(fallback){fallback.click();return true}
    return false;
  }
  function renderSelectorTree(){
    const submenu=document.querySelector('.nav-group[data-nav-group="selectorMenu"] .nav-submenu');if(!submenu)return;
    const fallback=selectorFallbackButtons(submenu);
    let tree=$('v41222SelectorBrandTree');
    if(!tree){
      tree=document.createElement('div');tree.id='v41222SelectorBrandTree';tree.className='v391-brand-tree v41223-selector-brand-tree';submenu.appendChild(tree);
    }else{
      tree.classList.add('v41223-selector-brand-tree');
    }
    const showFallback=(visible)=>{
      [fallback.chc,fallback.cr,fallback.kv,fallback.bfi,fallback.bgf,fallback.bsw,fallback.es,fallback.iso].forEach(btn=>{if(btn){btn.hidden=!visible;btn.style.display=visible?'block':'none'}});
    };
    const canUse=authority()?.can?.('use_selector')||permission('use_selector')!=='none';
    if(!canUse){tree.innerHTML='';showFallback(false);return}

    const route=(family)=>{const f=String(family||'').toUpperCase();return f==='HSC'?'selectorHsc':f==='ISO'?'selectorIso':f==='ES'?'selectorEs':f==='BSW'?'selectorBsw':f==='BGF'?'selectorBgf':f==='BFI'?'selectorBfi':f==='KV'?'selectorKv':f==='CR'?'selectorCr':'selector'};
    const pumpFamilies=(brand)=>brandFamilies(brand)
      .filter(f=>{
        const family=String(f.family||'').toUpperCase();
        if(!['CHC','CR','KV','BFI','BGF','BSW','ES','HSC','ISO'].includes(family))return false;
        if(!customerAllowsProduct(brand.id,f.productGroup||f.family,f.family))return false;
        return true;
      })
      .map(f=>({...f,page:route(f.family)}));

    const addButtons=(host,brand,families)=>{
      if(!host||!brand)return 0;let count=0;
      catalogueSeriesOrder(families).forEach(f=>{
        const page=route(f.family),btn=document.createElement('button');
        btn.type='button';btn.className='v391-family-btn';
        // V4.21.02: Selection visible name follows the saved Brand Series.
        // CHC G1 and G2 are independent hydraulic generations using the same Selection format.
        btn.textContent=visibleFamilyLabel({...f,label:brandSeriesFor(brand,f.productGroup||f.family)||productGroupLabel(f.productGroup||f.family)||String(f.family||'').toUpperCase()},families);
        btn.dataset.brandId=brand.id;btn.dataset.family=f.family;btn.dataset.page=page;
        const selectorGeneration=String(f.generation||generationForGroup(f.productGroup||f.family)||'').toUpperCase();
        if(f.family==='CHC'&&selectorGeneration)btn.dataset.generation=selectorGeneration;
        const selectedGroup=normalizeProductGroup(state.selectedProductGroup||state.selectedFamily),buttonGroup=normalizeProductGroup(f.productGroup||f.family);
        if(String(state.selectedBrandId)===String(brand.id)&&String(state.selectedFamily)===String(f.family)&&selectedGroup===buttonGroup)btn.classList.add('active');
        btn.onclick=()=>{
          if(f.family==='CHC'&&selectorGeneration)window.KeySuiteCHCSelection?.setGeneration?.(selectorGeneration);
          const selected=setSelectedBrand(brand.id,f.family,page,f.productGroup||f.family);
          if(!selected&&!brandSeriesLocked()){
            const master=masterBrand();if(master)setSelectedBrand(master.id,f.family,page);
          }
          clearSelectorPresentationContext(page);
          document.querySelectorAll('#v41222SelectorBrandTree .v391-family-btn').forEach(x=>x.classList.remove('active'));
          btn.classList.add('active');
          openSelectorRoute(page);
          setTimeout(()=>{postBrandContext(page);decorateProductDisplaySoon()},100);
        };
        host.appendChild(btn);count++;
      });
      return count;
    };

    const brands=navigationCommercialBrands();
    // Preserve the user's open Brand / OEM nodes across legitimate async refreshes.
    // Without this, a delayed Brand data refresh can collapse the chooser while the
    // user is selecting B.G.Reich / TESK / VEC.
    const wasBrandRootOpen=!!tree.querySelector('.v41223-selector-brand-root[open]');
    const openBrandIds=new Set([...tree.querySelectorAll('.v41223-selector-brand[open][data-brand-id]')].map(n=>String(n.dataset.brandId||'')));
    tree.innerHTML='';

    // V4.12.23 recovery rule: Brand data enhances the selector, but never blocks it.
    // CHC / ES remain as hidden working fallbacks whenever the Brand tree is healthy.
    if(!brands.length){
      const customerSelected=!!navigationCustomerId(),restricted=scopeEnforced()||customerSelected;
      showFallback(!restricted);
      tree.innerHTML=restricted
        ?`<div class="v39444-brand-recovery"><div><b>No Selection Brand / Series available</b></div><div class="muted">${customerSelected?'The selected Customer has no matching Brand / Series Price Preference for this user.':'No Brand / Series is assigned to this user.'}</div></div>`
        :`<div class="v39444-brand-recovery"><div><b>${state.loading?'Loading Brand data…':'Brand data unavailable'}</b></div><div class="muted">${esc(state.coreError||'CHC / ES remain available while Brand data is loading.')}</div><button class="btn secondary" type="button" id="v41223RetrySelectorBrands">Retry Brand</button></div>`;
      $('v41223RetrySelectorBrands')?.addEventListener('click',async()=>{await loadData({force:true});renderSelectorTree()});
      return;
    }

    // V4.12.23 hierarchy: Selection -> Brand -> Brand name -> Series.
    let usable=0;
    const directSpecs=[{key:'b.g.reich',label:'B.G.Reich'},{key:'tesk',label:'Tesk'}];
    const directIds=new Set();
    directSpecs.forEach(spec=>{
      const brand=brands.find(b=>String(b.brand_key||'').toLowerCase()===spec.key||String(b.brand_name||'').toLowerCase()===spec.key);if(!brand)return;
      let families=pumpFamilies(brand);
      if(scopeEnforced())families=families.filter(f=>authority()?.isBrandSeriesAllowed?.(brand.id,f.productGroup||f.family));
      if(!families.length)return;
      const d=document.createElement('details');
      d.className='v391-direct-brand-root v41223-selector-brand v41223-selector-direct';
      d.dataset.brandId=brand.id;
      d.innerHTML=`<summary>${esc(spec.label)}</summary><div></div>`;
      if(openBrandIds.has(String(brand.id)))d.open=true;
      usable+=addButtons(d.lastElementChild,brand,families);
      directIds.add(String(brand.id));tree.appendChild(d);
    });
    const brandRoot=document.createElement('details');
    brandRoot.className='v391-brand-root v41223-selector-brand-root';
    brandRoot.innerHTML='<summary>Brand</summary><div class="v391-brand-list" id="v41223SelectorBrandList"></div>';
    if(wasBrandRootOpen)brandRoot.open=true;
    tree.appendChild(brandRoot);
    const brandHost=$('v41223SelectorBrandList');
    if(!brandHost){showFallback(true);return}
    brands.filter(brand=>!directIds.has(String(brand.id))).forEach(brand=>{
      let families=pumpFamilies(brand);
      if(scopeEnforced())families=families.filter(f=>authority()?.isBrandSeriesAllowed?.(brand.id,f.productGroup||f.family));
      if(!families.length)return;
      const d=document.createElement('details');d.className='v391-direct-brand-root v41223-selector-brand';d.dataset.brandId=brand.id;d.innerHTML=`<summary>${esc(brand.brand_name)}</summary><div></div>`;
      if(openBrandIds.has(String(brand.id)))d.open=true;usable+=addButtons(d.lastElementChild,brand,families);brandHost.appendChild(d);
    });
    if(!brandHost.children.length)brandRoot.remove();

    if(!usable){
      const restricted=scopeEnforced()||customerHasBrandRestriction();
      showFallback(!restricted);
      brandHost.innerHTML=restricted
        ?'<div class="muted" style="padding:8px 10px">No Pump Selection Brand / Series is available for this user and selected Customer.</div>'
        :'<div class="muted" style="padding:8px 10px">No Pump Selection Brand / Series is available. CHC / ES fallback remains active.</div>';
      return;
    }

    // Healthy Brand -> Series tree is the visible chooser. Keep fallback buttons in DOM only.
    showFallback(false);
  }

  function bindSelectionDefaults(){
    const master=()=>masterBrand(),submenu=document.querySelector('.nav-group[data-nav-group="selectorMenu"] .nav-submenu');
    const fallback=selectorFallbackButtons(submenu);
    [['selector','CHC',fallback.chc],['selectorCr','CR',fallback.cr],['selectorKv','KV',fallback.kv],['selectorBfi','BFI',fallback.bfi],['selectorBgf','BGF',fallback.bgf],['selectorBsw','BSW',fallback.bsw],['selectorEs','ES',fallback.es],['selectorIso','ISO',fallback.iso]].forEach(([page,family,btn])=>{if(btn&&!btn.dataset.v391Bound){btn.dataset.v391Bound='1';btn.addEventListener('click',()=>{
      if(consumePreservedSelectorBrand(page,family))return;
      clearSelectorPresentationContext(page);
      if(brandSeriesLocked()){const target=resolveAuthorityTarget('',family),b=target?byBrandId(target.brandId):null;if(b)setSelectedBrand(b.id,target.family,page);return}
      const b=master();if(b)setSelectedBrand(b.id,family,page);
    },true);}});
  }

  function observeQuote(){
    // V3.9.4.4.3: no post-login MutationObserver. Existing app wrappers stamp brand at row creation.
    if(state.quoteEventsBound)return;state.quoteEventsBound=true;
    $('qCustomer')?.addEventListener('change',()=>{state.lastQuoteCustomer=quoteCustomerId();applyAllRows({resetBase:true});});
    document.addEventListener('click',event=>{if(!event.target?.closest?.('[data-page="quotation"],#quoteItems,.quote-item'))return;setTimeout(()=>{document.querySelectorAll('#quoteItems .quote-item').forEach(row=>{if(rowBrandId(row)){mapRowIdentity(row);applyBrandMargin(row,{resetBase:true});}});},0);},true);
  }
  function restoreSavedRows(){document.querySelectorAll('#quoteItems .quote-item').forEach(row=>{const source=sourceOfRow(row),pump=pumpDataOfRow(row),bid=source.v391_brand_id||pump.keysuite_brand_id;if(bid)stampRowBrand(row,bid,source.v391_product_family||pump.keysuite_product_family||sourceFamily(source,row),{force:true});});}
  function repairQuotationBrands(){
    if(!state.coreReady)return;
    document.querySelectorAll('#quoteItems .quote-item').forEach(row=>{
      const source=sourceOfRow(row),pump=pumpDataOfRow(row),existing=rowBrandId(row),family=source.v391_product_family||pump.keysuite_product_family||sourceFamily(source,row);
      if(existing){mapRowIdentity(row);return}
      if(!family||['MANUAL','ASSEMBLY'].includes(String(family).toUpperCase()))return;
      const saved=source.v391_brand_id||pump.keysuite_brand_id;
      const fallback=saved||(row.dataset.restoredQuotationItem==='true'?'':masterBrand()?.id||state.selectedBrandId);
      if(fallback)stampRowBrand(row,fallback,family,{force:true});
    });
  }
  function repairBrandUi({reload=false}={}){
    injectStyle();addDashboardCards();if(!$('brandManagement'))addPages();
    renderProductTree();renderSelectorTree();
    if(state.coreReady){renderBrands();restoreSavedRows();repairQuotationBrands();decorateProductDisplay();postBrandContext();}
    if(reload&&client()&&companyId())loadData({force:true}).then(()=>{renderProductTree();renderSelectorTree();repairQuotationBrands()});
    return {ready:state.coreReady,brands:state.brands.length,error:state.coreError||''};
  }

  const withTimeout=(promise,ms,label)=>Promise.race([Promise.resolve(promise),new Promise((_,reject)=>setTimeout(()=>reject(new Error(`${label||'Request'} timed out after ${Math.round(ms/1000)}s`)),ms))]);
  async function withRetry(factory,label,firstMs=15000,retryMs=22000){
    try{return await withTimeout(factory(),firstMs,label)}
    catch(firstError){
      console.warn(`[KeySuite V4.12.05] ${label} first attempt failed; retrying once.`,firstError);
      await new Promise(resolve=>setTimeout(resolve,450));
      return await withTimeout(factory(),retryMs,`${label} retry`);
    }
  }
  function dispatchBrandEvent(type,detail={}){try{window.dispatchEvent(new CustomEvent(type,{detail:{version:VERSION,...detail}}))}catch(_){}}
  async function loadData({force=false}={}){
    if(state.loading&&!force)return state.loadPromise;
    const c=client(),cid=companyId();if(!c||!cid)return false;
    state.loading=true;state.coreError='';renderProductTree();
    state.loadPromise=(async()=>{
      try{
        // Core Brand data is independent. Optional pricing/customer tables can no longer make Product > Brand disappear.
        const [brandResult,mapResult,seriesResult]=await Promise.allSettled([
          withRetry(()=>c.from('ks_oem_brands').select('*').eq('company_id',cid).order('brand_name'),'Brand list'),
          withTimeout(c.from('ks_oem_brand_family_map').select('*').eq('company_id',cid),12000,'Brand mapping'),
          withTimeout(c.from('ks_oem_brand_series').select('*').eq('company_id',cid),12000,'Brand Series')
        ]);
        if(companyId()!==cid)return false;
        const rows=result=>{
          if(result.status==='rejected')throw result.reason;
          if(result.value.error)throw result.value.error;
          return result.value.data||[];
        };
        state.brands=rows(brandResult);
        if(!state.brands.length)throw new Error('No Brand records were returned for this company.');
        try{state.mappings=rows(mapResult)}
        catch(error){state.mappings=[];state.coreError=`Brand mappings unavailable: ${error.message||error}`;console.warn(error)}
        try{state.series=rows(seriesResult)}
        catch(error){state.series=[];console.warn('Brand Series unavailable:',error)}

        const stored=sessionStorage.getItem('keysuite-v391-product-brand'),storedFamily=baseFamily(sessionStorage.getItem('keysuite-v391-product-family')||'CHC'),storedGroup=normalizeProductGroup(sessionStorage.getItem('keysuite-v41413-product-group')||storedFamily),authorized=scopeEnforced()?resolveAuthorityTarget(stored,storedGroup):null;if(scopeEnforced()){state.selectedBrandId=authorized?.brandId||'';state.selectedFamily=baseFamily(authorized?.family||'');state.selectedProductGroup=normalizeProductGroup(authorized?.family||storedGroup)||state.selectedFamily}else{state.selectedBrandId=byBrandId(stored)?.id||masterBrand()?.id||'';state.selectedFamily=storedFamily;state.selectedProductGroup=storedGroup||storedFamily;}
        state.coreReady=true;renderProductTree();renderSelectorTree();renderBrands();decorateProductDisplay();
        dispatchBrandEvent('KEYSUITE_BRANDS_READY',{brands:state.brands.length,mappings:state.mappings.length,warning:state.coreError||''});

        // Optional data: each request is isolated so one old/missing column/table cannot blank the Brand runtime.
        const optional=await Promise.allSettled([
          withTimeout(c.from('ks_app_settings').select('general_usd_actual,general_usd_based,general_rmb_actual,general_rmb_based,fuel_price,fuel_base_price,fuel_efficiency,return_journey').eq('id','default').maybeSingle(),10000,'General pricing'),
          withTimeout(c.from('ks_customer_brand_margins').select('*').eq('company_id',cid),10000,'Customer Brand margin')
        ]);
        const [settingsR,marginsR]=optional;
        if(settingsR.status==='fulfilled'&&!settingsR.value?.error){const s0=settingsR.value?.data||{};state.general={usdActual:num(s0.general_usd_actual,4.5),usdBased:num(s0.general_usd_based,4.5),rmbActual:num(s0.general_rmb_actual,.65),rmbBased:num(s0.general_rmb_based,.65),fuelPrice:num(s0.fuel_price,2),fuelBasePrice:num(s0.fuel_base_price,2),fuelEfficiency:num(s0.fuel_efficiency,6.3),returnJourney:s0.return_journey??true}}
        state.assignments=new Map();
        if(marginsR.status==='fulfilled'&&!marginsR.value?.error)state.customerMargins=new Map((marginsR.value?.data||[]).map(x=>[marginKey(x.customer_id,x.brand_id),x.margin]));
        if(!Object.keys(state.baseMultipliers).length)state.baseMultipliers=clone(window.KEYSUITE_SECURE_DATA?.productMultipliers||{});
        try{applyEffectiveRates()}catch(e){console.warn('KeySuite V3.9.4.4.11 effective rate refresh skipped:',e)}
        renderGeneral();renderBrands();addCustomerBrandSection();renderProductTree();renderSelectorTree();restoreSavedRows();repairQuotationBrands();hideOldFuel();postBrandContext();decorateProductDisplay();
        return true;
      }catch(error){
        state.coreReady=false;state.coreError=String(error?.message||error||'Unable to load Brand data.');console.error('KeySuite V3.9.4.4.11 Brand recovery:',error);renderProductTree();renderSelectorTree();renderBrands();
        msg('v391GeneralMessage',`Brand data unavailable: ${state.coreError}`,'error');msg('v391BrandMessage',`Brand data unavailable: ${state.coreError}`,'error');dispatchBrandEvent('KEYSUITE_BRANDS_ERROR',{error:state.coreError});return false;
      }finally{state.loading=false;renderProductTree();renderSelectorTree();}
    })();
    return state.loadPromise;
  }
  function waitForBrands(timeout=30000){if(state.coreReady)return Promise.resolve(true);return new Promise(resolve=>{let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);window.removeEventListener('KEYSUITE_BRANDS_READY',ok);window.removeEventListener('KEYSUITE_BRANDS_ERROR',fail);resolve(v)};const ok=()=>finish(true),fail=()=>finish(false);window.addEventListener('KEYSUITE_BRANDS_READY',ok,{once:true});window.addEventListener('KEYSUITE_BRANDS_ERROR',fail,{once:true});const timer=setTimeout(()=>finish(state.coreReady),timeout)})}
  function markVersion(){document.title='KeySuite V'+VERSION;document.querySelectorAll('.auth-brand small').forEach(n=>n.textContent='V'+VERSION);document.querySelectorAll('.brand small').forEach(n=>n.textContent='Full Suite V'+VERSION);document.querySelectorAll('.suite-version').forEach(n=>n.textContent='KeySuite V'+VERSION);}
  async function ensureNavigationCustomerPreference(cid=navigationCustomerId(),force=false){
    cid=String(cid||'');if(!cid)return;
    const api=customerPreferenceApi();if(!api?.loadPreference)return;
    try{await api.loadPreference(cid,{force})}catch(error){console.warn('KeySuite V4.17.09 Customer Price Preference navigation load:',error)}
  }
  function refreshNavigationForCustomer(){
    if(state.coreReady){
      const customerSelected=!!navigationCustomerId(),restricted=scopeEnforced()||customerSelected,visible=navigationCommercialBrands();
      let current=visible.find(b=>String(b.id)===String(state.selectedBrandId))||null;
      if(restricted&&!current)current=visible[0]||null;
      if(current){
        const families=brandFamilies(current).filter(f=>
          ['CHC','BFI','ES','MOTOR'].includes(String(f.family||'').toUpperCase())&&
          roleAllowsFamily(current.id,f.family,f.productGroup||f.family)&&
          customerAllowsProduct(current.id,f.productGroup||f.family,f.family)
        );
        const same=families.find(f=>
          normalizeProductGroup(f.productGroup||f.family)===normalizeProductGroup(state.selectedProductGroup||state.selectedFamily)
        )||families[0];
        if(same){
          state.selectedBrandId=String(current.id);state.selectedFamily=same.family;state.selectedProductGroup=same.productGroup||same.family;
          postBrandContext(familyPage(same.family)||null);
        }else if(customerSelected){
          state.selectedBrandId='';state.selectedFamily='';state.selectedProductGroup='';
        }
      }else if(restricted){
        state.selectedBrandId='';state.selectedFamily='';state.selectedProductGroup='';
      }
    }
    renderProductTree();renderSelectorTree();decorateProductDisplaySoon();
  }
  window.addEventListener('KEYSUITE_AUTHORITY_CHANGED',()=>{
    if(state.coreReady&&scopeEnforced()){
      const target=resolveAuthorityTarget(state.selectedBrandId,state.selectedProductGroup||state.selectedFamily);
      state.selectedBrandId=target?.brandId||'';
      state.selectedFamily=baseFamily(target?.family||'');
      state.selectedProductGroup=normalizeProductGroup(target?.family||'');
      if(target)postBrandContext(familyPage(target.family)||null);
    }
    refreshNavigationForCustomer();
  });
  window.addEventListener('KEYSUITE_DASHBOARD_CUSTOMER_CHANGED',event=>{
    if(event.detail?.customerId)return; // The preference event refreshes navigation after the secure read.
    setTimeout(()=>{if(!navigationCustomerId())refreshNavigationForCustomer()},0);
  });
  // Price Preference is now the Customer Brand/Series assignment source for the Left Panel.
  window.addEventListener('KEYSUITE_CUSTOMER_BRAND_PREFERENCE_CHANGED',event=>{
    const cid=String(event?.detail?.customerId||'');
    if(!cid||cid===navigationCustomerId())refreshNavigationForCustomer();
  });

  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>{setTimeout(()=>repairBrandUi({reload:true}),0);setTimeout(()=>repairBrandUi(),500)});
  window.addEventListener('KEYSUITE_V41223_BRAND_RECOVERY',()=>setTimeout(()=>repairBrandUi({reload:!state.coreReady}),0));
  window.addEventListener('pageshow',()=>setTimeout(()=>repairBrandUi(),100));
  window.addEventListener('keysuite-chc-price-generation-changed',()=>{decorateProductRates();renderEffectiveRates();});

  async function init(){
    if(state.initialized)return;state.initialized=true;injectStyle();addPages();addDashboardCards();hideOldFuel();markVersion();renderProductTree();renderSelectorTree();
    // Core Brand data waits only for authentication/company context, not pricing or Quick Selection.
    let brandTries=0;const waitBrandCore=()=>{brandTries++;if(window.KeySuiteAuth?.getClient?.()&&companyId()){loadData();return}if(brandTries<1200)setTimeout(waitBrandCore,250);else{state.coreError='Secure company context was not ready in time.';renderProductTree();renderSelectorTree();dispatchBrandEvent('KEYSUITE_BRANDS_ERROR',{error:state.coreError})}};waitBrandCore();
    // Pricing/quotation wrappers are a separate optional phase.
    let appTries=0;const waitApp=()=>{appTries++;if(window.KeySuiteApp&&window.KeySuitePricing){wrapPricing();wrapApp();observeQuote();observeProductDisplay();bindSelectionDefaults();addCustomerBrandSection();bindMaterialContext();if(state.coreReady){renderProductTree();decorateProductDisplay()}return}if(appTries<60)setTimeout(waitApp,250);else console.warn('KeySuite V4.01: pricing/app wrappers were not ready; Brand navigation remains available.');};waitApp();
  }

  window.KeySuiteV391={version:VERSION,state,effectiveRate,roundUp01,roundUp10,calculateWithBrandMargin,customerBrandMargin,defaultPricingBrand,loadData,waitForBrands,setSelectedBrand,brandContext,commercialModelContext,brandSeriesFor,brandFamilies,customerAllowsProduct,stampRowBrand,applyAllRows,decorateProductDisplay,chcMasterSeriesFromMaterial,resolveChcIdentity,currentChcMaterial,currentMasterSeries,renderProductTree,renderSelectorTree,repairBrandUi,repairQuotationBrands,clearSelectorPresentationContext,postBrandContext,displayModelAlias};window.KeySuiteV40001=window.KeySuiteV391;window.KeySuiteV392=window.KeySuiteV391;window.KeySuiteV393=window.KeySuiteV391;window.KeySuiteV3941=window.KeySuiteV391;window.KeySuiteV3942=window.KeySuiteV391;window.KeySuiteV3943=window.KeySuiteV391;window.KeySuiteV3944=window.KeySuiteV391;window.KeySuiteV39443=window.KeySuiteV391;window.KeySuiteV39444=window.KeySuiteV391;window.KeySuiteV39445=window.KeySuiteV391;window.KeySuiteV39446=window.KeySuiteV391;window.KeySuiteV39449=window.KeySuiteV391;window.KeySuiteV394410=window.KeySuiteV391;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
