/* KeySuite V4.27.07 — Brand-level tick controls all visible series; CHC and BFI Enhanced are available but default unticked. Dashboard Brand / Series follows User Assigned when no customer, and User Assigned × Customer Price Preference when selected.
   Preserves the user-entered Quick Selection flow/head units into the selected-model view and PDF.
   Hydraulic selection remains in m³/hr and metres. */
(() => {
'use strict';
if(window.top!==window.self||window.__KEYSUITE_V40201_QUICK_SELECTION__)return;
window.__KEYSUITE_V40201_QUICK_SELECTION__=true;

const $=id=>document.getElementById(id),norm=v=>String(v??'').trim(),upper=v=>norm(v).toUpperCase();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=()=>window.KeySuiteV394410||window.KeySuiteV39449||window.KeySuiteV39447||window.KeySuiteV39446||window.KeySuiteV39445||window.KeySuiteV39444||window.KeySuiteV3944||window.KeySuiteV3943||window.KeySuiteV3942||window.KeySuiteV3941||window.KeySuiteV391||null;
const authority=()=>window.KeySuiteAuthority||null;
const canQuick=()=>authority()?.can?.('use_quick_selection')??true;
const locked=()=>authority()?.brandSeriesLocked?.()??false;
const currentRole=()=>norm(authority()?.state?.access?.role||window.KEYSUITE_ACCESS?.role||window.KEYSUITE_PROFILE?.role||'viewer').toLowerCase();
const isOwnerAccount=()=>currentRole()==='owner';
const accountScopeReady=()=>authority()?.state?.loaded===true;
const accountScopeKeys=()=>(authority()?.scopeKeys?.()||[]).map(String);
const accountAllows=(brandId,family,productGroup='')=>{
  const a=authority();if(!a?.state?.loaded)return false;
  return a?.isBrandSeriesAllowed?.(brandId,productGroup||family)===true;
};
const DEFAULT_CHC_MATERIAL='SS304 (Cast Iron Connection)';
const FAMILIES=['CHC','CR','KV','BFI','BGF','BSW','ES','HSC','ISO'];
const normalizeGroup=v=>upper(v).replace(/\s+/g,'_');
const hydraulicFamily=v=>{const g=normalizeGroup(v);return g==='CHC'||g==='CHC_G1'||g==='CHC_G2'?'CHC':g==='CR'?'CR':g==='KV'?'KV':g==='BFI'?'BFI':g==='ES'?'ES':g==='ISO'?'ISO':['BGF','BSW','HSC'].includes(g)?g:''};
const state={requestId:0,pending:null,results:{},responded:{},savedKeys:new Set(),prefLoaded:false,queue:[],currentEntry:null,preferenceLoading:false,enhancedCHC:false,enhancedKeys:new Set(),includeColdItems:false};
const isKeylargo=b=>norm(b?.brand_key).toLowerCase()==='keylargo';
const isMaster=b=>String(b?.brand_type||'').toLowerCase()==='master'||norm(b?.brand_key).toLowerCase()==='b.g.reich'||norm(b?.brand_name).toLowerCase()==='b.g.reich';
const brands=()=>{const rows=((api()?.state?.brands)||[]).filter(b=>b&&b.active!==false&&!isKeylargo(b));return window.brandDisplayOrder?.(rows)||rows.sort((a,b)=>window.compareBrandPriority(a,b))};
const visibleBrands=()=>{
  const visibleIds=new Set(entries().map(e=>String(e.brand.id)));
  return brands().filter(b=>visibleIds.has(String(b.id)));
};
const mappings=()=>((api()?.state?.mappings)||[]).filter(m=>m&&m.active!==false);
const masterSeries=()=> 'CHC';
function mapFor(brandId,family,series='',productGroup=''){
  const group=normalizeGroup(productGroup||family),fam=upper(family);
  let rows=mappings().filter(m=>String(m.brand_id)===String(brandId)&&normalizeGroup(m.master_family)===group);
  if(!rows.length&&group!==fam)rows=mappings().filter(m=>String(m.brand_id)===String(brandId)&&normalizeGroup(m.master_family)===fam);
  return rows.find(m=>upper(m.master_series)===upper(series))||rows[0]||null
}
function seriesFor(brand,family,productGroup=''){if(family==='CHC'){const ms='CHC';if(isMaster(brand))return ms;const m=mapFor(brand.id,family,ms,productGroup);return norm(m?.selling_series)||norm(m?.master_series)||ms}if(isMaster(brand))return family;const m=mapFor(brand.id,family,family,productGroup);return norm(m?.selling_series)||norm(m?.master_series)||family}
function brandSeriesFor(brand,family,productGroup=''){const group=normalizeGroup(productGroup||family);return norm(api()?.brandSeriesFor?.(brand,group))||norm(api()?.brandContext?.(brand?.id,family,'',group)?.brandSeries)||seriesFor(brand,family,group)}
function visibleSeriesLabel(entry,peers=[]){const label=entry?.label||brandSeriesFor(entry?.brand,entry?.family,entry?.productGroup),sameBrandChc=(Array.isArray(peers)?peers:[]).filter(x=>String(x?.brand?.id)===String(entry?.brand?.id)&&x?.family==='CHC');return entry?.family==='CHC'&&sameBrandChc.length===1?label.replace(/\s+C(?:4|6)$/i,'').trim():label}
const keyOf=(brandId,family)=>`${brandId}|${upper(family)}`;
function entries(){
  if(window.KeySuiteHydraulicRegistry)return brands().flatMap(b=>window.KeySuiteHydraulicRegistry.forBrand(b).map(r=>({brand:b,label:r.label,family:r.family,productGroup:r.group,key:keyOf(b.id,r.group)}))).filter(e=>e.productGroup!=='BHI'&&accountScopeReady()&&accountAllows(e.brand.id,e.family,e.productGroup));
  const out=[];
  brands().forEach(b=>{
    if(isMaster(b)){
      out.push({brand:b,family:'CHC',productGroup:'CHC_G1',key:keyOf(b.id,'CHC_G1')});
      out.push({brand:b,family:'CHC',productGroup:'CHC_G2',key:keyOf(b.id,'CHC_G2')});
      out.push({brand:b,family:'CR',productGroup:'CR',key:keyOf(b.id,'CR')});
      out.push({brand:b,family:'KV',productGroup:'KV',key:keyOf(b.id,'KV')});
      out.push({brand:b,family:'BFI',productGroup:'BFI',key:keyOf(b.id,'BFI')});
      ['BGF','BSW','ES'].forEach(f=>out.push({brand:b,family:f,productGroup:f,key:keyOf(b.id,f)}));
      out.push({brand:b,family:'ISO',productGroup:'ISO',key:keyOf(b.id,'ISO')});
      return;
    }
    const groups=mappings().filter(m=>String(m.brand_id)===String(b.id)).map(m=>normalizeGroup(m.master_family));
    // V4.21.02: G1 and G2 are separate CHC hydraulic generations.
    if(groups.includes('CHC_G1'))out.push({brand:b,family:'CHC',productGroup:'CHC_G1',key:keyOf(b.id,'CHC_G1')});
    if(groups.includes('CHC_G2')||groups.includes('CHC'))out.push({brand:b,family:'CHC',productGroup:'CHC_G2',key:keyOf(b.id,'CHC_G2')});
    if(groups.includes('CR'))out.push({brand:b,family:'CR',productGroup:'CR',key:keyOf(b.id,'CR')});
    if(groups.includes('KV'))out.push({brand:b,family:'KV',productGroup:'KV',key:keyOf(b.id,'KV')});
    if(groups.includes('BFI'))out.push({brand:b,family:'BFI',productGroup:'BFI',key:keyOf(b.id,'BFI')});
    ['BGF','BSW','ES'].filter(f=>groups.includes(f)).forEach(f=>out.push({brand:b,family:f,productGroup:f,key:keyOf(b.id,f)}));
    if(groups.includes('ISO'))out.push({brand:b,family:'ISO',productGroup:'ISO',key:keyOf(b.id,'ISO')});
  });
  if(!accountScopeReady())return [];
  return out.filter(e=>accountAllows(e.brand.id,e.family,e.productGroup||e.family));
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
const customerPrefApi=()=>window.KeySuiteV40001CustomerBrandSettings||window.KeySuiteV3964CustomerBrandSettings||null;
let customerSettings=null;
const dashboardCustomerId=()=>String($('startCustomer')?.value||customerPrefApi()?.currentDashboardCustomerId?.()||'');
function prepareCustomerSettings(cid=dashboardCustomerId(),retry=false){
  if(!cid){customerSettings=null;return null}
  if(!retry&&customerSettings?.cid===cid)return customerSettings;
  const request={cid,ready:false,error:'',checkRequested:false};
  customerSettings=request;
  request.task=new Promise(resolve=>setTimeout(resolve,0)).then(async()=>{
    if(customerSettings!==request||dashboardCustomerId()!==cid)return;
    const pref=customerPrefApi();
    if(!pref?.loadPreference)throw new Error('Customer Brand / Series preferences are unavailable.');
    const [preference]=await Promise.all([
      pref.loadPreference(cid,{force:true}),
      window.KeySuiteStaffCustomerPricing?.refreshLiveCustomer?.(cid)
    ]);
    if(preference?._readError)throw new Error(preference._readError);
    if(customerSettings===request&&dashboardCustomerId()===cid)request.ready=true;
  }).catch(error=>{request.error=norm(error?.message||error)}).finally(()=>{
    if(customerSettings!==request||dashboardCustomerId()!==cid)return;
    renderPreference();
    if(request.checkRequested&&request.ready){runSelected();return}
    renderResults(true);
    const status=$('ksDutyStatus');
    if(status)status.textContent=request.error?'Customer settings could not be loaded. Press Check Pumps to retry.':'Customer settings loaded. Press Check Pumps.';
  });
  return request;
}
function customerPriceScope(){
  const cid=dashboardCustomerId();
  if(!cid)return {cid,ready:true,entries:entries(),error:''};
  const settings=prepareCustomerSettings(cid);
  if(!settings.ready)return {cid,ready:false,entries:[],error:settings.error};
  const pref=customerPrefApi(),all=entries();
  const allowed=pref?.selectionPriceScope?.(all,cid)||
    all.filter(entry=>pref?.isPriceAllowed?.(entry.brand.id,entry.productGroup||entry.family,cid)===true);
  return {cid,ready:true,entries:allowed,error:''};
}
const selectedEntries=()=>customerPriceScope().entries.filter(e=>state.savedKeys.has(e.key));
function aliasModel(model,e){
  const raw=norm(model);
  if(!raw)return raw;
  const a=api(),context=a?.brandContext?.(e.brand.id,e.family,'',e.productGroup);
  if(context&&a?.displayModelAlias)return a.displayModelAlias(raw,context);
  const series=seriesFor(e.brand,e.family,e.productGroup);
  if(e.family==='CHC')return raw.replace(/^(?:CHCS|CHCN|CHC)\b/i,series);
  if(e.family==='BFI'&&series&&series!=='BFI')return raw.replace(/^BFIN?\b/i,series);
  if(e.family==='ES'&&!isMaster(e.brand)&&series!=='ES')return raw.replace(/^ES\b/i,series);
  return raw;
}
function enhancedAliasModel(model,e,enhanced){const shown=aliasModel(model,e),family=upper(e?.family);if(family==='BFI'){const base=shown.replace(/[TE]+$/i,'').trim();return enhanced&&base?base+'E':base}if(family==='CHC'){const base=shown.replace(/E+$/i,'').trim();return enhanced&&base?base+'E':base}return shown}
const n=v=>{const x=Number(v);return Number.isFinite(x)?x:null};
const kw=v=>{const x=n(v);if(x==null)return '—';const d=x>=10?1:2;return `${Number(x.toFixed(d))}kW`};
const pole=v=>{let x=n(v);if(x==null)return '—';x=Math.round(x);return `${x}Pole`};
const poleFrom=data=>{const p=n(data?.pole);if(p!=null)return pole(p);const r=n(data?.speed_rpm);if(r==null)return '—';return r>=2200?'2Pole':r>=1100?'4Pole':r>=700?'6Pole':r>=500?'8Pole':'—'};
const effClass=(data,fallback='IE3')=>norm(data?.motor_efficiency_class||data?.efficiency_class||fallback||'IE3').toUpperCase();
const flowToM3h=(v,u)=>{v=Number(v);return u==='usgpm'?v*.227124707:u==='igpm'?v*.2727654:u==='lps'?v*3.6:u==='lpm'?v*.06:v};
const headToM=(v,u)=>{v=Number(v);return u==='bar'?v*10.19716213:u==='kpa'?v*.1019716213:u==='psi'?v*.703249615:u==='ft'?v*.3048:v};

function priceModelKey(value,family=''){
  let text=norm(value).replace(/\s+/g,' ');
  if(upper(family)==='BFI')text=text.replace(/[TE]+$/i,'').trim();
  if(upper(family)==='CHC')text=text.replace(/^CHC[SN]\b/i,'CHC');
  return text.toLowerCase();
}
function dashboardPriceAvailable(entry,item,selection){
  const family=upper(entry.family);
  const material=selectedMaterial(item)||selectedMaterial(selection);
  return window.KeySuitePricing?.hasPumpSource(family,item.base_model||item.model,{
    material,
    generation_code:chcGeneration(entry),
    productId:item.hsc_product_id||item.es_product_id||item.iso_product_id,
    phase:item.motor_phase??selection.motor_phase,
    variant:item.variant,
    floatSwitch:item.float_switch??selection.float_switch
  })===true;
}
const selectedMaterial=item=>item?.keysuite_material||item?.material_variant||item?.material||item?.variant;
function applyDashboardStockPriority(e,data,includeColdItems=false){
  if(!data)return null;
  const all=[data,...(Array.isArray(data.alternatives)?data.alternatives:[])],seen=new Set(),tagged=[];
  all.forEach(item=>{
    const model=priceModelKey(item?.base_model||item?.model,e?.family);
    const key=[model,selectedMaterial(item)||selectedMaterial(data),item?.motor_phase??data.motor_phase,item?.float_switch??data.float_switch,data.verified_curve_window?item.pole:''].join('|');
    if(!model||seen.has(key))return;
    seen.add(key);
    const priced=dashboardPriceAvailable(e,item,data);
    tagged.push({...item,verified_curve_window:!!data.verified_curve_window,price_available:priced,stock_status:priced?'hot':'cold',
      stockReference:quickStockReference(e,item,data)});
  });
  const hot=tagged.filter(x=>x.price_available),visible=data.verified_curve_window||includeColdItems||!hot.length?tagged:hot;
  for (const candidate of tagged) if (candidate.velocity_exceeded && !visible.includes(candidate)) visible.push(candidate);
  visible.sort((a,b)=>Number(!!a.velocity_exceeded)-Number(!!b.velocity_exceeded));
  if(!visible.length)return null;
  return {...visible[0],alternatives:visible.slice(1)};
}

function style(){if($('ksV39444QuickStyle'))return;const s=document.createElement('style');s.id='ksV39444QuickStyle';s.textContent=`
#ksDutyProducts,#ksDutyBodies,#ks3944Material,#ksDashMaterial,.ks3944-material{display:none!important}
.ks-pdf-item-flow-row{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px}
.ks-pdf-item-flow-row>.ks-duty-row{flex:1 1 310px}
#ksDashboardDutyFinder .ks-pdf-item-number{display:inline-flex;align-items:center;gap:8px;margin:9px 0 0 auto;white-space:nowrap;font-size:12px;font-weight:700}
#ksDashboardDutyFinder .ks-pdf-item-number input{width:60px;min-height:36px;text-align:center}
.ks42513-check-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px}
.ks42704-cold-inline{display:inline-flex;align-items:center;gap:7px;color:#17365d;font-size:12px;font-weight:700;line-height:1.2;cursor:pointer;white-space:nowrap}.ks42704-cold-inline input{width:auto!important;min-height:0!important;margin:0!important;accent-color:#1264a3}
.ks405-quick-enhanced-inline{display:inline-flex;align-items:center;gap:7px;margin-left:7px;padding-left:8px;border-left:1px solid #c7d7e5;color:#075d91;font-size:12px;font-weight:400;line-height:1.2;cursor:pointer;white-space:nowrap}.ks405-quick-enhanced-inline input{width:auto!important;min-height:0!important;margin:0!important;accent-color:#1264a3}.ks405-quick-family-line{display:flex;align-items:center;gap:12px;margin-top:8px;font-size:12px;font-weight:400;line-height:1.2;color:#17365d}.ks405-quick-family-line>span{font:inherit}.ks405-quick-family-line .ks405-quick-enhanced-inline{margin-left:0;padding-left:0;border-left:0;color:inherit;font:inherit}.ks405-enhanced-tag{display:inline-block;margin-left:6px;padding:2px 6px;border:1px solid #9dc4e3;border-radius:999px;background:#eef7ff;color:#075d91;font-size:9px;font-weight:900;vertical-align:middle}
.ks39442-pref{margin-top:10px;border:1px solid #dbe4ed;border-radius:10px;background:#f8fbff;overflow:hidden}.ks39442-pref summary{cursor:pointer;padding:10px 12px;font-weight:800;color:#17365d}.ks39442-pref-body{padding:0 12px 12px}.ks39442-pref-actions{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0}.ks39442-pref-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}.ks39442-pref-brand{border:1px solid #dbe4ed;border-radius:8px;background:#fff;padding:8px}.ks39442-pref-brand-head{display:flex;align-items:center;gap:7px;margin-bottom:5px}.ks39442-pref-brand-head input{width:auto!important;min-height:0!important;margin:0!important;accent-color:#1264a3}.ks39442-pref-brand-head b{display:inline-block!important;margin:0!important}.ks39442-pref-brand b{display:block;margin-bottom:5px}.ks41501-role-authorized{display:inline-block;font-size:9px;font-weight:800;color:#2d6a4f;margin-bottom:5px}.ks41501-no-series{font-size:11px;color:#64748b;margin-top:5px}.ks39442-check{display:flex;align-items:center;gap:14px;font-size:12px;line-height:1.2;margin:5px 0}.ks39442-check-label{display:inline-flex!important;align-items:center!important;gap:7px!important;margin:0!important;padding:0!important;border:0!important;color:inherit!important;font:inherit!important;line-height:1.2!important;white-space:nowrap;cursor:pointer}.ks39442-check-label input,.ks39442-check input{width:auto!important;min-height:0!important;margin:0!important;pointer-events:auto!important;vertical-align:middle}.ks39442-check .ks405-quick-enhanced-inline{margin:0!important;padding:0!important;border-left:0!important;color:inherit!important;font:inherit!important;line-height:1.2!important}.ks39444-brand-state{grid-column:1/-1;border:1px solid #dbe4ed;border-radius:8px;background:#fff;padding:10px}.ks39444-brand-state.error{border-color:#efb3b3;background:#fff5f5;color:#8f1d1d}.ks39444-brand-state .btn{margin-top:8px;padding:7px 10px}
#ksV39442Results{margin-top:12px}.ks39442-series{margin-top:10px;border:1px solid #dbe4ed;border-radius:10px;background:#fbfdff;overflow:hidden}.ks39442-series-head{width:100%;border:0;background:#17365d;color:#fff;padding:9px 12px;text-align:left;font-weight:800;cursor:pointer}.ks39442-series-body{padding:10px}.ks39442-section{font-size:10px;font-weight:800;text-transform:uppercase;color:#64748b;margin:4px 0 6px}.ks39442-columns,.ks39442-model{display:grid;grid-template-columns:minmax(0,1fr) 56px 88px 78px 72px;gap:10px;align-items:center}.ks39442-columns{padding:0 14px 5px;color:#64748b;font-size:10px;font-weight:800;text-transform:uppercase}.ks39442-columns span:not(:first-child){text-align:center}.ks39442-model{width:100%;border:1px solid #2f75b5;background:#fff;color:#17365d;border-radius:8px;padding:9px 14px;font-weight:800;cursor:pointer;text-align:left;margin-bottom:6px}.ks39442-model:hover{background:#eef6ff}.ks39442-model-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ks39442-value{text-align:center;font-size:12px;color:#17365d;white-space:nowrap;font-weight:800}
@media(max-width:800px){.ks39442-columns,.ks39442-model{grid-template-columns:minmax(0,1fr) 42px 68px 62px 56px;gap:5px}.ks39442-value{font-size:11px}}
.ks39442-stock,.ks39442-columns span.ks39442-stock{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.ks39442-stock.ks-stock-available{color:#166534}.ks39442-stock.ks-stock-zero{color:#b91c1c}
`;document.head.appendChild(s)}

function removeMaterialControls(){const box=$('ksDashboardDutyFinder');if(!box)return;['ks3944Material','ksDashMaterial'].forEach(id=>{const el=$(id);if(!el)return;const wrap=el.closest?.('.ks3944-material,.ks-duty-row');if(wrap&&box.contains(wrap))wrap.remove();else el.remove()});box.querySelectorAll('.ks3944-material').forEach(x=>x.remove());box.querySelectorAll('label').forEach(label=>{if(!/^\s*(?:CHC\s+)?Material\s*$/i.test(label.textContent||''))return;const wrap=label.closest('.ks-duty-row')||label.parentElement;if(wrap&&box.contains(wrap)&&wrap!==box)wrap.remove()})}
async function userId(){
  const auth=window.KeySuiteAuth;
  const sessionId=auth?.getSession?.()?.user?.id;
  if(sessionId)return sessionId;
  try{return (await auth?.getClient?.()?.auth?.getUser?.())?.data?.user?.id||''}catch{return ''}
}
const prefLocalKey=uid=>`keysuite-v39442-quick-pref-${uid||'local'}`;
const legacyPrefLocalKey=uid=>`keysuite-v3944-quick-pref-${uid||'local'}`;
let pendingCheckCustomer;
function finishPreferenceLoad(){
  state.prefLoaded=true;
  renderPreference();
  if(pendingCheckCustomer===dashboardCustomerId()){
    pendingCheckCustomer=undefined;
    runSelected();
  }else renderResults(true);
}
async function loadPreference(){
  if(state.preferenceLoading)return;
  if(!accountScopeReady()){renderPreference();return}
  const all=entries();
  if(!all.length){state.savedKeys=new Set();finishPreferenceLoad();return}
  state.preferenceLoading=true;
  try{
    const uid=await userId();let payload=null,found=false;
    // Local is read first so a just-saved preference (including an intentional empty set)
    // cannot be replaced by an older cloud value when cloud sync is unavailable/stale.
    try{
      const raw=localStorage.getItem(prefLocalKey(uid));
      const legacy=raw==null?localStorage.getItem(legacyPrefLocalKey(uid)):null;
      if(raw!=null||legacy!=null){payload=JSON.parse(raw??legacy);found=true}
    }catch(_){}
    if(!found){
      try{
        const c=window.KeySuiteAuth?.getClient?.();
        if(c&&uid){const {data,error}=await c.from('ks_user_quick_selection_preferences').select('selection').eq('user_id',uid).maybeSingle();if(error)throw error;if(data&&Object.prototype.hasOwnProperty.call(data,'selection')){payload=data.selection;found=true}}
      }catch(err){console.warn('Quick Selection cloud preference read unavailable:',err)}
    }
    let keys=[],enhancedKeys=[],includeColdItems=false;
    if(Array.isArray(payload))keys=payload.map(k=>String(k).split('|').slice(0,2).join('|'));
    else if(payload&&typeof payload==='object'){keys=Array.isArray(payload.keys)?payload.keys:[];enhancedKeys=Array.isArray(payload.enhanced_keys)?payload.enhanced_keys:[];includeColdItems=payload.include_cold_items===true;}
    // V4.22.01: the old Quick Selection C6 key was Brand|CHC; migrate it to Brand|CHC_G2.
    keys=keys.map(k=>String(k).replace(/\|CHC$/i,'|CHC_G2'));
    enhancedKeys=enhancedKeys.map(k=>String(k).replace(/\|CHC$/i,'|CHC_G2'));
    if(!found)keys=all.map(e=>e.key);
    const valid=new Set(all.map(e=>e.key));
    state.savedKeys=new Set(keys.map(String).filter(k=>valid.has(k)));
    state.enhancedKeys=new Set(enhancedKeys.map(String).filter(k=>valid.has(k)));
    state.includeColdItems=includeColdItems;
    finishPreferenceLoad();
  }finally{state.preferenceLoading=false}
}
async function savePreference(){
  syncChecks();
  syncEnhancedChecks();
  syncColdItemCheck();
  const uid=await userId(),payload={keys:[...state.savedKeys],enhanced_keys:[...state.enhancedKeys],include_cold_items:state.includeColdItems,saved_at:new Date().toISOString()};
  let localOk=true,cloudOk=false,cloudError=null;
  try{localStorage.setItem(prefLocalKey(uid),JSON.stringify(payload))}catch(err){localOk=false;console.warn('Quick Selection local preference save failed:',err)}
  try{
    const c=window.KeySuiteAuth?.getClient?.();
    if(c&&uid){
      const cid=window.KEYSUITE_PROFILE?.company_id||window.KEYSUITE_ACCESS?.company_id||api()?.state?.brands?.[0]?.company_id||window.KEYSUITE_COMPANY_ID||null;
      const {error}=await c.from('ks_user_quick_selection_preferences').upsert({user_id:uid,company_id:cid,selection:payload,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)throw error;cloudOk=true;
    }
  }catch(err){cloudError=err;console.warn('Quick Selection preference cloud sync unavailable:',err)}
  renderPreference();renderResults(true);
  const st=$('ksDutyStatus');
  if(st)st.textContent=cloudOk?'Quick Selection Brand / Series preference saved.':localOk?'Quick Selection preference saved on this device. Cloud sync is unavailable.':`Quick Selection preference could not be saved${cloudError?.message?`: ${cloudError.message}`:''}.`;
}
function syncChecks(){
  const boxes=[...document.querySelectorAll('#ks39442PrefGrid input[data-pref-key]')];
  const editable=new Set(boxes.map(x=>String(x.dataset.prefKey||'')));
  const next=new Set([...state.savedKeys].filter(k=>!editable.has(String(k))));
  boxes.filter(x=>x.checked).forEach(x=>next.add(String(x.dataset.prefKey||'')));
  const valid=new Set(entries().map(e=>String(e.key)));
  state.savedKeys=new Set([...next].filter(k=>valid.has(String(k))));
}
function syncEnhancedChecks(){
  const boxes=[...document.querySelectorAll('#ks39442PrefGrid input[data-enhanced-key]')];
  const editable=new Set(boxes.map(x=>String(x.dataset.enhancedKey||'')));
  const next=new Set([...state.enhancedKeys].filter(k=>!editable.has(String(k))));
  boxes.filter(x=>x.checked).forEach(x=>next.add(String(x.dataset.enhancedKey||'')));
  const valid=new Set(entries().filter(e=>enhancedEligible(e)).map(e=>String(e.key)));
  state.enhancedKeys=new Set([...next].filter(k=>valid.has(String(k))));
}
function syncColdItemCheck(){state.includeColdItems=$('ks42704IncludeCold')?.checked===true}
function syncBrandMaster(card){
  if(!card)return;const master=card.querySelector('input[data-pref-brand]'),boxes=[...card.querySelectorAll('input[data-pref-key]')];if(!master)return;const checked=boxes.filter(x=>x.checked).length;master.checked=boxes.length>0&&checked===boxes.length;master.indeterminate=checked>0&&checked<boxes.length;
}
function syncAllBrandMasters(){document.querySelectorAll('#ks39442PrefGrid .ks39442-pref-brand').forEach(syncBrandMaster)}

function ensurePdfItemInput(){
 const flowRow=$('ksDashFlow')?.closest('.ks-duty-row'),names=window.KeySuitePumpPdfNames;
 if(!flowRow||!names)return;
 if(!$('ksDashPdfItemNo')){
   const row=document.createElement('div');
   row.className='ks-pdf-item-flow-row';
   flowRow.before(row);
   row.appendChild(flowRow);
   const control=document.createElement('label');
   control.className='ks-pdf-item-number';
   control.innerHTML='PDF Item No. <input id="ksDashPdfItemNo" type="text" inputmode="numeric" autocomplete="off">';
   row.appendChild(control);
   const input=$('ksDashPdfItemNo');
   input.addEventListener('input',()=>names.setNext(input.value));
   input.addEventListener('blur',()=>names.syncInput(true));
   input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}});
 }
 names.syncInput();
}

function ensureUi(){const box=$('ksDashboardDutyFinder');if(!box)return false;if(!canQuick()){box.style.display='none';return true}box.style.display='';ensurePdfItemInput();removeMaterialControls();$('ks405QuickEnhanced')?.remove();$('ks405QuickEnhancedLocked')?.remove();
// V4.25.14: Check Pumps stays directly below Head; Brand / Series Settings is inserted immediately after it before its controls are bound.
let checkRow=$('ks42513CheckRow');if(!checkRow){checkRow=document.createElement('div');checkRow.id='ks42513CheckRow';checkRow.className='ks42513-check-row';const headRow=$('ksDashHead')?.closest?.('.ks-duty-row');if(headRow)headRow.insertAdjacentElement('afterend',checkRow);else{const actions=box.querySelector('.ks-duty-actions');box.insertBefore(checkRow,actions||box.firstChild)}}const headUnit=$('ksDashHeadUnit');
if (headUnit && !$('ksQuickVelocityLimit')) {
  const label=document.createElement('label');
  label.className='ks39442-check-label';
  headUnit.parentElement.style.gridTemplateColumns='minmax(45px,82px) minmax(65px,150px) minmax(60px,150px) max-content';
  headUnit.parentElement.style.maxWidth='none';
  label.style.gridColumn='4';
  label.innerHTML='<input type="checkbox" id="ksQuickVelocityLimit"> Velocity Limit';
  headUnit.after(label);
  window.KeySuiteVelocityEnvelope.bind(label.firstElementChild,()=>{
    cancelPending();
    state.results={};
    $('ksV39442Results')?.replaceChildren();
    const status=$('ksDutyStatus');
    if(status)status.textContent='Press Check Pumps to update results.';
  });
}
const checkButton=$('ksDashSelect');if(checkButton&&checkButton.parentElement!==checkRow)checkRow.appendChild(checkButton);
let coldLabel=$('ks42704ColdLabel');if(!coldLabel){coldLabel=document.createElement('label');coldLabel.id='ks42704ColdLabel';coldLabel.className='ks42704-cold-inline';coldLabel.title='Include suitable pump models without a filled price';coldLabel.innerHTML='<input type="checkbox" id="ks42704IncludeCold"><span>Cold Item</span>';checkRow.appendChild(coldLabel)}const coldCheck=$('ks42704IncludeCold');if(coldCheck)coldCheck.checked=state.includeColdItems;
let d=$('ks39442Pref');if(!d){d=document.createElement('details');d.id='ks39442Pref';d.className='ks39442-pref';d.open=false;d.dataset.ksInitialCollapsed='1';d.innerHTML='<summary>Brand / Series Settings</summary><div class="ks39442-pref-body"><div id="ks39442PrefHint" class="muted" style="font-size:11px;margin:2px 0 8px">No customer selected: showing only Brand / Series assigned to this user.</div><div class="ks39442-pref-actions"><button class="btn secondary" type="button" id="ks39442All">Select All Allowed</button><button class="btn secondary" type="button" id="ks39442None">Clear All</button><button class="btn" type="button" id="ks39442Save">Save Preference</button></div><div id="ks39442PrefGrid" class="ks39442-pref-grid"></div></div>';checkRow.insertAdjacentElement('afterend',d);d.querySelector('#ks39442All').onclick=()=>{d.querySelectorAll('input[data-pref-key]').forEach(x=>x.checked=true);syncAllBrandMasters()};d.querySelector('#ks39442None').onclick=()=>{d.querySelectorAll('input[data-pref-key]').forEach(x=>x.checked=false);syncAllBrandMasters()};d.querySelector('#ks39442Save').onclick=savePreference}
if(checkRow.nextElementSibling!==d)checkRow.insertAdjacentElement('afterend',d);
if(!d.dataset.ksInitialCollapsed){d.open=false;d.dataset.ksInitialCollapsed='1'}d.style.display='';
let r=$('ksV39442Results');if(!r){r=document.createElement('div');r.id='ksV39442Results';box.appendChild(r)}return true}
function renderBrandState(){if(!ensureUi())return;const grid=$('ks39442PrefGrid');if(!grid)return;const a=api(),error=norm(a?.state?.coreError);grid.innerHTML=`<div class="ks39444-brand-state ${error?'error':''}"><b>${error?'Brand data unavailable':'Loading Brand / Series settings…'}</b><div class="muted" style="margin-top:4px">${esc(error||'Waiting for secure Brand data.')}</div>${error?'<button class="btn secondary" type="button" id="ks39444RetryQuickBrands">Retry</button>':''}</div>`;$('ks39444RetryQuickBrands')?.addEventListener('click',async()=>{const btn=$('ks39444RetryQuickBrands');if(btn){btn.disabled=true;btn.textContent='Loading…'}await a?.loadData?.({force:true});if(api()?.state?.coreReady)loadPreference();else renderBrandState()})}
function renderPreference(){
  if(!ensureUi())return;
  const grid=$('ks39442PrefGrid');if(!grid)return;
  if(!api()?.state?.coreReady){renderBrandState();return}
  grid.innerHTML='';
  if(!accountScopeReady()){
    grid.innerHTML='<div class="ks39444-brand-state"><b>Loading account Brand / Series permissions…</b><div class="muted" style="margin-top:4px">Quick Selection waits for the Brand / Series assigned to this user account before showing any choices.</div></div>';
    return;
  }
  const roleVisible=visibleBrands();
  if(!roleVisible.length){
    grid.innerHTML='<div class="ks39444-brand-state"><b>No Brand / Series is assigned to this account.</b><div class="muted" style="margin-top:4px">Ask the Owner to assign the required Brand / Series under Key → Role → Brand Assigned.</div></div>';
    return;
  }
  const scope=customerPriceScope();
  const hint=$('ks39442PrefHint');
  if(hint)hint.textContent=scope.cid
    ? 'Customer selected: showing only the intersection of User Assigned and Customer Brand / Series Price Preference.'
    : 'No customer selected: showing only Brand / Series assigned to this user.';
  if(scope.error){
    grid.innerHTML=`<div class="ks39444-brand-state error"><b>Customer Price Preference could not be loaded.</b><div class="muted" style="margin-top:4px">${esc(scope.error)}</div><button class="btn secondary" type="button" id="ks41704RetryCustomerPrice">Retry</button></div>`;
    $('ks41704RetryCustomerPrice')?.addEventListener('click',async()=>{
      const btn=$('ks41704RetryCustomerPrice');if(btn){btn.disabled=true;btn.textContent='Retrying…'}
      await prepareCustomerSettings(scope.cid,true)?.task;
    });
    return;
  }
  if(!scope.ready){
    grid.innerHTML='<div class="ks39444-brand-state"><b>Loading customer Price permissions…</b><div class="muted" style="margin-top:4px">Checking Key → Customer Brand / Series Price ticks.</div></div>';
    return;
  }
  const all=scope.entries,visible=roleVisible.filter(b=>all.some(e=>String(e.brand.id)===String(b.id)));
  if(!all.length){
    grid.innerHTML=scope.cid
      ? '<div class="ks39444-brand-state"><b>No Brand / Series Price is enabled for this customer.</b><div class="muted" style="margin-top:4px">Tick Price for the required Brand / Series under Key → Customer. Unticked series stay hidden from Quick Selection.</div></div>'
      : '<div class="ks39444-brand-state"><b>No Brand / Series is assigned to this user.</b><div class="muted" style="margin-top:4px">Ask the Owner to assign the required Brand / Series under Key → Role → Brand Assigned.</div></div>';
    return;
  }
  visible.forEach(b=>{
    const mine=all.filter(e=>String(e.brand.id)===String(b.id)),card=document.createElement('div');
    card.className='ks39442-pref-brand';
    card.innerHTML=`<label class="ks39442-pref-brand-head" title="Tick / untick all visible series under this Brand"><input type="checkbox" data-pref-brand="${esc(b.id)}"><b>${esc(b.brand_name)}</b></label><span class="ks41501-role-authorized">${scope.cid?'User + Customer':'User Assigned'}</span>`;
    mine.forEach(e=>{
      const row=document.createElement('div');row.className='ks39442-check';
      const familyLabel=document.createElement('label');familyLabel.className='ks39442-check-label';
      familyLabel.innerHTML=`<input type="checkbox" data-pref-key="${esc(e.key)}" ${state.savedKeys.has(e.key)?'checked':''}><span>${esc(visibleSeriesLabel(e,mine))}</span>`;
      row.appendChild(familyLabel);
      if(enhancedEligible(e)){
        const enhancedLabel=document.createElement('label');enhancedLabel.className='ks39442-check-label ks405-quick-enhanced-inline';
        enhancedLabel.innerHTML=`<input type="checkbox" data-enhanced-key="${esc(e.key)}" ${state.enhancedKeys.has(e.key)?'checked':''}><span>Enhanced</span>`;
        row.appendChild(enhancedLabel);
      }
      card.appendChild(row);
    });
    const master=card.querySelector('input[data-pref-brand]'),seriesBoxes=[...card.querySelectorAll('input[data-pref-key]')];
    master?.addEventListener('change',()=>{seriesBoxes.forEach(x=>x.checked=!!master.checked);master.indeterminate=false});
    seriesBoxes.forEach(x=>x.addEventListener('change',()=>syncBrandMaster(card)));
    syncBrandMaster(card);grid.appendChild(card);
  });
}

const enhancedEligible=value=>{const fam=upper(typeof value==='string'?value:value?.family),group=normalizeGroup(typeof value==='string'?'':value?.productGroup);return fam==='BFI'||fam==='CHC'||group==='CHC_G1'||group==='CHC_G2'};
const entryFamily=value=>upper(typeof value==='string'?value:value?.family);
const chcGeneration=value=>normalizeGroup(typeof value==='string'?'':value?.productGroup)==='CHC_G1'?'G1':'G2';
function frame(value){const f=entryFamily(value);return $({CHC:'selectorFrame',BFI:'selectorBfiFrame',ES:'selectorEsFrame',KV:'selectorKvFrame',CR:'selectorCrFrame',ISO:'selectorIsoFrame',HSC:'selectorHscFrame',BGF:'selectorBgfFrame',BSW:'selectorBswFrame'}[f])}
function expectedFrameSrc(value,x=frame(value)){
  const family=entryFamily(value);
  if(!['CHC','BFI','ES'].includes(family))return x?.dataset?.src||x?.getAttribute('src');
  if(family==='CHC')return chcGeneration(value)==='G1'?(x?.dataset?.g1Src||'selector-g1/index.html?v=42102'):(x?.dataset?.g2Src||x?.dataset?.src||'selector/index.html?v=42102');
  if(family==='BFI')return x?.dataset?.src||'selector-bfi/index.html?v=42302';
  return x?.dataset?.src||'selector-es/index.html';
}
function ensureFrameState(value){const x=frame(value);if(!x)return {frame:null,changed:false};const src=expectedFrameSrc(value,x),current=String(x.getAttribute('src')||'');const expectedPath=entryFamily(value)==='HSC'?'selector-es/index.html':!['CHC','BFI','ES'].includes(entryFamily(value))?'selector-'+entryFamily(value).toLowerCase()+'/index.html':entryFamily(value)==='CHC'?(chcGeneration(value)==='G1'?'selector-g1/index.html':'selector/index.html'):entryFamily(value)==='BFI'?'selector-bfi/index.html':'selector-es/index.html';const changed=!current.includes(expectedPath);if(changed)x.setAttribute('src',src);return {frame:x,changed}}
function ensureFrame(value){return ensureFrameState(value).frame}
function frameReady(x){
  try{
    const expected=new URL(x.getAttribute('src'),location.href);
    return expected.protocol!=='about:'&&x.contentDocument?.readyState==='complete'&&
      x.contentWindow.location.pathname===expected.pathname;
  }catch(_){return false}
}
function waitFrameReady(value,requestId){
  return new Promise(resolve=>{
    const {frame:x}=ensureFrameState(value);
    if(!x||state.pending?.requestId!==requestId){resolve(false);return}
    if(frameReady(x)){resolve(true);return}
    const ready=()=>state.pending?.requestId===requestId&&frameReady(x);
    const finish=result=>{x.removeEventListener('load',onload);clearTimeout(timer);resolve(result)};
    const onload=()=>{if(state.pending?.requestId!==requestId||ready())finish(ready())};
    const timer=setTimeout(()=>finish(ready()),4500);
    x.addEventListener('load',onload);
  });
}
function waitChcViewportReady(value,requestId){
  if(entryFamily(value)!=='CHC')return Promise.resolve(true);
  const x=ensureFrame(value);if(!x)return Promise.resolve(false);
  const ready=()=>state.pending?.requestId===requestId&&frameReady(x)&&x.dataset.ksSelectorViewportReady==='1'&&x.style.visibility!=='hidden'&&x.clientWidth>0;
  if(ready())return Promise.resolve(true);
  try{window.KeySuiteChcFirstOpen?.stabilize?.()}catch(_){}
  return new Promise(resolve=>{let done=false;const finish=result=>{if(done)return;done=true;window.removeEventListener('KEYSUITE_CHC_VIEWPORT_READY',onready);clearTimeout(timer);resolve(result)};const onready=event=>{if(event.detail?.frameId===x.id&&ready())finish(true)};window.addEventListener('KEYSUITE_CHC_VIEWPORT_READY',onready);const timer=setTimeout(()=>finish(ready()),4500)});
}
function sendOnce(value,msg){const x=ensureFrame(value);try{x?.contentWindow?.postMessage(msg,'*');return true}catch(_){return false}}
const quickFrames = new Map();
let cancelSelectorWait = null;

function quickFrame(entry) {
  const interactive = frame(entry);
  const src = expectedFrameSrc(entry, interactive);
  if (!interactive || !src || src === 'about:blank') return null;
  const url = new URL(src, location.href);
  if (url.origin !== location.origin) return null;
  const existing = quickFrames.get(url.href);
  if (existing) return existing;

  const target = document.createElement('iframe');
  target.title = 'Quick Selection ' + entry.family;
  target.setAttribute('aria-hidden', 'true');
  target.tabIndex = -1;
  // Chart code still needs measurable dimensions. Keep this frame outside
  // interactive navigation and lifecycle management.
  target.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:900px;pointer-events:none';
  target.src = url.href;
  quickFrames.set(url.href, target);
  document.body.append(target);
  return target;
}

function cancelPending() {
  cancelSelectorWait?.();
  state.queue = [];
  state.currentEntry = null;
  state.pending = null;
}

function checkSelector(entry, request) {
  const target = quickFrame(entry);
  if (!target) return Promise.resolve({error:'Selector unavailable'});
  return new Promise(resolve => {
    const url = target.src;
    const requestId = ++state.requestId + 944000000;
    let timer;
    let frameWindow;
    const finish = result => {
      if (cancelSelectorWait !== cancel) return;
      cancelSelectorWait = null;
      clearTimeout(timer);
      target.removeEventListener('load', send);
      window.removeEventListener('message', receive);
      frameWindow?.removeEventListener('error', runtimeError);
      if (result.error) {
        quickFrames.delete(url);
        target.remove();
      }
      resolve(result);
    };
    const cancel = () => finish({});
    const receive = event => {
      const msg = event.data;
      if (event.origin !== location.origin || event.source !== frameWindow ||
          msg?.type !== 'KEYSUITE_DASHBOARD_RESULT' || msg.requestId !== requestId ||
          upper(msg.family) !== upper(entry.family)) return;
      finish(msg);
    };
    const runtimeError = event => {
      console.warn('Quick Selection runtime error', entry.family, event.message);
      finish({error:'Selector calculation failed'});
    };
    function send() {
      if (!frameReady(target) || target.contentWindow.location.href !== url || frameWindow) return;
      frameWindow = target.contentWindow;
      frameWindow.addEventListener('error', runtimeError);
      clearTimeout(timer);
      timer = setTimeout(() => finish({error:'Selection timeout'}), 6500);
      frameWindow.postMessage({...request,type:'KEYSUITE_DASHBOARD_SELECT',requestId,quickSelection:true,
        enhanced:enhancedEligible(entry)&&request.enhancedKeys.includes(entry.key)}, location.origin);
    }
    cancelSelectorWait = cancel;
    timer = setTimeout(() => finish({error:'Selector unavailable'}), 4500);
    window.addEventListener('message', receive);
    target.addEventListener('load', send);
    send();
  });
}

async function processNext(request) {
  for (const entry of state.queue) {
    if (state.pending !== request) return;
    state.currentEntry = entry;
    const status = $('ksDutyStatus');
    if (status) status.textContent = `Checking ${visibleSeriesLabel(entry,customerPriceScope().entries)}…`;
    let response;
    if(window.KeySuiteVerticalPerformance?.data?.[entry.family]){
      const data=window.KeySuiteVerticalPerformance.dashboard(entry.family,request.flowM3h,request.headM);
      response={suitable:!!data,data};
    } else if (entry.family === 'POOL' || entry.family === 'PM') {
      response={suitable:false};
    } else if (entry.family === 'G' || entry.family === 'BSV') {
      // BSV has catalogue specifications but no verified hydraulic dataset.
      const matches = entry.family === 'G' ?
        window.KeySuiteGPerformance?.dutyMatches(window.KeySuiteG?.models() || [],request.flowM3h,request.headM) || [] : [];
      const candidates = matches.map(p => ({model:p.model,motor_kw:p.kw,pole:p.pole,motor_efficiency_class:'IE1'}));
      response = {suitable:candidates.length>0,data:{...candidates[0],alternatives:candidates.slice(1)}};
    } else {
      response = await checkSelector(entry,request);
    }
    if (state.pending !== request) return;
    const data = response.suitable ? applyDashboardStockPriority(entry,response.data,request.includeColdItems) : null;
    state.responded[entry.key] = true;
    state.results[entry.key] = {suitable:!!data,data,error:response.error};
    renderResults(false);
  }
  state.currentEntry = null;
  state.queue = [];
  renderResults(true);
}
function runSelected(){if(!canQuick()||state.currentEntry)return;
  const cid=dashboardCustomerId();
  if(cid){
    let request=prepareCustomerSettings(cid);
    if(request?.error)request=prepareCustomerSettings(cid,true);
    if(!request?.ready){request.checkRequested=true;const status=$('ksDutyStatus');if(status)status.textContent='Loading customer settings before checking pumps…';return}
  }
if(!api()?.state?.coreReady){pendingCheckCustomer=cid;renderBrandState();const st=$('ksDutyStatus');if(st)st.textContent='Loading brand settings before checking pumps…';return}if(!state.prefLoaded){pendingCheckCustomer=cid;loadPreference();return}syncChecks();const selected=selectedEntries(),flow=$('ksDashFlow'),head=$('ksDashHead'),fu=$('ksDashFlowUnit'),hu=$('ksDashHeadUnit'),status=$('ksDutyStatus'),host=$('ksV39442Results');cancelPending();state.results={};state.responded={};if(host)host.innerHTML='';const q=flowToM3h(flow?.value,fu?.value||'m3h'),h=headToM(head?.value,hu?.value||'m');if(!(q>0&&h>0)){if(status)status.textContent='Enter Flow and Head.';return}if(!selected.length){if(status)status.textContent=customerPriceScope().entries.length?'Select at least one allowed Brand / Series.':cid?'No pump series is permitted for this customer and account.':'No pump series is assigned to this account.';return}syncEnhancedChecks();syncColdItemCheck();const req={requestId:944000000+(++state.requestId),flowM3h:q,headM:h,rawFlow:Number(flow?.value),rawHead:Number(head?.value),rawFlowText:String(flow?.value??'').trim(),rawHeadText:String(head?.value??'').trim(),flowUnit:fu?.value||'m3h',headUnit:hu?.value||'m',entries:selected.map(e=>e.key),enhancedKeys:[...state.enhancedKeys],includeColdItems:state.includeColdItems};state.pending=req;state.queue=[...selected];if(status)status.textContent='Checking selected pump series…';void processNext(req);void refreshStockAvailability()}

let quickStockRows=[],quickStockRequest=0;
const quickStockReferences=new WeakMap();
function quickStockFamily(entry){
  const group=normalizeGroup(entry.productGroup||entry.family);
  const family=entryFamily(entry);
  return family==='CHC'?(group==='CHC_G1'?'CHC_G1':'CHC_G2'):upper(family);
}
function quickStockReference(entry,item,selection){
  const family=quickStockFamily(entry);
  const model=item.base_model||item.model;
  const material=item.stock_options?.material||selectedMaterial(item)||selectedMaterial(selection);
  const phase=item.motor_phase||selection.motor_phase;
  const type=item.stock_options?.sealType||item.keysuite_seal_type||selection.keysuite_seal_type;
  const productId=item.stock_product_id||item.es_product_id||item.iso_product_id||
    item.hsc_product_id||item.product_id;
  let variant=item.stock_variant||material;
  if(family==='BFI'){
    if(!phase)return null;
    const materialFamily=/^(?:BFIN|SS316)\b/i.test(material||model||'')?'BFIN':'BFI';
    variant=materialFamily+':'+phase;
  }else if(family==='CHC_G1'||family==='CHC_G2'){
    variant=({'SS304 (Cast Iron Connection)':'CHC',SS304:'CHCS',SS316:'CHCN'})[material]||variant;
  }else if(family==='BGF')variant='SKU';
  else if(['ISO','SO','ES','HSC'].includes(family)){
    if(!variant)return null;
    variant=window.KeySuiteESConfigurationOrder?.pricingKey(variant,type)||variant;
  }
  return {family,model,productId,material,variant,phase,type,
    seal:item.stock_options?.seal||item.keysuite_seal||selection.keysuite_seal,
    elastomer:item.stock_options?.elastomer||item.keysuite_elastomer||selection.keysuite_elastomer,
    connection:item.keysuite_connection_type||selection.keysuite_connection_type,
    floatSwitch:item.float_switch??selection.float_switch};
}
function paintQuickStock(){
  $('ksV39442Results')?.querySelectorAll('[data-stock-identity]').forEach(updateStockCell);
}
async function refreshStockAvailability(){
  const token=++quickStockRequest,session=window.KEYSUITE_SECURE_DATA;
  quickStockRows=[];
  paintQuickStock();
  const families=[...new Set(selectedEntries().map(quickStockFamily))].filter(Boolean);
  if(!session||!families.length)return;
  const rows=await window.KeySuitePhaseStock?.stockData?.(families);
  if(token!==quickStockRequest||session!==window.KEYSUITE_SECURE_DATA)return;
  quickStockRows=rows||[];
  paintQuickStock();
}
function updateStockCell(cell){
  const quantity=window.KeySuitePhaseStock?.findQuantity?.(quickStockRows,quickStockReferences.get(cell));
  cell.textContent=quantity==null?'—':String(quantity);
  cell.setAttribute('aria-label',quantity==null?'On Hand unavailable':quantity+' On Hand');
  cell.classList.toggle('ks-stock-unknown',quantity==null);
  cell.classList.toggle('ks-stock-available',quantity>0);
  cell.classList.toggle('ks-stock-zero',quantity===0);
}
function quickModelLabel(e,data,enhanced){
  const shown=enhancedAliasModel(data?.model,e,enhanced);
  if(upper(e?.family)!=='BFI')return shown;
  return shown.replace(/[TE]+$/i,'')+(upper(data?.motor_phase)==='3PH'||enhanced||/[TE]$/i.test(data?.model||'')?'T':'');
}
function quickStockCell(e,data){
  const cell=document.createElement('span');cell.className='ks39442-stock';
  cell.dataset.stockIdentity='';
  quickStockReferences.set(cell,data.stockReference||quickStockReference(e,data,data));
  updateStockCell(cell);
  return cell;
}
function refreshVisibleQuickStock(){
  ++quickStockRequest;
  quickStockRows=[];
  paintQuickStock();
  if($('ksV39442Results')?.querySelector('[data-stock-identity]'))queueMicrotask(()=>void refreshStockAvailability());
}
for(const event of ['KEYSUITE_STOCK_REFRESHED','KEYSUITE_AUTH_CONTEXT_READY','KEYSUITE_AUTH_CONTEXT_CLEARED','keysuite-permissions-changed'])
  window.addEventListener(event,refreshVisibleQuickStock);
function modelButton(e,data,defaultEff='IE3'){const b=document.createElement('button');b.type='button';b.className='ks39442-model';const enhanced=enhancedEligible(e)&&!!data?.enhanced,cold=String(data?.stock_status||'').toLowerCase()==='cold';b.innerHTML=`<span class="ks39442-model-name"><b>${esc(quickModelLabel(e,data,enhanced))}</b>${enhanced?'<span class="ks405-enhanced-tag">Enhanced</span>':''}${cold?'<span class="ks405-enhanced-tag">Cold Item</span>':''}${data?.head_shortfall_pct>1e-9?'<span class="ks405-enhanced-tag" style="color:#92400e;background:#fef3c7">Head shortfall '+Number(data.head_shortfall_pct).toFixed(2)+'%</span>':''}${data?.velocity_exceeded?'<span class="ks405-enhanced-tag" style="color:#991b1b;background:#fee2e2">Velocity exceeded</span>':''}</span><span class="ks39442-value">${kw(data?.motor_kw)}</span><span class="ks39442-value">${poleFrom(data)}</span><span class="ks39442-value">${esc(effClass(data,defaultEff))}</span>`;b.firstElementChild.after(quickStockCell(e,data));b.onclick=()=>openCurve(e,data);return b}
function renderResults(final=false){const host=$('ksV39442Results'),status=$('ksDutyStatus');if(!host)return;host.innerHTML='';const selected=selectedEntries(),available=customerPriceScope().entries;let shown=0;selected.forEach(e=>{const r=state.results[e.key];if(!r?.suitable||!r.data)return;shown++;const series=visibleSeriesLabel(e,available),isEnhanced=enhancedEligible(e)&&!!r.data.enhanced,seriesLabel=`${e.brand.brand_name} · ${series}${isEnhanced?' · Enhanced':''}`,sec=document.createElement('section');sec.className='ks39442-series';sec.innerHTML=`<button class="ks39442-series-head" type="button">${esc(seriesLabel)} ▼</button><div class="ks39442-series-body"><div class="ks39442-columns"><span>Pump Model</span><span class="ks39442-stock">Stock</span><span>Motor kW</span><span>Pole</span><span>Eff</span></div><div class="ks39442-section">Most Suitable</div><div class="ks39442-rec"></div><div class="ks39442-section">Alternative Models</div><div class="ks39442-alt"></div></div>`;const body=sec.querySelector('.ks39442-series-body'),head=sec.querySelector('.ks39442-series-head');head.onclick=()=>{body.hidden=!body.hidden;head.textContent=`${seriesLabel}${body.hidden?' ▸':' ▼'}`};const defaultEff=effClass(r.data,(normalizeGroup(e.productGroup)==='CHC_G1'||e.family==='BFI')?'IE2':'IE3');const entries=[r.data,...(r.data.alternatives||[])], normal=entries.filter(item=>!item.velocity_exceeded&&!(item.head_shortfall_pct>1e-9)), near=entries.filter(item=>!item.velocity_exceeded&&item.head_shortfall_pct>1e-9), exceeded=entries.filter(item=>item.velocity_exceeded);
if(normal.length){
  sec.querySelector('.ks39442-rec').appendChild(modelButton(e,normal[0],defaultEff));
  normal.slice(1).forEach(a=>sec.querySelector('.ks39442-alt').appendChild(modelButton(e,a,defaultEff)));
  if(normal.length===1)sec.querySelector('.ks39442-alt').innerHTML='<div class="muted" style="font-size:12px">No alternative model.</div>';
}else{
  sec.querySelectorAll('.ks39442-section,.ks39442-rec,.ks39442-alt').forEach(el=>el.remove());
}
if(near.length){
  const title=document.createElement('div');title.className='ks39442-section';
  title.textContent='Near Duty — Head Shortfall';body.append(title);
  near.forEach(item=>body.append(modelButton(e,item,defaultEff)));
}
if(exceeded.length){
  const title=document.createElement('div');title.className='ks39442-section';
  title.textContent='Least Favourable — Velocity Exceeded';body.append(title);
  exceeded.forEach(item=>body.append(modelButton(e,item,defaultEff)));
 }host.appendChild(sec)});
  if (!final || !status || state.currentEntry) return;
  const failed = selected.filter(entry => state.results[entry.key]?.error)
    .map(entry => `${entry.brand.brand_name} · ${visibleSeriesLabel(entry,available)} (${state.results[entry.key].error})`);
  if (failed.length) {
    status.textContent = `${shown ? shown+' result'+(shown===1?'':'s')+' available. ' : ''}Incomplete results. ${failed.join('; ')}. Press Check Pumps to retry.`;
  } else {
    status.textContent = shown ? `${shown} Brand / Series result${shown===1?'':'s'} available.` :
      !available.length ? 'No pump series is permitted for the current selection.' : 'No suitable model found for the selected Brand / Series.';
  }
  const withheld=selected.filter(entry=>!state.results[entry.key]?.suitable)
    .reduce((sum,entry)=>sum+(state.results[entry.key]?.dualCondition||0),0);
  if(withheld)status.textContent+=' '+withheld+' candidate(s) await head shortfall and velocity classification.';
}
function setDefaultChcPayload(fr){try{const w=fr?.contentWindow;w.keysuiteExportPayload={...(w.keysuiteExportPayload||{}),keysuite_material:DEFAULT_CHC_MATERIAL,keysuite_seal:'Car/Cer',keysuite_elastomer:'Viton',keysuite_connection:'round',keysuite_bare_shaft:false}}catch(_){}}
function presentationContext(e,data){
  const a=api(),family=upper(e?.family),group=normalizeGroup(e?.productGroup||family),base=a?.brandContext?.(e?.brand?.id,family,'',group)||{};
  const selling=base.sellingSeries||seriesFor(e.brand,family,group),brandSeries=brandSeriesFor(e.brand,family,group),master=norm(base.masterSeries)||family,masterModel=norm(data?.model),isEnhanced=enhancedEligible(e)&&!!data?.enhanced,displayModel=quickModelLabel(e,data,isEnhanced);
  return {...base,id:String(e.brand.id),name:norm(e.brand.brand_name)||norm(base.name),key:norm(e.brand.brand_key)||norm(base.key),logo:norm(e.brand.logo_data)||norm(base.logo),countryOfOrigin:norm(e.brand.country_of_origin)||norm(base.countryOfOrigin),family,brandSeries,sellingSeries:selling,masterSeries:master,material:family==='CHC'?DEFAULT_CHC_MATERIAL:norm(base.material),masterModel,displayModel,source:'quick-selection',pinned:true};
}
function pinFrameContext(fr,ctx){
  try{if(window.KeySuiteSelectorBrand?.pinContext?.(fr,ctx,{hideInnerActions:false}))return true}catch(_){}
  try{if(fr?.contentWindow){fr.contentWindow.__KEYSUITE_MODEL_PRESENTATION_CONTEXT={...ctx};fr.contentWindow.__KEYSUITE_HIDE_INNER_ACTIONS=false;return true}}catch(_){}
  return false;
}
async function openCurve(e,data){
  if(window.KeySuiteVerticalPerformance?.data?.[e.family]){
    const request=state.pending;
    if(request&&data&&canQuick()&&accountAllows(e.brand.id,e.family,e.productGroup)){
      const {flowM3h,headM,rawFlow,rawHead,rawFlowText,rawHeadText,flowUnit,headUnit}=request;
      window.KeySuiteVerticalPumps.open(e.family,data.model,{brandId:e.brand.id},{
        flowM3h,headM,rawFlow,rawHead,rawFlowText,rawHeadText,flowUnit,headUnit
      });
    }
    return;
  }
  if(e.family==='G'){
    const req=state.pending;
    if(req&&data&&canQuick()&&accountAllows(e.brand.id,e.family,e.productGroup)){
      window.KeySuiteG?.openCurve(data.model,{origin:'dashboard',duty:{q:req.flowM3h,h:req.headM}});
    }
    return;
  }
  const req=state.pending;if(!req||!data)return;const page=e.family==='CHC'?'selector':({ES:'selectorEs',BFI:'selectorBfi',CR:'selectorCr',KV:'selectorKv',BGF:'selectorBgf',BSW:'selectorBsw',ISO:'selectorIso',HSC:'selectorHsc'}[e.family]),family=upper(e.family),wantedModel=String(data.model||'');
  try{api()?.setSelectedBrand?.(e.brand.id,e.family,page,e.productGroup||e.family)}catch(_){}
  if(e.family==='CHC'){window.KeySuiteCHCSelection?.setGeneration?.(chcGeneration(e));const mat=$('pumpMaterial');if(mat){mat.value=DEFAULT_CHC_MATERIAL;mat.dispatchEvent(new Event('change',{bubbles:true}))}}
  const ctx=presentationContext(e,data);
  try{window.KeySuiteModelReturn?.markQuickSelection?.(e.family)}catch(_){}
  window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__={page,family:e.family,brandId:String(e.brand.id),context:ctx};
  window.__KEYSUITE_QUICK_SELECTION_OPENING__={family:e.family,expires:Date.now()+5000};
  if(window.KeySuiteApp?.showPage)window.KeySuiteApp.showPage(page);else{const nav=document.querySelector(`button[data-page="${page}"]`);if(nav)nav.click();}
  // V4.21.07: page navigation/brand refresh can reload the iframe. Refresh first, then
  // wait for the final frame to be ready before sending the exact model request.
  await new Promise(resolve=>setTimeout(resolve,40));
  if(state.pending?.requestId!==req.requestId)return;
  let fr=ensureFrame(e);
  try{api()?.setSelectedBrand?.(e.brand.id,e.family,page,e.productGroup||e.family)}catch(_){}
  pinFrameContext(fr,ctx);if(e.family==='CHC')setDefaultChcPayload(fr);
  try{window.KeySuiteSelectorBrand?.collapseSummaryForFrame?.(fr);window.KeySuiteSelectorBrand?.refresh?.(fr)}catch(_){}
  const ready=await waitFrameReady(e,req.requestId);if(!ready||state.pending?.requestId!==req.requestId)return;
  const viewportReady=await waitChcViewportReady(e,req.requestId);if(!viewportReady||state.pending?.requestId!==req.requestId)return;
  fr=ensureFrame(e);pinFrameContext(fr,ctx);if(e.family==='CHC')setDefaultChcPayload(fr);
  try{window.KeySuiteSelectorBrand?.collapseSummaryForFrame?.(fr)}catch(_){}

  const payload={type:'KEYSUITE_DASHBOARD_OPEN_MODEL',requestId:req.requestId,flowM3h:req.flowM3h,headM:req.headM,rawFlow:req.rawFlow,rawHead:req.rawHead,rawFlowText:req.rawFlowText,rawHeadText:req.rawHeadText,flowUnit:req.flowUnit,headUnit:req.headUnit,quickSelection:true,enhanced:enhancedEligible(e)&&!!data.enhanced,includeColdItems:req.includeColdItems===true,model:wantedModel,pole:Number(data.pole)||null,quickImpeller:data.impeller_mm,verifiedCurveWindow:!!data.verified_curve_window};
  await new Promise(resolve=>{
    let done=false,attempt=0;const timers=[];
    const finish=()=>{if(done)return;done=true;window.removeEventListener('message',onAck,true);timers.forEach(clearTimeout);resolve()};
    // V4.28.73: CHC first-open can acknowledge before Safari's newly shown
    // selector iframe has settled. Only accept the acknowledgement once the
    // expected model AND its rendered curve are present in the active iframe.
    const chcCurveReady=()=>{
      if(family!=='CHC')return true;
      const live=ensureFrame(e);
      try{
        const doc=live?.contentDocument;
        const model=doc?.querySelector('.selection-model');
        const chart=doc?.querySelector('.curve-grid .chart-main svg');
        return !!(live&&live.style.visibility!=='hidden'&&doc?.readyState==='complete'&&model&&chart&&String(model.textContent||'').toLowerCase().includes(wantedModel.toLowerCase()));
      }catch(_){return false}
    };
    // V4.28.74: Stop resending after an acknowledged model opens. The previous
    // fixed send loop could repeatedly redraw a valid curve for several seconds.
    // Observe the actual curve promptly; retry only when acknowledgement or
    // visible curve is missing, retaining a bounded recovery path for Safari.
    let acknowledged=false,firstAckAt=0,lastSendAt=0,sendCount=0,stableFrame=null,stableSince=0;
    const onAck=ev=>{
      const m=ev.data||{};
      if(m.type!=='KEYSUITE_DASHBOARD_MODEL_OPENED'||m.requestId!==req.requestId||upper(m.family)!==family||
        ev.origin!==location.origin||ev.source!==fr?.contentWindow)return;
      if(String(m.model||'').toLowerCase()!==wantedModel.toLowerCase())return;
      if(family==='ES'&&Number(data.pole)>0&&Number(m.pole)!==Number(data.pole))return;
      if(m.opened===false)return;
      if(family!=='CHC'){finish();return}
      acknowledged=true;firstAckAt=performance.now();
    };
    const send=()=>{
      if(done||state.pending?.requestId!==req.requestId){finish();return}
      const live=ensureFrame(e);pinFrameContext(live,ctx);
      if(e.family==='CHC')setDefaultChcPayload(live);
      sendOnce(e,payload);sendCount++;lastSendAt=performance.now();
    };
    const begun=performance.now();
    const observe=()=>{
      if(done)return;
      if(state.pending?.requestId!==req.requestId){finish();return}
      const now=performance.now(),live=ensureFrame(e);
      if(acknowledged&&chcCurveReady()){
        if(stableFrame!==live){stableFrame=live;stableSince=now}
        if(now-stableSince>=90){finish();return}
      }else{stableFrame=null;stableSince=0}
      // Avoid duplicate renders while a valid open is still processing.
      // If the selector never acknowledges, retry with modest backoff.
      if(!acknowledged&&sendCount<5&&now-lastSendAt>=([0,450,750,1100,1500][sendCount]||1500))send();
      // Safari can acknowledge before its SVG finishes rendering. Only
      // resend after a grace period if the requested curve is still absent.
      if(acknowledged&&!chcCurveReady()&&sendCount<5&&now-firstAckAt>=650&&now-lastSendAt>=800){
        acknowledged=false;send();
      }
      if(now-begun>=6500){finish();return}
      timers.push(setTimeout(observe,55));
    };
    window.addEventListener('message',onAck,true);
    send();timers.push(setTimeout(observe,55));
  });
  try{if(window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__?.context===ctx)delete window.__KEYSUITE_PRESERVE_SELECTOR_BRAND_ONCE__}catch(_){}
  if(window.__KEYSUITE_QUICK_SELECTION_OPENING__?.family===e.family)delete window.__KEYSUITE_QUICK_SELECTION_OPENING__;
}

function bind(){const box=$('ksDashboardDutyFinder');if(!box||box.dataset.v39444Bound)return false;box.dataset.v39444Bound='1';
  box.addEventListener('wheel',ev=>{const el=ev.target;if(!(el instanceof HTMLInputElement)||el.type!=='number')return;const key=[el.id,el.name,el.className,el.getAttribute('aria-label')].filter(Boolean).join(' ').toLowerCase();if(!/(?:flow|capacity|head|speed|frequency|\bhz\b|\brpm\b)/.test(key))return;if(document.activeElement===el)el.blur()},{capture:true,passive:true});
  // Capture phase blocks the V3.8.8 Quick Selection auto-schedule and button onclick. Only this V3.9.4.4.4 engine may run selection.
  box.addEventListener('click',ev=>{if(ev.target.closest('#ksDashSelect')){ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();runSelected()}},true);
  const changed=ev=>{if(!ev.target.matches('#ksDashFlow,#ksDashHead,#ksDashFlowUnit,#ksDashHeadUnit,#ks42704IncludeCold,input[data-enhanced-key]'))return;if(ev.target.matches('input[data-enhanced-key]'))syncEnhancedChecks();if(ev.target.matches('#ks42704IncludeCold'))syncColdItemCheck();ev.stopPropagation();ev.stopImmediatePropagation();cancelPending();const st=$('ksDutyStatus');if(st)st.textContent='Press Check Pumps to update results.'};
  box.addEventListener('input',changed,true);box.addEventListener('change',changed,true);return true}
function mark(){const version=window.KEYSUITE_VERSION||'4.28.75';document.title='KeySuite V'+version;document.querySelectorAll('.suite-version').forEach(n=>n.textContent='KeySuite V'+version)}
function setup(){style();mark();if(!ensureUi()||!bind())return false;removeMaterialControls();if(api()?.state?.coreReady){if(!state.prefLoaded)loadPreference();else{renderPreference();renderResults(true)}}else renderBrandState();return true}
window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY', () => {
  cancelPending();
  for (const target of quickFrames.values()) target.remove();
  quickFrames.clear();
});
window.addEventListener('KEYSUITE_BRANDS_READY',()=>{state.prefLoaded=false;if(canQuick())loadPreference()});
window.addEventListener('KEYSUITE_AUTHORITY_CHANGED',()=>{customerSettings=null;cancelPending();state.results={};state.prefLoaded=false;state.savedKeys=new Set();state.enhancedKeys=new Set();state.includeColdItems=false;setup();if(canQuick()&&api()?.state?.coreReady)loadPreference()});
window.addEventListener('KEYSUITE_DASHBOARD_CUSTOMER_CHANGED',event=>{
  pendingCheckCustomer=undefined;
  cancelPending();state.results={};state.responded={};
  $('ksV39442Results')?.replaceChildren();
  prepareCustomerSettings(String(event.detail?.customerId||''));
  const status=$('ksDutyStatus');
  if(status)status.textContent=customerSettings?'Loading customer settings…':'Enter Flow and Head, then press Check Pumps.';
  setTimeout(()=>{if(canQuick())renderPreference()},0);
});
window.addEventListener('KEYSUITE_CUSTOMER_BRAND_PREFERENCE_CHANGED',event=>{
  if(String(event.detail?.customerId||'')!==dashboardCustomerId()||!customerSettings?.ready)return;
  cancelPending();state.results={};state.responded={};
  if(canQuick()){renderPreference();renderResults(true)}
});
window.addEventListener('KEYSUITE_BRANDS_ERROR',()=>{state.prefLoaded=false;renderBrandState()});
window.addEventListener('KEYSUITE_V393_BRAND_CONTEXT_CHANGED',()=>{if(!api()?.state?.coreReady)return;if(!state.prefLoaded){loadPreference();return}const valid=new Set(entries().map(e=>e.key));state.savedKeys=new Set([...state.savedKeys].filter(k=>valid.has(k)));renderPreference();renderResults(true)});
window.KeySuiteV39442Dashboard={version:'4.27.07',runSelected,renderResults,renderPreference,loadPreference,masterSeries,seriesFor,brandSeriesFor,cancelPending,removeMaterialControls,presentationContext};
window.KeySuiteV3944Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV39444Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV39445Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV39446Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV39447Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV39449Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV394410Dashboard=window.KeySuiteV39442Dashboard;window.KeySuiteV40201Dashboard=window.KeySuiteV39442Dashboard;
let attempts=0;function boot(){attempts++;if(setup())return;if(attempts<40)setTimeout(boot,200)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
